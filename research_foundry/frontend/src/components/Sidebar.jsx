import React from 'react';
import { Flask, MagnifyingGlass, Plus, BookBookmark, Database } from '@phosphor-icons/react';
import { NICHE_SHORT, isDone, slugDate } from '../lib/api';

export function Sidebar({
  open,
  projects,
  allCount,
  activeSlug,
  liveSlug,
  livePhaseIdx,
  query,
  niche,
  niches,
  searchRef,
  health,
  busy,
  onQuery,
  onNiche,
  onSelect,
  onLaunch,
}) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Projects">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <Flask size={16} weight="bold" />
        </span>
        Research Foundry
      </div>

      <div className="side-tools">
        <button
          type="button"
          className="btn primary"
          onClick={() => onLaunch('niche')}
          aria-disabled={busy}
          title={busy ? 'A job is running' : 'Hunt research gaps in a niche (N)'}
        >
          <Plus size={16} weight="bold" /> New research run
        </button>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn sm grow" onClick={() => onLaunch('paper')} aria-disabled={busy}>
            <BookBookmark size={15} /> Seed paper
          </button>
          <button type="button" className="btn sm grow" onClick={() => onLaunch('datasets')} aria-disabled={busy}>
            <Database size={15} /> Datasets
          </button>
        </div>

        <div className="search">
          <MagnifyingGlass size={15} />
          <input
            ref={searchRef}
            className="input"
            type="search"
            value={query}
            placeholder="Search projects"
            aria-label="Search projects"
            onChange={(e) => onQuery(e.target.value)}
          />
          {!query && <span className="kbd" aria-hidden="true">/</span>}
        </div>
        <select className="select" value={niche} onChange={(e) => onNiche(e.target.value)} aria-label="Filter by niche">
          <option value="all">All niches</option>
          {niches.map((n) => (
            <option key={n.value} value={n.value}>
              {NICHE_SHORT[n.value] || n.label}
            </option>
          ))}
        </select>
      </div>

      <nav className="proj-list scroll" aria-label="Project list">
        {projects.length === 0 && (
          <p className="muted small" style={{ padding: '12px 10px' }}>
            {allCount === 0 ? 'No projects yet. Start a research run above.' : 'No projects match this filter.'}
          </p>
        )}
        {projects.map((p) => {
          const phases = p.phases || [];
          const done = phases.filter(isDone).length;
          return (
            <button
              key={p.slug}
              type="button"
              className={`proj ${p.slug === activeSlug ? 'active' : ''}`}
              aria-current={p.slug === activeSlug ? 'true' : undefined}
              onClick={() => onSelect(p.slug)}
            >
              <span className="proj-title">{p.title || p.slug}</span>
              <span className="proj-meta">
                <span>
                  {slugDate(p.slug)} · {NICHE_SHORT[p.niche] || p.niche}
                </span>
                <span className="row" style={{ gap: 8 }}>
                  <span className="pips" role="img" aria-label={`${done} of ${phases.length || 6} phases complete`}>
                    {(phases.length ? phases : Array.from({ length: 6 })).map((ph, i) => (
                      <i
                        key={i}
                        className={`pip ${ph && isDone(ph) ? 'done' : ''} ${liveSlug === p.slug && livePhaseIdx === i ? 'live' : ''}`}
                      />
                    ))}
                  </span>
                  {p.has_pdf && <span className="chip ok">PDF</span>}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="side-foot">
        <span className="row" style={{ gap: 8 }}>
          <i className={`dot ${health ? (health.tectonic ? 'ok' : 'warn') : ''}`} />
          {health ? (health.tectonic ? 'LaTeX compiler ready' : 'LaTeX compiler not found') : 'Checking environment…'}
        </span>
        <span className="small" style={{ opacity: 0.9 }}>
          Press <b>/</b> to search · <b>N</b> for a new run
        </span>
      </div>
    </aside>
  );
}
