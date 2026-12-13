import React, { useState } from 'react';
import { FilePdf, DownloadSimple, Sparkle, CheckCircle, Clock } from '@phosphor-icons/react';
import { fileUrl } from '../lib/api';

export function PaperStudioTab({ detail, config, busy, onDraftAndCompile }) {
  const paper = detail?.paper || {};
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

  const [venue, setVenue] = useState(paper.venue || venues[0]?.value || 'neurips');
  const [sourceTab, setSourceTab] = useState('tex');

  if (!detail) return null;

  const slug = detail.slug;
  const hasResults = Boolean(detail.results?.statistical_summary);
  const pdfUrl = `${fileUrl(slug, 'paper/main.pdf', { bust: detail._loadedAt })}#view=FitH`;

  const downloads = [
    ['has_pdf', 'paper/main.pdf', 'Download main.pdf', true],
    ['has_tex', 'paper/main.tex', 'main.tex', false],
    ['has_bib', 'paper/references.bib', 'references.bib', false],
    ['has_md', 'paper/PAPER.md', 'PAPER.md', false],
  ];

  return (
    <div className="fade-group flex flex-col gap-8">
      {/* Studio Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="hyer-highlight text-xs font-bold uppercase tracking-wider">
            Conference Manuscript Studio
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold text-[var(--rf-ink)] md:text-4xl">
            LaTeX Paper &amp; Tectonic PDF Compiler
          </h2>
          <p className="mt-2 flex items-center gap-2 text-xs font-medium text-[var(--rf-ink-2)]">
            {hasResults ? (
              <>
                <CheckCircle size={15} weight="fill" className="text-[var(--rf-cobalt)]" />
                <span>Includes latest Phase 5 statistical results. Re-draft after re-running phases.</span>
              </>
            ) : (
              <>
                <Clock size={15} weight="bold" className="text-[var(--rf-cobalt)]" />
                <span>Pre-execution registered report: result cells show [PENDING] until Phase 5 completes.</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            aria-label="Target conference venue"
            className="rounded-full border border-[var(--rf-rule)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--rf-ink)]"
          >
            {venues.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => onDraftAndCompile(venue)}
            className="hyer-pill-dark inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-xs disabled:opacity-50"
          >
            <Sparkle size={14} weight="bold" />
            <span>Draft &amp; Compile PDF</span>
          </button>
        </div>
      </div>

      {/* Download Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        {downloads
          .filter(([k]) => paper[k])
          .map(([, path, label, isPdf]) => (
            <a
              key={path}
              href={fileUrl(slug, path, { download: true })}
              className="hyer-pill-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              {isPdf ? (
                <FilePdf size={14} weight="fill" className="text-[var(--rf-cobalt)]" />
              ) : (
                <DownloadSimple size={14} weight="bold" />
              )}
              <span>{label}</span>
            </a>
          ))}
      </div>

      {/* Strict 50/50 Grid with min-w-0 overflow-hidden */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="hyer-corner-card min-w-0 overflow-hidden p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-base font-bold text-[var(--rf-ink)]">Compiled PDF Preview</span>
            <span className="num text-xs font-semibold text-[var(--rf-muted)]">
              {(paper.venue || venue).toUpperCase()}
            </span>
          </div>

          {paper.has_pdf ? (
            <iframe
              src={pdfUrl}
              title="Compiled Conference Paper PDF"
              className="pdf-frame h-[620px] w-full rounded-xl bg-white"
            />
          ) : (
            <div className="flex h-[620px] flex-col items-center justify-center rounded-xl bg-white p-8 text-center">
              <FilePdf size={36} className="text-[var(--rf-muted)]" />
              <p className="mt-3 font-display text-base font-bold text-[var(--rf-ink)]">No compiled PDF yet</p>
              <p className="mt-1 max-w-xs text-xs text-[var(--rf-muted)]">
                Select a conference venue and click &ldquo;Draft &amp; Compile PDF&rdquo; to compile via Tectonic.
              </p>
            </div>
          )}
        </div>

        <div className="hyer-corner-card min-w-0 overflow-hidden p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceTab('tex')}
                className={sourceTab === 'tex' ? 'hyer-pill-dark px-4 py-1.5 text-xs' : 'hyer-pill-outline px-4 py-1.5 text-xs'}
              >
                main.tex
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('bib')}
                className={sourceTab === 'bib' ? 'hyer-pill-dark px-4 py-1.5 text-xs' : 'hyer-pill-outline px-4 py-1.5 text-xs'}
              >
                references.bib
              </button>
            </div>
            <span className="text-xs font-medium text-[var(--rf-muted)]">Source Preview</span>
          </div>

          <pre className="max-h-[620px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-white p-4 font-mono-tech text-xs leading-relaxed text-[var(--rf-ink)]">
            {sourceTab === 'tex'
              ? paper.tex_preview || '% No main.tex generated yet.'
              : paper.bib_preview || '% No references.bib generated yet.'}
          </pre>
        </div>
      </div>
    </div>
  );
}
