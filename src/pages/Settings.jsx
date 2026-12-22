import { useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Toggle from '../components/Toggle.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import SequenceChips from '../components/SequenceChips.jsx';
import { DEFAULT_SEQUENCE, parseSequence, sequenceToText } from '../lib/schedule.js';

export default function Settings() {
  const { settings, updateSettings, websites, history, importData, legacyWebsites, migrateLegacy, resetAll, toast, sendTestEmail } = useApp();
  const [sequenceText, setSequenceText] = useState(sequenceToText(settings.defaultSequence));
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef(null);
  const parsed = parseSequence(sequenceText);

  const saveGeneral = (e) => {
    e.preventDefault();
    if (!parsed) return toast('Default sequence is invalid.', 'error');
    updateSettings({ defaultSequence: parsed });
    toast('Settings saved.', 'success');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ app: 'KeeppingUpdate', version: 1, exportedAt: Date.now(), websites, history, settings }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `keepping-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const added = importData(data);
      toast(`Imported ${added} new website(s).`, 'success');
    } catch {
      toast('That file is not a valid KeeppingUpdate backup.', 'error');
    }
  };

  return (
    <div className="page page-narrow">
      <PageHeader label="Settings" lines={['Your preferences,', 'your rhythm.']} />

      <section className="panel">
        <div className="eyebrow">
          <span>General</span>
          <hr />
        </div>
        <form className="form" onSubmit={saveGeneral}>
          <div className="field">
            <label htmlFor="set-seq">Default interval sequence for new websites (minutes)</label>
            <input id="set-seq" value={sequenceText} onChange={(e) => setSequenceText(e.target.value)} />
            <div className="sequence-preview">
              {parsed ? <SequenceChips sequence={parsed} /> : <span className="field-error">Invalid sequence</span>}
              {parsed && parsed.join() !== DEFAULT_SEQUENCE.join() && (
                <button type="button" className="link-btn" onClick={() => setSequenceText(sequenceToText(DEFAULT_SEQUENCE))}>
                  Reset to 10, 6, 9, 7
                </button>
              )}
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="eyebrow">
          <span>Requests</span>
          <hr />
        </div>
        <div className="form">
          <Toggle
            id="set-default-monitoring"
            checked={settings.defaultMonitoring}
            onChange={(v) => updateSettings({ defaultMonitoring: v })}
            label="Enable monitoring for new websites"
            description="Pre-selects the monitoring toggle on the Add Website page."
          />
        </div>
      </section>

      <section className="panel">
        <div className="eyebrow">
          <span>Notifications</span>
          <hr />
        </div>
        <p className="muted">
          Request history is not kept. Every failed request is emailed to you, and you get one more email when the
          website is back up. After 5 failed requests in a row, monitoring for that website is paused; turn it back
          on from My Websites.
        </p>
        <button type="button" className="link-btn" onClick={sendTestEmail}>
          Send test email →
        </button>
      </section>

      <section className="panel">
        <div className="eyebrow">
          <span>Data</span>
          <hr />
        </div>
        <p className="muted">
          {websites.length} website{websites.length === 1 ? '' : 's'} saved.
        </p>
        {legacyWebsites.length > 0 && (
          <p className="muted">
            This browser still has {legacyWebsites.length} website{legacyWebsites.length === 1 ? '' : 's'} from the old
            local storage.{' '}
            <button
              className="link-btn"
              onClick={() => toast(`Moved ${migrateLegacy()} website(s).`, 'success')}
            >
              Move them here →
            </button>
          </p>
        )}
        <div className="form-actions">
          <button className="btn btn-ghost" onClick={exportData}>
            Export JSON
          </button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
          <button className="btn btn-ghost btn-danger-text" onClick={() => setConfirmReset(true)}>
            Reset all data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all data?"
        message="This deletes every website, clears all request history and resets your preferences."
        confirmLabel="Reset everything"
        onConfirm={() => {
          resetAll();
          setConfirmReset(false);
          toast('All data has been reset.', 'info');
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
