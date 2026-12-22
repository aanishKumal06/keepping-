import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { STORAGE_KEYS, loadJSON, saveJSON } from '../lib/storage.js';
import { DEFAULT_SEQUENCE, createId, normalizeWebsite, toSiteConfig } from '../lib/schedule.js';
import { api } from '../lib/api.js';

const AppContext = createContext(null);

const STATUS_POLL_MS = 20 * 1000;

export const DEFAULT_SETTINGS = {
  timeoutSeconds: 15,
  notifyFailures: true,
  notifySuccess: false,
  defaultMonitoring: true,
  defaultSequence: DEFAULT_SEQUENCE,
};

const EMPTY_HISTORY = [];
const EMPTY_RUN_STATE = { sites: {}, history: [], historyClearedAt: Date.now() };

function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...loadJSON(STORAGE_KEYS.settings, {}) };
}

// Websites that older versions kept in this browser, offered for a one-time move.
function loadLegacyWebsites() {
  const raw = loadJSON(STORAGE_KEYS.websites, []);
  return Array.isArray(raw) ? raw.filter((s) => s?.url) : [];
}

/**
 * Where things live:
 * - the website list (name, url, monitoring, sequence) → D1, or data/sites.json on GitHub when a token is set, via /api/sites
 * - last results, next run times, failure counts → the Worker (D1), via /api/status
 * - settings → this browser's localStorage
 * The Worker's cron does the scheduled pings, so nothing here needs the tab to stay open.
 */
