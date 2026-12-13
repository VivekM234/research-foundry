import React from 'react';
import { MagnifyingGlass, FilePdf, CheckCircle } from '@phosphor-icons/react';
import { isDone, NICHE_SHORT, slugDate } from '../lib/api';

export function PortfolioRail({
  projects,
  config,
  activeSlug,
  query,
  nicheFilter,
  onQuery,
  onFilter,
  onSelect,
}) {
  const niches = config?.niches?.length
    ? config.niches
    : [
        { value: 'ai_ml', label: 'AI & ML' },
        { value: 'systems_sec_robotics', label: 'Systems, Sec & Robotics' },
        { value: 'bio_compbio', label: 'Bio & CompBio' },
        { value: 'general_stem', label: 'General STEM' },
      ];

  return (
    <aside className="flex flex-col gap-5">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Portfolio</h2>
          <span className="num text-xs font-semibold text-[var(--rf-muted)]">{projects.length} runs</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[var(--rf-muted)]">
          Select any dossier to inspect ranked gaps, phases, literature, datasets, and PDFs.
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--rf-muted)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Filter by title or slug..."
            aria-label="Filter projects"
            className="w-full rounded-full border border-[var(--rf-rule)] bg-white py-2.5 pr-4 pl-10 text-xs text-[var(--rf-ink)] placeholder:text-[var(--rf-muted)]"
          />
        </div>

        <select
          value={nicheFilter}
          onChange={(e) => onFilter(e.target.value)}
          aria-label="Filter by STEM niche"
          className="w-full rounded-full border border-[var(--rf-rule)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--rf-ink)]"
        >
          <option value="all">All STEM Niches</option>
          {niches.map((n) => (
            <option key={n.value} value={n.value}>
              {n.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex max-h-[68svh] flex-col gap-3 overflow-y-auto pr-1">
        {projects.length === 0 ? (
          <div className="hyer-corner-card p-5 text-xs text-[var(--rf-muted)]">
            No matching projects found. Launch a new gap hunt above.
          </div>
        ) : (
          projects.map((p) => {
            const isActive = p.slug === activeSlug;
            const doneCount = (p.phases || []).filter(isDone).length;
            const totalPhases = (p.phases || []).length || 6;
            const scorePct = Math.round((p.overall_score || 0) * 100);
            const nicheLabel = NICHE_SHORT[p.niche] || p.niche || 'STEM';
            const dateLabel = slugDate(p.slug);

            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => onSelect(p.slug)}
                className={`hyer-corner-card w-full cursor-pointer p-4 text-left whitespace-normal! ${
                  isActive ? 'active' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--rf-cobalt)]">
                    {nicheLabel} · {(p.venue || 'neurips').toUpperCase()}
                  </span>
                  <span className="num text-xs font-bold text-[var(--rf-ink)]">{scorePct}%</span>
                </div>

                <div className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug text-[var(--rf-ink)]">
                  {p.title || p.slug}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[var(--rf-muted)]">
                  <span className="num">
                    {doneCount}/{totalPhases} phases{dateLabel ? ` · ${dateLabel}` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    {p.has_stats && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--rf-cobalt)]">
                        <CheckCircle size={13} weight="fill" /> Stats
                      </span>
                    )}
                    {p.has_pdf && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--rf-ink)]">
                        <FilePdf size={13} weight="fill" /> PDF
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
