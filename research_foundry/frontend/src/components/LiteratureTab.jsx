import React, { useMemo, useState } from 'react';
import { WarningCircle, MagnifyingGlass } from '@phosphor-icons/react';
import { VenueHistogram } from './Charts';
import { Reveal } from '../lib/motion';

function sourceInfo(info) {
  const obj = typeof info === 'object' && info !== null ? info : { count: info, ok: true };
  return { count: obj.count ?? 0, ok: obj.ok !== false, error: String(obj.error || 'Source failed') };
}

/** Says why a source failed, instead of guessing that every failure is a rate limit. */
const failureWords = (error) => (/429|rate/i.test(error) ? 'rate limited' : 'failed');

function SourceChip({ name, info }) {
  const { count, ok, error } = sourceInfo(info);
  return (
    <li
      title={ok ? undefined : error}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-bold ${
        ok ? 'bg-white text-[var(--rf-ink)]' : 'bg-[var(--rf-navy)] text-white'
      }`}
    >
      {!ok && <WarningCircle size={14} weight="fill" />}
      <span>{name}</span>
      <span className="num">{ok ? count : failureWords(error)}</span>
    </li>
  );
}

export function LiteratureTab({ detail }) {
  const [paperFilter, setPaperFilter] = useState('');
  const lit = detail?.literature || {};
  const papers = lit.papers;

  // Hooks must run on every render, including before a project has loaded.
  const visiblePapers = useMemo(() => {
    const all = papers || [];
    const q = paperFilter.trim().toLowerCase();
    if (!q) return all;
    return all.filter((p) =>
      [p.title, p.venue, (p.authors || []).join(' ')].some((field) => (field || '').toLowerCase().includes(q))
    );
  }, [papers, paperFilter]);

  if (!detail) return null;

  const total = (papers || []).length;
  const failed = Object.entries(lit.sources || {}).filter(([, v]) => !sourceInfo(v).ok);

  return (
    <div className="flex flex-col gap-10">
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Reveal className="rounded-[24px] bg-[var(--rf-ice)] p-6">
          <h3 className="rf-eyebrow text-[var(--rf-cobalt)]">Literature found</h3>
          <p className="num mt-2 text-7xl leading-none font-semibold text-[var(--rf-ink)]">{lit.total_unique ?? total}</p>
          <p className="mt-2 text-base font-bold text-[var(--rf-ink)]">unique works</p>
          {lit.query && (
            <p className="num mt-4 rounded-2xl bg-white p-3 text-[13px] text-[var(--rf-ink)]">Query: {lit.query}</p>
          )}
          {lit.sources && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {Object.entries(lit.sources).map(([src, info]) => (
                <SourceChip key={src} name={src} info={info} />
              ))}
            </ul>
          )}
        </Reveal>

        <Reveal className="rounded-[24px] bg-[var(--rf-ice)] p-6" delay={0.08}>
          <h3 className="font-display mb-4 text-xl font-bold text-[var(--rf-ink)]">Where they were published</h3>
          <VenueHistogram landscape={lit.landscape} />
        </Reveal>
      </section>

      {failed.length > 0 && (
        <div className="rf-dark rounded-[24px] bg-[var(--rf-navy)] p-5 text-sm leading-relaxed text-white shadow-[var(--shadow-navy)]">
          <p className="flex items-center gap-2 text-base font-bold">
            <WarningCircle size={20} weight="fill" />
            Action needed: {failed.length} source{failed.length > 1 ? 's' : ''} did not respond
          </p>
          <p className="mt-1.5 text-[var(--rf-sky-soft)]">
            {failed.map(([k, v]) => `${k} (${failureWords(sourceInfo(v).error)})`).join(', ')}. This corpus may be
            incomplete. Re-run the hunt later, or set <code>SEMANTIC_SCHOLAR_API_KEY</code> or{' '}
            <code>OPENALEX_EMAIL</code> in <code>.env</code> for higher limits.
          </p>
        </div>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Retrieved papers</h3>
            <p className="text-sm text-[var(--rf-muted)]">
              Showing {visiblePapers.length} of {total}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <MagnifyingGlass
              size={16}
              weight="bold"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--rf-muted)]"
            />
            <input
              type="text"
              value={paperFilter}
              onChange={(e) => setPaperFilter(e.target.value)}
              placeholder="Search papers"
              aria-label="Search retrieved papers"
              className="rf-field pl-10!"
            />
          </div>
        </div>

        <div className="@container rounded-[24px] bg-[var(--rf-ice)] p-3">
          <table className="rf-table">
            <thead>
              <tr className="text-[13px] text-[var(--rf-muted)]">
                <th className="px-3 py-2 font-bold">Title and authors</th>
                <th className="w-40 px-3 py-2 font-bold">Venue</th>
                <th className="px-3 py-2 font-bold">Year</th>
                <th className="px-3 py-2 text-right font-bold">Citations</th>
              </tr>
            </thead>
            <tbody>
              {visiblePapers.map((p, i) => (
                <tr key={p.uid || i} className="hover:bg-white">
                  <td className="rf-cell-lead rounded-l-2xl px-3 py-3">
                    {p.url ? (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-[15px] leading-snug font-bold text-[var(--rf-ink)] underline-offset-2 hover:text-[var(--rf-cobalt)] hover:underline"
                      >
                        {p.title}
                      </a>
                    ) : (
                      <span className="block text-[15px] leading-snug font-bold text-[var(--rf-ink)]">{p.title}</span>
                    )}
                    <span className="mt-1 block text-[13px] text-[var(--rf-muted)]">
                      {(p.authors || []).slice(0, 3).join(', ')}
                      {(p.authors || []).length > 3 ? ' et al.' : ''}
                    </span>
                  </td>
                  <td data-label="Venue" className="px-3 py-3 text-[var(--rf-ink-2)]">
                    {p.venue || 'Preprint'}
                  </td>
                  <td data-label="Year" className="num px-3 py-3 text-[var(--rf-ink-2)]">
                    {p.year || '—'}
                  </td>
                  <td data-label="Citations" className="num rounded-r-2xl px-3 py-3 text-right font-semibold text-[var(--rf-ink)]">
                    {p.citation_count ?? 0}
                  </td>
                </tr>
              ))}
              {visiblePapers.length === 0 && (
                <tr>
                  <td colSpan={4} className="rf-cell-lead px-3 py-6 text-center text-sm text-[var(--rf-muted)]">
                    No papers match your search.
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
