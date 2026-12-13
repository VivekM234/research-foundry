import React from 'react';

// Ordered linearly: Gap & Plan -> Literature -> Datasets -> Experiments -> Paper, plus Files & Logs.
export const WORKSPACE_TABS = [
  {
    id: 'overview',
    step: 1,
    label: 'Gap & Plan',
    help: 'Review the research gap, hypotheses, baselines, and your step-by-step plan.',
  },
  {
    id: 'literature',
    step: 2,
    label: 'Literature',
    help: 'Check the papers and venue coverage this gap is built on.',
  },
  {
    id: 'datasets',
    step: 3,
    label: 'Datasets',
    help: 'See open benchmarks you can download now and datasets requiring an access request.',
  },
  {
    id: 'methodology',
    step: 4,
    label: 'Experiments',
    help: 'Run Phases 0–5 (cached phases are skipped) and inspect statistical results.',
  },
  {
    id: 'paper',
    step: 5,
    label: 'Paper',
    help: 'Draft, compile, and download your conference LaTeX paper and PDF.',
  },
  {
    id: 'runbook',
    label: 'Files & Logs',
    help: 'Inspect live logs, run history, saved project files, and the agent runbook.',
  },
];

export function WorkspaceTabs({ activeTab, onSelect }) {
  const active = WORKSPACE_TABS.find((t) => t.id === activeTab) || WORKSPACE_TABS[0];
  return (
    <div className="bg-[var(--rf-white)] pt-2 pb-4">
      <div
        role="tablist"
        aria-label="Project workflow steps"
        className="flex flex-nowrap gap-1 overflow-x-auto border-b border-[var(--rf-rule)] pb-1"
      >
        {WORKSPACE_TABS.map((t) => {
          const isActive = t.id === activeTab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={isActive}
              onClick={() => onSelect(t.id)}
              className={`relative inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-[15px] font-bold transition-colors ${
                isActive ? 'text-[var(--rf-ink)]' : 'text-[var(--rf-muted)] hover:bg-[var(--rf-ice)] hover:text-[var(--rf-ink)]'
              }`}
            >
              {t.step && (
                <span
                  className={`num flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                    isActive ? 'bg-[var(--rf-cobalt)] text-white' : 'bg-[var(--rf-sky-soft)] text-[var(--rf-ink)]'
                  }`}
                >
                  {t.step}
                </span>
              )}
              <span className="whitespace-nowrap">{t.label}</span>
              <span
                aria-hidden="true"
                className={`absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[var(--rf-cobalt)] transition-transform duration-300 ${
                  isActive ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-sm font-semibold text-[var(--rf-ink-2)]">{active.help}</p>
    </div>
  );
}
