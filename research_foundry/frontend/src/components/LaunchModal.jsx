import React, { useEffect, useRef, useState } from 'react';
import { X, WarningCircle } from '@phosphor-icons/react';

const MODES = {
  niche: {
    title: 'Mode A — Hunt Niche Gaps',
    hint: 'Searches scholarly databases and 3 dataset tiers, ranks gaps, then scaffolds a 6-phase methodology and paper.',
  },
  paper: {
    title: 'Mode B — Dissect Seed Paper',
    hint: 'Finds assumptions a paper leaves open by reading its text, references, and forward citations.',
  },
  datasets: {
    title: 'Mode C — Find Datasets',
    hint: 'Searches big-open hubs, niche archives, and credentialed DUA registries in one pass.',
  },
};

export function LaunchModal({ mode, config, offline, defaults, onMode, onClose, onSubmit }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const niches = config?.niches?.length
    ? config.niches
    : [
        { value: 'ai_ml', label: 'AI, Machine Learning & Agents', default_venue: 'neurips' },
        { value: 'systems_sec_robotics', label: 'Systems, Security & Robotics', default_venue: 'ieee' },
        { value: 'bio_compbio', label: 'Biology & Computational Medicine', default_venue: 'nature_imrad' },
        { value: 'general_stem', label: 'General STEM', default_venue: 'neurips' },
      ];
  // Must match the venue keys in config/venues.json; the backend rejects anything else.
  const venues = config?.venues?.length
    ? config.venues
    : [
        { value: 'neurips', label: 'NeurIPS' },
        { value: 'ieee', label: 'IEEE Conference' },
        { value: 'acm', label: 'ACM SIGCONF' },
        { value: 'nature_imrad', label: 'Nature (IMRaD)' },
      ];

  const [text, setText] = useState('');
  const [niche, setNiche] = useState(defaults?.niche || niches[0].value);
  const [venue, setVenue] = useState('');
  const [compile, setCompile] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [launchError, setLaunchError] = useState('');

  const nicheObj = niches.find((n) => n.value === niche);
  const effectiveVenue = venue || nicheObj?.default_venue || venues[0]?.value || 'neurips';

  useEffect(() => {
    const dlg = dialogRef.current;
    document.body.classList.add('modal-open');
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
    inputRef.current?.focus();
    return () => {
      document.body.classList.remove('modal-open');
      if (dlg?.open) dlg.close();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) {
      setError(mode === 'paper' ? 'Enter a DOI, arXiv ID, URL, title, or PDF path.' : 'Enter a topic or query first.');
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError('');
    setLaunchError('');
    const payload =
      mode === 'niche'
        ? { action: 'hunt-niche', topic: value, niche, venue: effectiveVenue, compile }
        : mode === 'paper'
        ? { action: 'hunt-paper', paper: value, niche, venue: effectiveVenue, compile }
        : { action: 'hunt-datasets', query: value, niche };

    const result = await onSubmit(payload);
    if (result !== true) {
      setLaunchError(result);
      setSubmitting(false);
    }
  };

  const meta = MODES[mode] || MODES.niche;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="launch-dlg-title"
      className="hyer-dialog fade-group w-[calc(100%-1.5rem)] max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-6 sm:p-7" noValidate>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="hyer-highlight rf-eyebrow">Research Foundry</span>
            <h2 id="launch-dlg-title" className="font-display mt-3 text-2xl font-bold text-[var(--rf-ink)]">
              {meta.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--rf-muted)]">{meta.hint}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--rf-ice)] text-[var(--rf-ink)] hover:bg-[var(--rf-sky-soft)]"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {offline && (
          <p className="flex items-start gap-2 rounded-2xl bg-[var(--rf-cobalt-soft)] p-4 text-sm font-bold text-[var(--rf-ink)]">
            <WarningCircle size={20} weight="fill" className="shrink-0 text-[var(--rf-cobalt)]" />
            <span>Preview only: jobs cannot start here. Run the app on your computer to launch.</span>
          </p>
        )}

        <div role="group" aria-label="Mode" className="flex flex-wrap gap-2">
          {['niche', 'paper', 'datasets'].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => onMode(m)}
              className={mode === m ? 'hyer-pill-dark' : 'hyer-pill-outline'}
            >
              {m === 'niche' ? 'Niche' : m === 'paper' ? 'Paper' : 'Datasets'}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="launch-input" className="mb-1.5 block text-sm font-bold text-[var(--rf-ink)]">
            {mode === 'paper' ? 'Paper: arXiv ID, DOI, URL, title, or local PDF path' : 'Research topic'}
          </label>
          <input
            id="launch-input"
            ref={inputRef}
            type="text"
            value={text}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'launch-error' : undefined}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            placeholder={mode === 'paper' ? 'e.g. 2106.00170' : 'e.g. robustness in edge robotics'}
            className="rf-field"
          />
          {error && (
            <p id="launch-error" role="alert" className="mt-2 flex items-center gap-1.5 text-sm font-bold text-[var(--rf-cobalt)]">
              <WarningCircle size={16} weight="fill" className="shrink-0" />
              Action needed: {error}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="launch-niche" className="mb-1.5 block text-sm font-bold text-[var(--rf-ink)]">
              STEM niche
            </label>
            <select id="launch-niche" value={niche} onChange={(e) => setNiche(e.target.value)} className="rf-field">
              {niches.map((n) => (
                <option key={n.value} value={n.value}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          {mode !== 'datasets' && (
            <div className="min-w-0">
              <label htmlFor="launch-venue" className="mb-1.5 block text-sm font-bold text-[var(--rf-ink)]">
                Target venue
              </label>
              <select id="launch-venue" value={effectiveVenue} onChange={(e) => setVenue(e.target.value)} className="rf-field">
                {venues.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {mode !== 'datasets' && (
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-[var(--rf-ink)]">
            <input
              type="checkbox"
              checked={compile}
              onChange={(e) => setCompile(e.target.checked)}
              className="h-5 w-5 shrink-0"
            />
            <span>Also compile the paper to PDF</span>
          </label>
        )}

        {launchError && (
          <p role="alert" className="flex items-start gap-2 text-sm font-bold text-[var(--rf-cobalt)]">
            <WarningCircle size={18} weight="fill" className="shrink-0" />
            <span>Action needed: {launchError}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="hyer-pill-outline">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="hyer-pill-dark hyer-pill-lg">
            {submitting ? 'Starting…' : 'Launch'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
