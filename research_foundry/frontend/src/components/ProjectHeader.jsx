import React, { useRef } from 'react';
import { CheckCircle, List, Play, SpinnerGap, StopCircle, FilePdf } from '@phosphor-icons/react';
import { NICHE_SHORT, isDone, nextPhase } from '../lib/api';

export const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'paper', label: 'Paper' },
];

export function ProjectHeader({ project, phases, hasPdf, busy, running, livePhaseIdx, tab, onTab, onRunPhase, onRunAll, onOpenPaper, onStop, onOpenNav }) {
  const tabRefs = useRef([]);
  const next = nextPhase(phases);
  const doneCount = phases.filter(isDone).length;

  // Arrow-key navigation across tabs (roving tabindex).
  const onTabKey = (e, idx) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const target = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (idx + dir + TABS.length) % TABS.length;
    onTab(TABS[target].id);
    tabRefs.current[target]?.focus();
  };

  let action;
  if (running) {
    action = (
      <button type="button" className="btn danger" onClick={onStop}>
        <StopCircle size={17} weight="bold" /> Stop run
      </button>
    );
  } else if (!next) {
    action = (
      <button type="button" className="btn primary" onClick={onOpenPaper}>
        <FilePdf size={17} weight="bold" /> {hasPdf ? 'Open paper' : 'Compile paper'}
      </button>
    );
  } else if (doneCount === 0) {
    action = (
      <button type="button" className="btn primary" aria-disabled={busy} onClick={onRunAll}>
        <Play size={16} weight="fill" /> Run all phases + paper
      </button>
    );
  } else {
    action = (
      <>
        <button type="button" className="btn" aria-disabled={busy} onClick={onRunAll}>
          Run all
        </button>
        <button type="button" className="btn primary" aria-disabled={busy} onClick={() => onRunPhase(next.phase)}>
          <Play size={16} weight="fill" /> Run phase {next.phase}
        </button>
      </>
    );
  }

  return (
    <header className="main-head">
      <div className="head-top">
        <div className="row" style={{ alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
          <button type="button" className="icon-btn mobile-only" aria-label="Open project list" onClick={onOpenNav}>
            <List size={20} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div className="row wrap" style={{ gap: 8, marginBottom: 6 }}>
              <span className="chip accent">{NICHE_SHORT[project.niche] || project.niche}</span>
              <span className="chip">{String(project.venue || '').toUpperCase()}</span>
              {project.gap_class && <span className="chip">{project.gap_class.replace(/_/g, ' ').toLowerCase()}</span>}
              {project.overall_score > 0 && <span className="chip num">score {Math.round(project.overall_score * 100)}</span>}
            </div>
            <h1 className="head-title">{project.title}</h1>
          </div>
        </div>
        <div className="row" style={{ flex: 'none' }}>
          {running && (
            <span className="chip accent" role="status">
              <SpinnerGap size={13} className="spin" /> Working
            </span>
          )}
          {action}
        </div>
      </div>

      <ol className="stepper" style={{ listStyle: 'none', padding: 0 }} aria-label="Pipeline progress">
        {phases.map((ph, i) => {
          const done = isDone(ph);
          const live = running && livePhaseIdx === ph.phase;
          const isNext = !done && next && next.phase === ph.phase && !running;
          return (
            <li key={ph.phase}>
              <button
                type="button"
                className={`step ${done ? 'done' : ''} ${isNext ? 'next' : ''} ${live ? 'live' : ''}`}
                style={{ width: '100%' }}
                onClick={() => onTab('pipeline')}
                title={ph.name}
              >
                <span className="s-n">
                  {done ? <CheckCircle size={13} weight="fill" /> : live ? <SpinnerGap size={13} className="spin" /> : null}
                  Phase {ph.phase}
                </span>
                <span className="s-t">{ph.name}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="tabs" role="tablist" aria-label="Project sections">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => (tabRefs.current[i] = el)}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === t.id}
            aria-controls="tabpanel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => onTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
    </header>
  );
}
