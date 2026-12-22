import { useState } from 'react';
import Toggle from './Toggle.jsx';
import SequenceChips from './SequenceChips.jsx';
import { DEFAULT_SEQUENCE, normalizeUrl, parseSequence, sequenceToText } from '../lib/schedule.js';

export default function WebsiteForm({ initial, existingUrls = [], submitLabel, onSubmit, onCancel }) {
  const [name, setName] = useState(initial.name || '');
  const [url, setUrl] = useState(initial.url || '');
  const [monitoring, setMonitoring] = useState(Boolean(initial.monitoring));
  const [sequenceText, setSequenceText] = useState(sequenceToText(initial.sequence));
  const [errors, setErrors] = useState({});

  const parsed = parseSequence(sequenceText);

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = {};
    const cleanUrl = normalizeUrl(url);
    if (!name.trim()) next.name = 'Please enter a website name.';
    if (!cleanUrl) next.url = 'Please enter a valid URL, e.g. https://example.com';
    else if (existingUrls.includes(cleanUrl)) next.url = 'This URL is already in your websites.';
    if (!parsed) next.sequence = 'Use whole minutes between 1 and 1440, separated by commas.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSubmit({ name: name.trim(), url: cleanUrl, monitoring, sequence: parsed });
  };

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="site-name">
          <span className="field-num">01</span> Website name
        </label>
        <input
          id="site-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="My portfolio"
          autoComplete="off"
        />
        {errors.name && <p className="field-error">{errors.name}</p>}
      </div>

      <div className="field">
        <label htmlFor="site-url">
          <span className="field-num">02</span> Website URL
        </label>
        <input
          id="site-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          inputMode="url"
          autoComplete="off"
        />
        {errors.url && <p className="field-error">{errors.url}</p>}
      </div>

      <div className="field">
        <span className="field-label">
          <span className="field-num">03</span> Automatic request monitoring
        </span>
        <Toggle
          id="site-monitoring"
          checked={monitoring}
          onChange={setMonitoring}
          label={monitoring ? 'Monitoring on' : 'Monitoring off'}
          description="Sends requests automatically following the interval sequence below."
        />
      </div>

      <div className="field">
        <label htmlFor="site-sequence">
          <span className="field-num">04</span> Request interval sequence (minutes)
        </label>
        <input id="site-sequence" value={sequenceText} onChange={(e) => setSequenceText(e.target.value)} placeholder="10, 6, 9, 7" />
        <div className="sequence-preview">
          {parsed ? <SequenceChips sequence={parsed} /> : <span className="muted small">Invalid sequence</span>}
          {sequenceToText(parsed) !== sequenceToText(DEFAULT_SEQUENCE) && (
            <button type="button" className="link-btn" onClick={() => setSequenceText(sequenceToText(DEFAULT_SEQUENCE))}>
              Reset to 10, 6, 9, 7
            </button>
          )}
        </div>
        {errors.sequence && <p className="field-error">{errors.sequence}</p>}
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
