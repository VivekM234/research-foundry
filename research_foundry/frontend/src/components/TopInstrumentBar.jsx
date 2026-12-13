import React from 'react';
import { Plus, StopCircle, CheckCircle, WarningCircle, Broadcast } from '@phosphor-icons/react';

export function TopInstrumentBar({ health, offline, running, onHome, onOpenModal, onCheckEnv, onStop }) {
  return (
    <header className="rf-wrap flex flex-wrap items-center justify-between gap-4 pt-6 pb-4">
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onHome();
        }}
        className="font-display inline-flex min-h-[40px] items-center text-3xl font-bold text-[var(--rf-ink)] select-none md:text-4xl"
      >
        Foundry<sup className="ml-0.5 font-sans text-sm font-bold">®</sup>
      </a>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onCheckEnv}
          title="Verify local environment and LaTeX toolchain"
          className="hyer-pill-outline"
        >
          {offline ? (
            <>
              <Broadcast size={16} weight="bold" className="text-[var(--rf-cobalt)]" />
              <span>Preview only</span>
            </>
          ) : health?.tectonic ? (
            <>
              <CheckCircle size={16} weight="fill" className="text-[var(--rf-cobalt)]" />
              <span>TeX ready</span>
            </>
          ) : (
            <>
              <WarningCircle size={16} weight="fill" className="text-[var(--rf-cobalt)]" />
              <span>Check setup</span>
            </>
          )}
        </button>

        {running ? (
          <button type="button" onClick={onStop} className="hyer-pill-cobalt">
            <StopCircle size={16} weight="bold" />
            <span>Running · Stop</span>
          </button>
        ) : (
          <button type="button" onClick={() => onOpenModal('niche')} className="hyer-pill-dark">
            <Plus size={16} weight="bold" />
            <span>New project</span>
          </button>
        )}
      </div>
    </header>
  );
}
