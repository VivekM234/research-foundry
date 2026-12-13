import React, { useState } from 'react';
import { CaretDown, CaretUp, StopCircle, TerminalWindow, SpinnerGap, CheckCircle } from '@phosphor-icons/react';
import { formatDuration } from '../lib/api';

export function CommandDrawer({ status, onStop }) {
  const [open, setOpen] = useState(false);

  const running = Boolean(status?.running);
  const rawLogs = status?.logs;
  const logText = Array.isArray(rawLogs) ? rawLogs.slice(-80).join('\n') : String(rawLogs || '');
  const hasLogs = logText.trim().length > 0;

  if (!running && !hasLogs) return null;

  return (
    <div className="fade-group fixed right-4 bottom-4 left-4 z-40 mx-auto max-w-[1200px] overflow-hidden rounded-2xl bg-[var(--rf-navy-deep)] text-white shadow-[var(--shadow-navy)]">
      <div className="flex items-center justify-between gap-4 px-5 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
        >
          {running ? (
            <SpinnerGap size={16} className="shrink-0 animate-spin text-[var(--rf-sky-mid)]" />
          ) : (
            <CheckCircle size={16} weight="fill" className="shrink-0 text-[var(--rf-sky-mid)]" />
          )}
          <TerminalWindow size={16} className="shrink-0 text-[var(--rf-sky-mid)]" />
          <span className="truncate font-mono-tech text-xs font-semibold">
            {running ? 'RUNNING NOW' : status?.returncode === 0 ? 'COMPLETED' : 'FINISHED'} ·{' '}
            {status?.action || 'pipeline'} {status?.command ? `— ${status.command}` : ''}
          </span>
          {status?.elapsed > 0 && (
            <span className="num shrink-0 text-xs text-[var(--rf-sky-mid)]">{formatDuration(status.elapsed)}</span>
          )}
          {!running && status?.returncode !== null && status?.returncode !== undefined && (
            <span className="num shrink-0 rounded-full bg-[var(--rf-navy-elevated)] px-2.5 py-0.5 text-xs text-white">
              exit {status.returncode}
            </span>
          )}
          <span className="ml-auto shrink-0 text-[var(--rf-sky-mid)]">
            {open ? <CaretDown size={15} /> : <CaretUp size={15} />}
          </span>
        </button>

        {running && (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--rf-cobalt)] px-4 py-1.5 text-xs font-bold text-white"
          >
            <StopCircle size={14} weight="bold" />
            <span>Stop</span>
          </button>
        )}
      </div>

      {(open || running) && (
        <pre className="max-h-56 overflow-y-auto bg-[#070b16] px-5 py-3.5 font-mono-tech text-xs leading-relaxed text-[var(--rf-sky-soft)]">
          {logText || 'Initializing command...'}
        </pre>
      )}
    </div>
  );
}
