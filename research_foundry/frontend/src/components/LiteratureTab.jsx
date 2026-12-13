import React, { useMemo, useState } from 'react';
import { BookOpen, WarningCircle, MagnifyingGlass } from '@phosphor-icons/react';
import { VenueHistogram } from './Charts';

function SourceChip({ name, info }) {
  const obj = typeof info === 'object' && info !== null ? info : { count: info, ok: true };
  const ok = obj.ok !== false;
  return (
    <span
      title={ok ? undefined : String(obj.error || 'Source failed')}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
        ok
          ? 'bg-[var(--rf-ice)] text-[var(--rf-ink)]'
          : 'bg-[var(--rf-navy)] text-white'
      }`}
    >
      {!ok && <WarningCircle size={13} weight="fill" />}
      <span>{name}</span>
      <span className="num font-bold">{obj.count ?? 0}</span>
      {!ok && <span className="text-[var(--rf-sky-mid)]">· Rate Limited</span>}
    </span>
  );
}

export function LiteratureTab({ detail }) {
  const [paperFilter, setPaperFilter] = useState('');
  if (!detail) return null;

  const lit = detail.literature || {};
  const papers = lit.papers || [];
  const failed = Object.entries(lit.sources || {}).filter(([, v]) => v && typeof v === 'object' && v.ok === false);

  const visiblePapers = useMemo(() => {
    const q = paperFilter.trim().toLowerCase();
    if (!q) return papers;
    return papers.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.venue || '').toLowerCase().includes(q) ||
        (p.authors || []).join(' ').toLowerCase().includes(q)
    );
  }, [papers, paperFilter]);

  return (
    <div className="fade-group flex flex-col gap-10">
      {/* Corpus Overview + Venue Distribution */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="hyer-corner-card p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-[var(--rf-cobalt)]">
            <BookOpen size={20} weight="bold" />
            <span className="text-xs font-bold uppercase tracking-wider">Literature Corpus</span>
          </div>
          <div className="num mt-3 font-display text-5xl font-bold text-[var(--rf-ink)]">
            {lit.total_unique ?? papers.length}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--rf-muted)]">
            Deduplicated scholarly works retrieved across arXiv, OpenAlex, Semantic Scholar, CrossRef, PubMed, and EuropePMC.
          </p>

          {lit.query && (
            <div className="mt-4 rounded-xl bg-white p-3 font-mono-tech text-xs text-[var(--rf-ink)]">
              Query: {lit.query}
            </div>
          )}

          {lit.sources && (
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(lit.sources).map(([src, info]) => (
                <SourceChip key={src} name={src} info={info} />
              ))}
            </div>
          )}
        </div>

        <div className="hyer-corner-card p-6 lg:col-span-7">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Venue Distribution</h3>
            <span className="text-xs text-[var(--rf-muted)]">Top retrieved venues</span>
          </div>
          <VenueHistogram landscape={lit.landscape} />
        </div>
      </section>

      {failed.length > 0 && (
        <div className="rounded-2xl bg-[var(--rf-navy)] p-5 text-xs leading-relaxed text-white shadow-[var(--shadow-navy)]">
          <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[var(--rf-sky-mid)]">
            <WarningCircle size={16} weight="fill" />
            <span>Action Needed · {failed.length} Source(s) Rate-Limited</span>
          </div>
          <p className="mt-1.5 text-[var(--rf-sky-soft)]">
            Sources affected: {failed.map(([k]) => k).join(', ')}. Set <code>SEMANTIC_SCHOLAR_API_KEY</code> or{' '}
            <code>OPENALEX_EMAIL</code> in <code>.env</code> for higher burst limits.
          </p>
        </div>
      )}

      {/* Searchable Retrieved Papers Table */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Retrieved Papers</h3>
            <p className="num text-xs text-[var(--rf-muted)]">
              Showing {visiblePapers.length} of {papers.length} works
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <MagnifyingGlass
              size={14}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--rf-muted)]"
            />
            <input
              type="text"
              value={paperFilter}
              onChange={(e) => setPaperFilter(e.target.value)}
              placeholder="Search retrieved papers..."
              aria-label="Search retrieved papers"
              className="w-full rounded-full border border-[var(--rf-rule)] bg-white py-2 pr-4 pl-9 text-xs text-[var(--rf-ink)]"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl bg-[var(--rf-ice)] p-4">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="text-[var(--rf-muted)]">
                <th className="py-3 pr-4 font-semibold">Title &amp; Authors</th>
                <th className="py-3 px-3 font-semibold">Venue</th>
                <th className="num py-3 px-3 font-semibold">Year</th>
                <th className="num py-3 pl-3 text-right font-semibold">Citations</th>
              </tr>
            </thead>
            <tbody>
              {visiblePapers.map((p, i) => (
                <tr key={p.uid || i} className="transition-colors hover:bg-white">
                  <td className="rounded-l-xl py-3.5 pr-4 pl-2">
                    <div className="text-sm font-semibold text-[var(--rf-ink)]">
                      {p.url ? (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-[var(--rf-cobalt)] hover:underline"
                        >
                          {p.title}
                        </a>
                      ) : (
                        p.title
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--rf-muted)]">
                      {(p.authors || []).slice(0, 3).join(', ')}
                      {(p.authors || []).length > 3 ? ' et al.' : ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-[var(--rf-ink-2)]">{p.venue || 'Preprint'}</td>
                  <td className="num py-3.5 px-3 text-[var(--rf-ink-2)]">{p.year || '—'}</td>
                  <td className="num rounded-r-xl py-3.5 pr-2 pl-3 text-right font-bold text-[var(--rf-ink)]">
                    {p.citation_count ?? 0}
                  </td>
                </tr>
              ))}
              {visiblePapers.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-[var(--rf-muted)]">
                    No papers match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
