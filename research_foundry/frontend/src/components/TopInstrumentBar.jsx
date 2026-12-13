import React from 'react';
import { Plus, StopCircle, CheckCircle, WarningCircle, Broadcast } from '@phosphor-icons/react';

export const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview & Gaps' },
  { id: 'methodology', label: 'Methodology & Phases' },
  { id: 'literature', label: 'Literature' },
  { id: 'datasets', label: 'Datasets' },
  { id: 'paper', label: 'Paper Studio' },
  { id: 'runbook', label: 'Runbook & Console' },
];

export function TopInstrumentBar({
  health,
  offline,
  running,
  activeTab,
  onSelectTab,
  onOpenModal,
  onCheckEnv,
  onStop,
}) {
  return (
    <header className="w-full px-6 pt-7 pb-4 md:px-12">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('overview');
          }}
          className="font-display text-3xl font-bold tracking-[-0.03em] text-[var(--rf-ink)] select-none md:text-4xl"
        >
          Foundry<sup className="ml-0.5 text-sm font-semibold">®</sup>
        </a>

        <nav aria-label="Primary workspace sections" className="flex flex-wrap items-center gap-5 md:gap-7">
          {WORKSPACE_TABS.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTab(t.id)}
                className={`hyer-nav-link cursor-pointer bg-transparent text-[13px] font-semibold transition-colors ${
                  isActive
                    ? 'active text-[var(--rf-ink)]'
                    : 'text-[var(--rf-ink-2)] hover:text-[var(--rf-ink)]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCheckEnv}
            title="Verify local environment & LaTeX toolchain"
            className="hyer-pill-outline inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs"
          >
            {offline ? (
              <>
                <Broadcast size={14} weight="bold" className="text-[var(--rf-cobalt)]" />
                <span>Static Preview</span>
              </>
            ) : health?.tectonic ? (
              <>
                <CheckCircle size={14} weight="fill" className="text-[var(--rf-cobalt)]" />
                <span>TeX Ready</span>
              </>
            ) : (
              <>
                <WarningCircle size={14} weight="fill" className="text-[var(--rf-cobalt)]" />
                <span>Check Env</span>
              </>
            )}
          </button>

          {running ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--rf-cobalt)] px-4 py-2 text-xs font-bold text-white transition hover:bg-[var(--rf-ink)]"
            >
              <StopCircle size={15} weight="bold" />
              <span>Running · Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenModal('niche')}
              title="Launch New Research Project"
              className="hyer-pill-dark inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-xs"
            >
              <Plus size={15} weight="bold" />
              <span>New Project</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
