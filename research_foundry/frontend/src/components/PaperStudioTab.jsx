import React, { useEffect, useState } from 'react';
import { FilePdf, DownloadSimple, Sparkle, CheckCircle, Clock } from '@phosphor-icons/react';
import { fileUrl, hasPendingCells } from '../lib/api';

// Must match the venue keys in config/venues.json; the backend rejects anything else.
const FALLBACK_VENUES = [
  { value: 'neurips', label: 'NeurIPS' },
  { value: 'ieee', label: 'IEEE Conference' },
  { value: 'acm', label: 'ACM SIGCONF' },
  { value: 'nature_imrad', label: 'Nature (IMRaD)' },
];

const DOWNLOADS = [
  ['has_tex', 'paper/main.tex', 'main.tex'],
  ['has_bib', 'paper/references.bib', 'references.bib'],
  ['has_md', 'paper/PAPER.md', 'PAPER.md'],
];

export function PaperStudioTab({ detail, config, busy, offline, cloud, onDraftAndCompile }) {
  const paper = detail?.paper || {};
  const venues = config?.venues?.length ? config.venues : FALLBACK_VENUES;
  const [venue, setVenue] = useState(paper.venue || venues[0]?.value || 'neurips');
  const [sourceTab, setSourceTab] = useState('tex');

  useEffect(() => {
    setVenue(paper.venue || venues[0]?.value || 'neurips');
  }, [detail?.slug, paper.venue]);

  if (!detail) return null;

  const slug = detail.slug;
  const hasResults = Boolean(detail.results?.statistical_summary);
  const pending = hasPendingCells(paper);
  const canPreviewPdf = Boolean(paper.has_pdf) && !offline && !cloud;
  const pdfUrl = fileUrl(slug, 'paper/main.pdf', { bust: detail._loadedAt });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="font-display text-3xl font-bold text-[var(--rf-ink)] md:text-4xl">Your paper</h2>
        <p className="mt-2 flex items-start gap-2 text-[15px] font-semibold text-[var(--rf-ink-2)]">
          {hasResults && !pending ? (
            <>
              <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-[var(--rf-cobalt)]" />
              <span>Includes the Phase 5 results. Draft again if you re-run any phase.</span>
            </>
          ) : (
            <>
              <Clock size={20} weight="bold" className="mt-0.5 shrink-0 text-[var(--rf-cobalt)]" />
              <span>
                {hasResults
                  ? 'Action needed: results exist but the draft still reads [PENDING]. Draft and compile again.'
                  : 'Action needed: result cells read [PENDING] until Phase 5 has run.'}
              </span>
            </>
          )}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {canPreviewPdf && (
            <a href={fileUrl(slug, 'paper/main.pdf', { download: true })} className="hyer-pill-cobalt hyer-pill-lg">
              <FilePdf size={20} weight="fill" />
              <span>Download PDF</span>
            </a>
          )}
          <select value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Target venue" className="rf-field min-h-[56px]! max-w-full min-w-0 sm:w-72!">
            {venues.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
          <button type="button" disabled={busy} onClick={() => onDraftAndCompile(venue)} className="hyer-pill-dark hyer-pill-lg">
            <Sparkle size={18} weight="fill" />
            <span>Draft and compile</span>
          </button>
        </div>

        {offline ? (
          <p className="mt-3 text-sm font-bold text-[var(--rf-ink)]">
            Preview only: compiling and downloads need the local server.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {DOWNLOADS.filter(([k]) => paper[k]).map(([, path, label]) => (
              <a key={path} href={fileUrl(slug, path, { download: true })} className="hyer-pill-outline">
                <DownloadSimple size={16} weight="bold" />
                <span>{label}</span>
              </a>
            ))}
          </div>
        )}
      </div>

      <section className="min-w-0">
        <h3 className="font-display mb-3 text-xl font-bold text-[var(--rf-ink)]">
          PDF preview <span className="num text-sm text-[var(--rf-muted)]">{(paper.venue || venue).toUpperCase()}</span>
        </h3>
        {canPreviewPdf ? (
          <>
            <iframe src={`${pdfUrl}#view=FitH`} title="Compiled paper PDF" className="pdf-frame h-[75svh] w-full rounded-[24px] bg-[var(--rf-ice)]" />
            <a href={pdfUrl} target="_blank" rel="noreferrer" className="hyer-pill-outline mt-3">
              Open PDF in a new tab
            </a>
          </>
        ) : (
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-[24px] bg-[var(--rf-ice)] p-8 text-center">
            <FilePdf size={44} weight="fill" className="text-[var(--rf-cobalt)]" />
            <p className="font-display mt-3 text-xl font-bold text-[var(--rf-ink)]">
              {cloud ? 'LaTeX & BibTeX ready in Cloud' : paper.has_pdf ? 'PDF preview needs the local server' : 'No PDF yet'}
            </p>
            <p className="mt-1 max-w-md text-sm text-[var(--rf-muted)]">
              {cloud
                ? 'Download main.tex, references.bib, and PAPER.md above, or open locally to compile the PDF binary with Tectonic.'
                : paper.has_pdf
                ? 'This hosted copy shows the LaTeX source below.'
                : 'Pick a venue, then choose “Draft and compile”.'}
            </p>
          </div>
        )}
      </section>

      <section className="min-w-0">
        <h3 className="font-display mb-3 text-xl font-bold text-[var(--rf-ink)]">Source</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          {[
            ['tex', 'main.tex'],
            ['bib', 'references.bib'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={sourceTab === id}
              onClick={() => setSourceTab(id)}
              className={sourceTab === id ? 'hyer-pill-dark' : 'hyer-pill-outline'}
            >
              {label}
            </button>
          ))}
        </div>
        <pre
          tabIndex={0}
          aria-label="LaTeX source"
          className="max-h-[60svh] overflow-y-auto rounded-[24px] bg-[var(--rf-ice)] p-5 text-[13px] leading-relaxed break-all whitespace-pre-wrap text-[var(--rf-ink)]"
        >
          {sourceTab === 'tex'
            ? paper.tex_preview || '% No main.tex generated yet.'
            : paper.bib_preview || '% No references.bib generated yet.'}
        </pre>
      </section>
    </div>
  );
}
