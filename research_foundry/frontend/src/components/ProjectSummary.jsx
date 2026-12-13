import React from 'react';
import { ArrowRight, Lightning, Sparkle, WarningCircle } from '@phosphor-icons/react';
import { Bar } from '../lib/motion';
import { NICHE_SHORT, hasPendingCells, isDone, isFailed, nextPhase } from '../lib/api';

/** Works out the single most useful action to take next for the open project. */
function nextStep(detail, phases, livePhaseIdx, offline) {
  if (livePhaseIdx !== null) {
    return {
      text: `Phase ${livePhaseIdx} is running now.`,
      button: 'Watch live log',
      tab: 'runbook',
      kind: 'nav',
    };
  }
  const failed = phases.find(isFailed);
  if (failed) {
    return {
      urgent: true,
      text: `Action needed: Phase ${failed.phase} failed.`,
      button: 'Inspect Phase',
      tab: 'methodology',
      kind: 'nav',
    };
  }
  const next = nextPhase(phases);
  if (next) {
    const remaining = phases.filter((p) => !isDone(p)).length;
    if (offline) {
      return {
        text: `Next: Phase ${next.phase} (${next.name}) — ${remaining} left.`,
        button: 'View Experiments',
        tab: 'methodology',
        kind: 'nav',
      };
    }
    return {
      text: `Next: Run ${remaining} remaining phase${remaining > 1 ? 's' : ''} (starts at Phase ${next.phase}: ${next.name}).`,
      button: 'Run remaining phases',
      tab: 'methodology',
      kind: 'run-all',
    };
  }
  if (hasPendingCells(detail.paper)) {
    if (offline) {
      return {
        urgent: true,
        text: 'Action needed: re-draft the paper to fill empirical results.',
        button: 'Open Paper',
        tab: 'paper',
        kind: 'nav',
      };
    }
    return {
      urgent: true,
      text: 'All 6 phases done. Re-draft the paper to fill empirical results.',
      button: 'Draft & compile PDF',
      tab: 'paper',
      kind: 'draft-paper',
    };
  }
  if (detail.paper?.has_pdf) {
    return {
      text: 'Ready: All 6 phases are cached and your PDF is compiled.',
      button: 'Open Paper & PDF',
      tab: 'paper',
      kind: 'nav',
    };
  }
  if (offline) {
    return {
      text: 'All 6 phases are done. Open Paper to view LaTeX source.',
      button: 'Open Paper',
      tab: 'paper',
      kind: 'nav',
    };
  }
  return {
    text: 'All 6 phases are done. Next: compile your conference PDF.',
    button: 'Draft & compile PDF',
    tab: 'paper',
    kind: 'draft-paper',
  };
}

export function ProjectSummary({ detail, project, livePhaseIdx, busy, offline, onGoTo, onRunRemaining, onDraftPaper }) {
  if (!detail) return null;
  const phases = detail.phases || [];
  const done = phases.filter(isDone).length;
  const total = phases.length || 6;
  const step = nextStep(detail, phases, livePhaseIdx, offline);
  const title = detail.spec?.title || project?.title || detail.slug;

  const handleAction = () => {
    if (step.kind === 'run-all' && onRunRemaining) {
      onRunRemaining();
      onGoTo('methodology');
    } else if (step.kind === 'draft-paper' && onDraftPaper) {
      onDraftPaper();
      onGoTo('paper');
    } else {
      onGoTo(step.tab);
    }
  };

  return (
    <section aria-label="Open project" className="fade-group mb-4">
      <p className="rf-eyebrow text-[var(--rf-cobalt)]">
        {NICHE_SHORT[project?.niche] || 'STEM'} · {(detail.paper?.venue || project?.venue || 'neurips').toUpperCase()} ·{' '}
        <span className="font-mono-tech lowercase">projects/{detail.slug}</span>
      </p>
      <h2 className="font-display mt-2 text-3xl leading-[1.12] font-bold text-[var(--rf-ink)] md:text-[2.5rem]">{title}</h2>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[24px] bg-[var(--rf-ice)] p-5">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex items-center gap-2 text-base font-bold text-[var(--rf-ink)]">
            {step.urgent && <WarningCircle size={20} weight="fill" className="shrink-0 text-[var(--rf-cobalt)]" />}
            <span>{step.text}</span>
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Bar value={done / total} />
            <span className="shrink-0 text-sm font-bold text-[var(--rf-ink)]">
              <span className="num">{done}/{total}</span> phases cached
            </span>
          </div>
        </div>
        <button
          type="button"
          disabled={busy && step.kind !== 'nav'}
          onClick={handleAction}
          className="hyer-pill-dark hyer-pill-lg"
        >
          {step.kind === 'run-all' && <Lightning size={18} weight="fill" />}
          {step.kind === 'draft-paper' && <Sparkle size={18} weight="fill" />}
          <span>{step.button}</span>
          {step.kind === 'nav' && <ArrowRight size={18} weight="bold" />}
        </button>
      </div>
    </section>
  );
}
