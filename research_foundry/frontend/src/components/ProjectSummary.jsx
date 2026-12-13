import React from 'react';
import { ArrowRight, WarningCircle } from '@phosphor-icons/react';
import { Bar } from '../lib/motion';
import { NICHE_SHORT, hasPendingCells, isDone, isFailed, nextPhase } from '../lib/api';

/** Works out the single most useful thing to do next for the open project. */
function nextStep(detail, phases, livePhaseIdx) {
  if (livePhaseIdx !== null) {
    return { text: `Phase ${livePhaseIdx} is running now.`, button: 'Watch progress', tab: 'methodology' };
  }
  const failed = phases.find(isFailed);
  if (failed) {
    return { urgent: true, text: `Action needed: Phase ${failed.phase} failed.`, button: 'Fix the phase', tab: 'methodology' };
  }
  const next = nextPhase(phases);
  if (next) {
    return {
      text: `Next: Follow your Plan or run Phase ${next.phase} (${next.name}).`,
      button: `Open Project Plan`,
      tab: 'plan',
    };
  }
  if (hasPendingCells(detail.paper)) {
    return { urgent: true, text: 'Action needed: re-draft the paper to fill empirical results.', button: 'Update paper', tab: 'paper' };
  }
  if (detail.paper?.has_pdf) {
    return { text: 'All 6 phases are saved and your PDF is compiled.', button: 'Open the paper', tab: 'paper' };
  }
  return { text: 'All phases are done. Next: compile the paper.', button: 'Compile the paper', tab: 'paper' };
}

export function ProjectSummary({ detail, project, livePhaseIdx, onGoTo }) {
  if (!detail) return null;
  const phases = detail.phases || [];
  const done = phases.filter(isDone).length;
  const total = phases.length || 6;
  const step = nextStep(detail, phases, livePhaseIdx);
  const title = detail.spec?.title || project?.title || detail.slug;

  return (
    <section aria-label="Open project" className="fade-group mb-4">
      <p className="rf-eyebrow text-[var(--rf-cobalt)]">
        {NICHE_SHORT[project?.niche] || 'STEM'} · {(detail.paper?.venue || project?.venue || 'neurips').toUpperCase()} · Saved in{' '}
        <span className="font-mono-tech lowercase">projects/{detail.slug}</span>
      </p>
      <h2 className="font-display mt-2 text-3xl leading-[1.12] font-bold text-[var(--rf-ink)] md:text-[2.75rem]">{title}</h2>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[24px] bg-[var(--rf-ice)] p-5">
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
        <button type="button" onClick={() => onGoTo(step.tab)} className="hyer-pill-dark hyer-pill-lg">
          <span>{step.button}</span>
          <ArrowRight size={18} weight="bold" />
        </button>
      </div>
    </section>
  );
}
