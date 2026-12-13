import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CaretDown, CaretUp, SpinnerGap, CheckCircle, WarningCircle, X } from '@phosphor-icons/react';
import { EASE, move } from '../lib/motion';
import { formatDuration } from '../lib/api';

export function CommandDrawer({ status, onStop }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const running = Boolean(status?.running);
  const rawLogs = status?.logs;
  const logText = Array.isArray(rawLogs) ? rawLogs.slice(-80).join('\n') : String(rawLogs || '');

  // A new job brings a dismissed drawer back, even one that finished between two polls.
  useEffect(() => {
    setDismissed(false);
  }, [status?.started_at]);

  // returncode is null until a job has actually finished, so a fresh page shows nothing.
  if (!running && (dismissed || status?.returncode == null)) return null;

  const failed = !running && status?.returncode != null && status.returncode !== 0;
  const state = running ? 'Running' : failed ? 'Action needed: job failed' : 'Completed';
  const Icon = running ? SpinnerGap : failed ? WarningCircle : CheckCircle;

  return (
    <>
      {/* Keeps the end of the page reachable above the fixed panel */}
      <div aria-hidden="true" className={`bg-[var(--rf-ink)] ${open ? 'h-[22rem]' : 'h-28'}`} />
      <motion.div
        initial={{ opacity: 0, transform: move('translateY(48px)') }}
        animate={{ opacity: 1, transform: move('translateY(0px)') }}
        transition={{ duration: 0.32, ease: EASE }}
        className="fade-group rf-dark fixed right-3 bottom-3 left-3 z-40 mx-auto max-w-[1100px] overflow-hidden rounded-[24px] bg-[var(--rf-navy-deep)] text-white shadow-[var(--shadow-navy)]"
      >
        <div className="flex items-center gap-2 p-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="ring-inside flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 text-left"
          >
            <Icon size={22} weight={running ? 'bold' : 'fill'} className={`shrink-0 ${running ? 'animate-spin' : ''}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{state}</span>
              <span className="num block truncate text-xs text-[var(--rf-sky-mid)]">
                {status?.action || 'pipeline'}
                {failed ? ` · exit ${status.returncode}` : ''}
                {status?.elapsed > 0 ? ` · ${formatDuration(status.elapsed)}` : ''}
              </span>
            </span>
            {open ? <CaretDown size={18} weight="bold" className="shrink-0" /> : <CaretUp size={18} weight="bold" className="shrink-0" />}
          </button>

          {running ? (
            <button type="button" onClick={onStop} className="hyer-pill-light">
              Stop
            </button>
          ) : (
            <button
              type="button"
              aria-label="Dismiss job panel"
              onClick={() => setDismissed(true)}
              className="ring-inside flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--rf-navy-elevated)]"
            >
              <X size={18} weight="bold" />
            </button>
          )}
        </div>

        {open && (
          <pre className="max-h-[34svh] overflow-y-auto bg-[var(--rf-navy-black)] px-5 py-4 text-[13px] leading-relaxed break-all whitespace-pre-wrap text-[var(--rf-sky-soft)]">
            {status?.command ? `$ ${status.command}\n` : ''}
            {logText || 'Starting…'}
          </pre>
        )}
      </motion.div>
    </>
  );
}
