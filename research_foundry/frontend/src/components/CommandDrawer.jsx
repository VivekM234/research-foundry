import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CaretDown, CaretUp, SpinnerGap, CheckCircle, WarningCircle, ArrowRight, X } from '@phosphor-icons/react';
import { EASE, move } from '../lib/motion';
import { formatDuration } from '../lib/api';

function friendlySummary(status, running, failed) {
  if (running) return `Running ${status?.action || 'job'}… results will save automatically.`;
  if (failed) return `Action needed: ${status?.action || 'job'} failed (exit ${status.returncode}). Check Raw log.`;
  if (status?.action === 'hunt-niche' || status?.action === 'hunt-paper') {
    return 'Research project & methodology created and saved. Open your Project Plan for next steps.';
  }
  if (status?.action === 'run-all' || status?.action === 'run-phase') {
    return 'Experiment results saved to disk. Review statistical summary or compile your PDF.';
  }
  if (status?.action === 'draft-paper') {
    return 'Conference LaTeX paper compiled and saved in Paper Studio.';
  }
  return `${status?.action || 'Pipeline'} finished and saved.`;
}

export function CommandDrawer({ status, onStop, onOpenPlan }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const running = Boolean(status?.running);
  const rawLogs = status?.logs;
  const logText = Array.isArray(rawLogs) ? rawLogs.slice(-80).join('\n') : String(rawLogs || '');

  // Keep raw terminal closed by default when a new job starts/finishes so it never crowds the hero.
  useEffect(() => {
    setDismissed(false);
    setOpen(false);
  }, [status?.started_at]);

  if (!running && (dismissed || status?.returncode == null)) return null;

  const failed = !running && status?.returncode != null && status.returncode !== 0;
  const state = running ? 'Running' : failed ? 'Action needed: job failed' : 'Saved';
  const Icon = running ? SpinnerGap : failed ? WarningCircle : CheckCircle;
  const summaryLine = friendlySummary(status, running, failed);

  return (
    <>
      <div aria-hidden="true" className={`bg-[var(--rf-ink)] ${open ? 'h-[22rem]' : 'h-24'}`} />
      <motion.div
        initial={{ opacity: 0, transform: move('translateY(48px)') }}
        animate={{ opacity: 1, transform: move('translateY(0px)') }}
        transition={{ duration: 0.32, ease: EASE }}
        className="fade-group rf-dark fixed right-3 bottom-3 left-3 z-40 mx-auto max-w-[1100px] overflow-hidden rounded-[24px] bg-[var(--rf-navy-deep)] text-white shadow-[var(--shadow-navy)]"
      >
        <div className="flex flex-wrap items-center gap-2 p-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="ring-inside flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 text-left"
          >
            <Icon size={22} weight={running ? 'bold' : 'fill'} className={`shrink-0 ${running ? 'animate-spin' : ''}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">
                {state} · {status?.action || 'pipeline'}
                {status?.elapsed > 0 && <span className="num font-normal text-[var(--rf-sky-mid)]"> · {formatDuration(status.elapsed)}</span>}
              </span>
              <span className="block truncate text-xs text-[var(--rf-sky-mid)]">{summaryLine}</span>
            </span>
            <span className="hidden items-center gap-1 text-xs font-bold text-[var(--rf-sky-soft)] sm:inline-flex">
              {open ? 'Hide log' : 'Raw log'}
              {open ? <CaretDown size={14} weight="bold" /> : <CaretUp size={14} weight="bold" />}
            </span>
          </button>

          {!running && !failed && onOpenPlan && (
            <button
              type="button"
              onClick={() => {
                onOpenPlan();
                setDismissed(true);
              }}
              className="hyer-pill-light"
            >
              <span>Open Gap &amp; Plan</span>
              <ArrowRight size={14} weight="bold" />
            </button>
          )}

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
