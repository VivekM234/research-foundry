import React, { useEffect, useRef, useState } from 'react';
import { X } from '@phosphor-icons/react';

const MODES = {
  niche: { title: 'Hunt research gaps', hint: 'Searches 8 literature sources and 3 dataset tiers, ranks gaps, then drafts a methodology and paper.' },
  paper: { title: 'Dissect a seed paper', hint: 'Finds assumptions a paper leaves open by reading its text, references and later citations.' },
  datasets: { title: 'Find datasets', hint: 'Searches open hubs, niche archives and request-access registries. Nothing is saved to a project.' },
};

export function LaunchDialog({ mode, config, onMode, onClose, onSubmit, defaults }) {
  const [text, setText] = useState('');
  const [niche, setNiche] = useState(defaults.niche || 'ai_ml');
  const [venue, setVenue] = useState('');
  const [compile, setCompile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const nicheObj = config.niches.find((n) => n.value === niche);
  const effectiveVenue = venue || nicheObj?.default_venue || config.venues[0]?.value || '';

  // Focus management: focus the first field, trap Tab inside, close on Escape, restore focus on unmount.
  useEffect(() => {
    const previous = document.activeElement;
    inputRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const f = [...dialogRef.current.querySelectorAll('button, input, select, [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  const submit = async (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) {
      setError(mode === 'paper' ? 'Enter a DOI, arXiv ID, URL, title or PDF path.' : 'Enter a topic first.');
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError('');
    const payload =
      mode === 'niche'
        ? { action: 'hunt-niche', topic: value, niche, venue: effectiveVenue, compile }
        : mode === 'paper'
        ? { action: 'hunt-paper', paper: value, niche, venue: effectiveVenue, compile }
        : { action: 'hunt-datasets', query: value, niche };
    const err = await onSubmit(payload);
    if (err) {
      setError(err);
      setSubmitting(false);
    }
  };

  const meta = MODES[mode];

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form ref={dialogRef} className="dialog stack" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onSubmit={submit} noValidate>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <h2 id="dlg-title" className="title-xl">
              {meta.title}
            </h2>
            <p className="muted small" style={{ marginTop: 4 }}>
              {meta.hint}
            </p>
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="seg" role="radiogroup" aria-label="Run type">
          {Object.entries(MODES).map(([k, m]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => { onMode(k); setError(''); }}>
              {k === 'niche' ? 'Niche' : k === 'paper' ? 'Seed paper' : 'Datasets'}
            </button>
          ))}
        </div>

        <div className="field">
          <label htmlFor="dlg-text">{mode === 'paper' ? 'Paper (arXiv ID, DOI, URL, title or PDF path)' : mode === 'niche' ? 'Research topic' : 'Dataset query'}</label>
          <input
            id="dlg-text"
            ref={inputRef}
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'dlg-err' : undefined}
            placeholder={mode === 'paper' ? '2106.00170' : mode === 'niche' ? 'conformal prediction under clinical drift' : 'sepsis icu time series'}
          />
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="dlg-niche">Niche</label>
            <select id="dlg-niche" className="select" value={niche} onChange={(e) => { setNiche(e.target.value); setVenue(''); }}>
              {config.niches.map((n) => (
                <option key={n.value} value={n.value}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>
          {mode !== 'datasets' && (
            <div className="field">
              <label htmlFor="dlg-venue">Venue template</label>
              <select id="dlg-venue" className="select" value={effectiveVenue} onChange={(e) => setVenue(e.target.value)}>
                {config.venues.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {mode !== 'datasets' && (
          <label className="check">
            <input type="checkbox" checked={compile} onChange={(e) => setCompile(e.target.checked)} />
            <span>Compile the paper to PDF</span>
          </label>
        )}

        {error && (
          <p id="dlg-err" role="alert" className="small" style={{ color: 'var(--bad)', fontWeight: 600 }}>
            {error}
          </p>
        )}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting ? 'Starting…' : mode === 'datasets' ? 'Search datasets' : 'Start run'}
          </button>
        </div>
      </form>
    </div>
  );
}
