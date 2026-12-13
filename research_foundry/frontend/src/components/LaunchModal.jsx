import React, { useEffect, useRef, useState } from 'react';
import { X } from '@phosphor-icons/react';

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

export function LaunchModal({ mode, config, defaults, onMode, onClose, onSubmit }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const niches = config?.niches?.length
    ? config.niches
    : [
        { value: 'ai_ml', label: 'AI, Machine Learning & Agents', default_venue: 'neurips' },
        { value: 'systems_sec_robotics', label: 'Systems, Security & Robotics', default_venue: 'ieee' },
        { value: 'bio_compbio', label: 'Biology & Computational Medicine', default_venue: 'nature_mi' },
        { value: 'general_stem', label: 'General STEM', default_venue: 'neurips' },
      ];
  const venues = config?.venues?.length
    ? config.venues
    : [
        { value: 'neurips', label: 'NeurIPS' },
        { value: 'icml', label: 'ICML' },
        { value: 'iclr', label: 'ICLR' },
        { value: 'ieee', label: 'IEEE Conference' },
        { value: 'acm', label: 'ACM SIGCONF' },
        { value: 'nature_mi', label: 'Nature MI' },
      ];

  const [text, setText] = useState('');
  const [niche, setNiche] = useState(defaults?.niche || niches[0].value);
  const [venue, setVenue] = useState('');
  const [compile, setCompile] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    const payload =
      mode === 'niche'
        ? { action: 'hunt-niche', topic: value, niche, venue: effectiveVenue, compile }
        : mode === 'paper'
        ? { action: 'hunt-paper', paper: value, niche, venue: effectiveVenue, compile }
        : { action: 'hunt-datasets', query: value, niche };

    const ok = await onSubmit(payload);
    if (!ok) setSubmitting(false);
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
      className="hyer-dialog fade-group w-[calc(100%-2rem)] max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-7" noValidate>
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="hyer-highlight text-xs font-bold uppercase tracking-wider">Research Foundry</span>
            <h2 id="launch-dlg-title" className="mt-3 font-display text-2xl font-bold text-[var(--rf-ink)]">
              {meta.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--rf-muted)]">{meta.hint}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[var(--rf-ice)] text-[var(--rf-ink)] hover:bg-[var(--rf-sky-soft)]"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap gap-2">
          {['niche', 'paper', 'datasets'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onMode(m)}
              className={mode === m ? 'hyer-pill-dark px-4 py-1.5 text-xs' : 'hyer-pill-outline px-4 py-1.5 text-xs'}
            >
              {m === 'niche' ? 'Mode A · Niche' : m === 'paper' ? 'Mode B · Paper' : 'Mode C · Datasets'}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="launch-input" className="mb-1.5 block text-xs font-semibold text-[var(--rf-ink)]">
            {mode === 'paper'
              ? 'Seed Paper (arXiv ID, DOI, URL, Title, or Local PDF Path)'
              : 'Research Topic or Niche Query'}
          </label>
          <input
            id="launch-input"
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            placeholder={
              mode === 'paper' ? 'e.g. 2106.00170 or 10.1038/...' : 'e.g. adversarial robustness in edge robotics'
            }
            className="w-full rounded-xl border border-[var(--rf-rule)] bg-white px-4 py-2.5 text-sm text-[var(--rf-ink)]"
          />
          {error && <p className="mt-1.5 text-xs font-semibold text-[var(--rf-cobalt)]">Action Needed: {error}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="launch-niche" className="mb-1.5 block text-xs font-semibold text-[var(--rf-ink)]">
              STEM Niche
            </label>
            <select
              id="launch-niche"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              className="w-full rounded-xl border border-[var(--rf-rule)] bg-white px-3.5 py-2.5 text-xs font-semibold text-[var(--rf-ink)]"
            >
              {niches.map((n) => (
                <option key={n.value} value={n.value}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          {mode !== 'datasets' && (
            <div>
              <label htmlFor="launch-venue" className="mb-1.5 block text-xs font-semibold text-[var(--rf-ink)]">
                Target Venue
              </label>
              <select
                id="launch-venue"
                value={effectiveVenue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full rounded-xl border border-[var(--rf-rule)] bg-white px-3.5 py-2.5 text-xs font-semibold text-[var(--rf-ink)]"
              >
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
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--rf-ink)]">
            <input
              type="checkbox"
              checked={compile}
              onChange={(e) => setCompile(e.target.checked)}
              className="h-4 w-4 accent-[var(--rf-cobalt)]"
            />
            <span>Compile conference LaTeX paper to PDF via Tectonic</span>
          </label>
        )}

        <div className="mt-2 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="hyer-pill-outline cursor-pointer px-5 py-2.5 text-xs">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="hyer-pill-dark cursor-pointer px-6 py-2.5 text-xs disabled:opacity-50"
          >
            {submitting ? 'Starting...' : 'Launch Pipeline'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