export function AppProvider({ children }) {
  const [config, setConfig] = useState([]);
  const [runState, setRunState] = useState(EMPTY_RUN_STATE);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [legacyWebsites, setLegacyWebsites] = useState(loadLegacyWebsites);
  const [settings, setSettings] = useState(loadSettings);
  const [toasts, setToasts] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [pending, setPending] = useState(() => new Set());

  const settingsRef = useRef(settings);
  const configRef = useRef(config);
  const loadedRef = useRef(loaded);
  const shaRef = useRef(null);
  const saveChain = useRef(Promise.resolve());
  const lastSeenAt = useRef(null);
  const inFlight = useRef(new Set());
  settingsRef.current = settings;
  loadedRef.current = loaded;

  useEffect(() => saveJSON(STORAGE_KEYS.settings, settings), [settings]);

  const toast = useCallback((message, type = 'info') => {
    const id = createId();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismissToast = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const reloadSites = useCallback(async () => {
    const data = await api('/api/sites');
    shaRef.current = data.sha;
    configRef.current = data.sites;
    setConfig(data.sites);
  }, []);

  const refreshStatus = useCallback(async () => {
    const data = await api('/api/status');
    const seen = lastSeenAt.current;
    if (seen != null) {
      const { notifyFailures, notifySuccess } = settingsRef.current;
      data.history
        .filter((h) => h.at > seen && h.kind === 'scheduled')
        .forEach((h) => {
          if (!h.ok && notifyFailures) toast(`${h.websiteName} failed: ${h.error || `HTTP ${h.status}`}`, 'error');
          else if (h.ok && notifySuccess) toast(`${h.websiteName} pinged (${h.status ?? 'OK'})`, 'success');
        });
    }
    lastSeenAt.current = Math.max(seen ?? 0, data.history[0]?.at ?? 0);
    setRunState(data);
  }, [toast]);

  const sync = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([reloadSites(), refreshStatus()]);
      setLoaded(true);
      setSyncError(null);
    } catch (err) {
      setSyncError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reloadSites, refreshStatus]);

  useEffect(() => {
    sync();
    const timer = setInterval(() => {
      refreshStatus()
        .then(() => loadedRef.current && setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }, STATUS_POLL_MS);
    return () => clearInterval(timer);
  }, [sync, refreshStatus]);

  // Drives the countdowns only; the pings themselves happen on the server.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  /** Shows the change right away, then saves the whole list (one save at a time). */
  const persist = useCallback(
    (nextConfig) => {
      configRef.current = nextConfig;
      setConfig(nextConfig);
      const run = async () => {
        if (!loadedRef.current) {
          toast('Not saved: the website list has not loaded yet.', 'error');
          return;
        }
        setSaving(true);
        try {
          const data = await api('/api/sites', { method: 'PUT', body: { sites: nextConfig, sha: shaRef.current } });
          shaRef.current = data.sha;
        } catch (err) {
          toast(`Not saved: ${err.message}`, 'error');
          await reloadSites().catch(() => {});
        } finally {
          setSaving(false);
        }
      };
      saveChain.current = saveChain.current.then(run, run);
      return saveChain.current;
    },
    [reloadSites, toast]
  );

  const websites = useMemo(
    () => config.map((c) => normalizeWebsite({ ...runState.sites[c.id], ...c, updatedAt: c.createdAt })),
    [config, runState.sites]
  );
  const history = runState.history || EMPTY_HISTORY;

  const runRequest = useCallback(
    async (siteId) => {
      const site = configRef.current.find((s) => s.id === siteId);
      if (!site || inFlight.current.has(siteId)) return null;

      inFlight.current.add(siteId);
      setPending(new Set(inFlight.current));
      try {
        const { entry, run } = await api('/api/test', { method: 'POST', body: site });
        setRunState((prev) => ({
          ...prev,
          sites: { ...prev.sites, [site.id]: run },
          history: [entry, ...prev.history],
        }));
        toast(
          entry.ok
            ? `${site.name}: ${entry.status ?? 'reachable'} in ${entry.duration} ms`
            : `${site.name}: ${entry.error || `HTTP ${entry.status}`}`,
          entry.ok ? 'success' : 'error'
        );
        return entry;
      } catch (err) {
        toast(`${site.name}: ${err.message}`, 'error');
        return null;
      } finally {
        inFlight.current.delete(siteId);
        setPending(new Set(inFlight.current));
      }
    },
    [toast]
  );

  const addWebsite = useCallback(
    (data) => {
      const site = toSiteConfig({ ...data, id: createId(), createdAt: Date.now() });
      persist([...configRef.current, site]);
      return normalizeWebsite(site);
    },
    [persist]
  );

  const updateWebsite = useCallback(
    (id, changes) => {
      persist(
        configRef.current.map((s) => (s.id === id ? toSiteConfig({ ...s, ...changes, id: s.id, createdAt: s.createdAt }) || s : s))
      );
    },
    [persist]
  );

  const deleteWebsite = useCallback((id) => persist(configRef.current.filter((s) => s.id !== id)), [persist]);

  const startMonitoring = useCallback((id) => updateWebsite(id, { monitoring: true }), [updateWebsite]);
  const stopMonitoring = useCallback((id) => updateWebsite(id, { monitoring: false }), [updateWebsite]);

  const clearHistory = useCallback(async () => {
    try {
      const { historyClearedAt } = await api('/api/history', { method: 'DELETE' });
      setRunState((prev) => ({ ...prev, history: [], historyClearedAt }));
    } catch (err) {
      toast(`History not cleared: ${err.message}`, 'error');
    }
  }, [toast]);

  const sendTestEmail = useCallback(async () => {
    try {
      await api('/api/test-email', { method: 'POST' });
      toast('Test email sent. Check your inbox (and spam).', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [toast]);

  const updateSettings = useCallback((changes) => setSettings((prev) => ({ ...prev, ...changes })), []);

  /** Adds websites from a backup file (or the old browser list) that aren't in the list yet. */
  const importData = useCallback(
    (data) => {
      let added = 0;
      if (Array.isArray(data.websites)) {
        const ids = new Set(configRef.current.map((s) => s.id));
        const urls = new Set(configRef.current.map((s) => s.url));
        const fresh = data.websites
          .map(toSiteConfig)
          .filter((s) => s && !ids.has(s.id) && !urls.has(s.url) && (urls.add(s.url), true));
        added = fresh.length;
        if (added) persist([...configRef.current, ...fresh]);
      }
      if (data.settings && typeof data.settings === 'object') setSettings((prev) => ({ ...prev, ...data.settings }));
      return added;
    },
    [persist]
  );

  const migrateLegacy = useCallback(() => {
    const added = importData({ websites: legacyWebsites });
    saveJSON(STORAGE_KEYS.websites, null);
    saveJSON(STORAGE_KEYS.history, null);
    saveJSON(STORAGE_KEYS.historyClearedAt, null);
    setLegacyWebsites([]);
    return added;
  }, [importData, legacyWebsites]);

  const resetAll = useCallback(() => {
    persist([]);
    clearHistory();
    setSettings(DEFAULT_SETTINGS);
  }, [persist, clearHistory]);

  const value = useMemo(
    () => ({
      websites,
      history,
      historyClearedAt: runState.historyClearedAt,
      settings,
      toasts,
      now,
      pending,
      loaded,
      loading,
      saving,
      syncError,
      legacyWebsites,
      sync,
      toast,
      dismissToast,
      runRequest,
      addWebsite,
      updateWebsite,
      deleteWebsite,
      startMonitoring,
      stopMonitoring,
      clearHistory,
      sendTestEmail,
      updateSettings,
      importData,
      migrateLegacy,
      resetAll,
    }),
    [websites, history, runState.historyClearedAt, settings, toasts, now, pending, loaded, loading, saving, syncError, legacyWebsites, sync, toast, dismissToast, runRequest, addWebsite, updateWebsite, deleteWebsite, startMonitoring, stopMonitoring, clearHistory, sendTestEmail, updateSettings, importData, migrateLegacy, resetAll]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
