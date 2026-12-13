import React from 'react';

// Ordered the way a project is actually worked through: Plan first, then Gap -> Paper, plus Console utility.
export const WORKSPACE_TABS = [
  {
    id: 'plan',
    step: 1,
    label: 'Plan & Vault',
    help: 'See your saved discovery summary, follow stages 1–4 in order, and access every stored file without re-running.',
  },
  { id: 'overview', step: 2, label: 'Gap', help: 'Read the research gap this project targets and compare the alternatives.' },
  { id: 'literature', step: 3, label: 'Literature', help: 'Check the papers the gap is built on.' },
  { id: 'datasets', step: 4, label: 'Datasets', help: 'See what you can download now and what needs an access request.' },
  { id: 'methodology', step: 5, label: 'Phases', help: 'Run remaining phases (cached phases stay skipped) and inspect results.' },
  { id: 'paper', step: 6, label: 'Paper', help: 'Compile the manuscript and download the PDF.' },
  { id: 'runbook', label: 'Console', help: 'Watch live logs, inspect saved raw output, and check your toolchain.' },
];

export function WorkspaceTabs({ activeTab, onSelect }) {
  const active = WORKSPACE_TABS.find((t) => t.id === activeTab) || WORKSPACE_TABS[0];
  return (
    <div className="bg-[var(--rf-white)] pt-3 pb-4">
      <nav aria-label="Project steps" className="flex flex-wrap gap-1">
        {WORKSPACE_TABS.map((t) => {
          const isActive = t.id === activeTab;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={isActive ? 'step' : undefined}
              onClick={() => onSelect(t.id)}
              className={`relative inline-flex min-h-[48px] items-center gap-2 rounded-xl px-3.5 text-base font-bold transition-colors ${
                isActive ? 'text-[var(--rf-ink)]' : 'text-[var(--rf-muted)] hover:bg-[var(--rf-ice)] hover:text-[var(--rf-ink)]'
              }`}
            >
              {t.step && (
                <span
                  className={`num flex h-6 w-6 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                    isActive ? 'bg-[var(--rf-cobalt)] text-white' : 'bg-[var(--rf-sky-soft)] text-[var(--rf-ink)]'
                  }`}
                >
                  {t.step}
                </span>
              )}
              <span>{t.label}</span>
              <span
                aria-hidden="true"
                className={`absolute inset-x-3 bottom-0 h-1 rounded-full bg-[var(--rf-cobalt)] transition-transform duration-300 ${
                  isActive ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          );
        })}
      </nav>
      <p className="mt-3 text-sm font-semibold text-[var(--rf-ink-2)]">{active.help}</p>
    </div>
  );
}
