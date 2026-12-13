import React from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { Bar } from '../lib/motion';
import { isDone, isFailed, NICHE_SHORT, slugDate } from '../lib/api';

function statusWords(p) {
  const phases = p.phases || [];
  if (phases.some(isFailed)) return 'Action needed: a phase failed';
  const bits = [];
  if (p.has_stats) bits.push('Results ready');
  if (p.has_pdf) bits.push('PDF ready');
  if (bits.length) return bits.join(' · ');
  return phases.some(isDone) ? 'In progress' : 'Not run yet';
}

function ProjectCard({ project: p, isActive, onSelect }) {
  const done = (p.phases || []).filter(isDone).length;
  const total = (p.phases || []).length || 6;
  const score = Math.round((p.overall_score || 0) * 100);
  const title = p.title || p.slug;
  const dateLabel = slugDate(p.slug);
  const niche = NICHE_SHORT[p.niche] || p.niche || 'STEM';
  const venue = (p.venue || 'neurips').toUpperCase();

  return (
    <li className={`hyer-corner-card liftable shrink-0 p-4 ${isActive ? 'active' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-bold text-[var(--rf-cobalt)]">
          {niche} · {venue}
        </span>
        <span className="num text-2xl leading-none font-semibold text-[var(--rf-ink)]">
          {score}
          <span className="text-sm">%</span>
        </span>
      </div>

      <p className="mt-2 line-clamp-3 text-[15px] leading-snug font-bold text-[var(--rf-ink)]">{title}</p>

      <div className="mt-3 flex items-center gap-2">
        <Bar value={done / total} trackClassName="bg-[var(--rf-sky-mid)]" />
        <span className="num shrink-0 text-xs font-semibold text-[var(--rf-ink-2)]">
          {done}/{total}
        </span>
      </div>
      <p className="mt-2 text-xs font-bold text-[var(--rf-ink-2)]">{statusWords(p)}</p>
      {dateLabel && <p className="num mt-0.5 text-xs text-[var(--rf-muted)]">{dateLabel}</p>}

      <button
        type="button"
        aria-pressed={isActive}
        aria-label={`Open project: ${title}. ${niche}, ${venue}. Gap score ${score}%. ${done} of ${total} phases done. ${statusWords(p)}. ${dateLabel}`}
        onClick={() => onSelect(p.slug)}
        className="rf-stretch ring-inside"
      />
    </li>
  );
}

export function PortfolioRail({ projects, config, activeSlug, query, nicheFilter, onQuery, onFilter, onSelect }) {
  const niches = config?.niches?.length
    ? config.niches
    : [
        { value: 'ai_ml', label: 'AI & ML' },
        { value: 'systems_sec_robotics', label: 'Systems, Sec & Robotics' },
        { value: 'bio_compbio', label: 'Bio & CompBio' },
        { value: 'general_stem', label: 'General STEM' },
      ];

  return (
    <aside aria-label="Projects" className="flex min-w-0 flex-col gap-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Your projects</h2>
        <span className="text-sm font-bold text-[var(--rf-muted)]">
          <span className="num">{projects.length}</span> total
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <MagnifyingGlass
            size={16}
            weight="bold"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--rf-muted)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
            className="rf-field pl-10!"
          />
        </div>

        <select value={nicheFilter} onChange={(e) => onFilter(e.target.value)} aria-label="Filter by STEM niche" className="rf-field">
          <option value="all">All STEM niches</option>
          {niches.map((n) => (
            <option key={n.value} value={n.value}>
              {n.label}
            </option>
          ))}
        </select>
      </div>

      {projects.length === 0 ? (
        <p className="hyer-corner-card p-5 text-sm text-[var(--rf-muted)]">
          No matching projects. Clear the search or start a new hunt.
        </p>
      ) : (
        <ul className="flex max-h-[52svh] flex-col gap-3 overflow-y-auto p-1 lg:max-h-[120svh]">
          {projects.map((p) => (
            <ProjectCard key={p.slug} project={p} isActive={p.slug === activeSlug} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </aside>
  );
}
