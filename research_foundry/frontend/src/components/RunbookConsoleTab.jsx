import React from 'react';
import { DownloadSimple, TerminalWindow, CheckCircle, WarningCircle, Cpu } from '@phosphor-icons/react';
import { MarkdownView } from './MarkdownView';
import { fileUrl, formatDuration } from '../lib/api';

export function RunbookConsoleTab({ detail, health, offline, status, onCheckEnv, onStop }) {
  const rawLogs = status?.logs;
  const logText = Array.isArray(rawLogs) ? rawLogs.join('\n') : String(rawLogs || '');
  const running = Boolean(status?.running);
  const backends = health?.backends || {};

  return (
    <div className="fade-group flex flex-col gap-10">
      {/* Environment & Toolchain Status */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="hyer-corner-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[var(--rf-cobalt)]">
              <Cpu size={20} weight="bold" />
              <span className="text-xs font-bold uppercase tracking-wider">Runtime Environment</span>
            </div>
            <button type="button" onClick={onCheckEnv} className="hyer-pill-outline px-4 py-1.5 text-xs">
              Check Env
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-white p-3.5">
              <span className="font-semibold text-[var(--rf-ink)]">Backend Mode</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--rf-cobalt)]">
                {offline ? <WarningCircle size={14} weight="fill" /> : <CheckCircle size={14} weight="fill" />}
                {offline ? 'Static Showcase' : 'Live Localhost'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white p-3.5">
              <span className="font-semibold text-[var(--rf-ink)]">Tectonic LaTeX</span>
              <span className="num truncate max-w-[180px] text-[var(--rf-ink-2)]" title={health?.tectonic || ''}>
                {health?.tectonic ? 'Ready' : 'Not Checked'}
              </span>
            </div>

            <div className="rounded-xl bg-white p-3.5">
              <div className="font-semibold text-[var(--rf-ink)]">Detected Backends</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Object.keys(backends).length === 0 ? (
                  <span className="text-[var(--rf-muted)]">Click Check Env to inspect local backends</span>
                ) : (
                  Object.entries(backends).map(([k, v]) => (
                    <span
                      key={k}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        v ? 'bg-[var(--rf-cobalt-soft)] text-[var(--rf-cobalt)]' : 'bg-[var(--rf-ice)] text-[var(--rf-muted)]'
                      }`}
                    >
                      {k}: {v ? 'Available' : 'Off'}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Full Live Command Console */}
        <div className="rounded-3xl bg-[var(--rf-navy-deep)] p-6 text-white shadow-[var(--shadow-navy)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-2.5">
              <TerminalWindow size={18} className="text-[var(--rf-sky-mid)]" />
              <span className="font-display text-lg font-bold">Live Command Console</span>
              <span className="rounded-full bg-[var(--rf-navy-elevated)] px-3 py-0.5 text-xs font-semibold text-[var(--rf-sky-soft)]">
                {running ? 'RUNNING NOW' : status?.returncode === 0 ? 'COMPLETED' : status?.returncode != null ? `FAILED (${status.returncode})` : 'IDLE'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {status?.elapsed > 0 && (
                <span className="num text-xs text-[var(--rf-sky-mid)]">{formatDuration(status.elapsed)}</span>
              )}
              {running && (
                <button
                  type="button"
                  onClick={onStop}
                  className="rounded-full bg-[var(--rf-cobalt)] px-4 py-1.5 text-xs font-bold text-white"
                >
                  Stop Job
                </button>
              )}
            </div>
          </div>

          <pre className="h-[260px] overflow-auto rounded-2xl bg-[#070b16] p-4 font-mono-tech text-xs leading-relaxed text-[var(--rf-sky-soft)]">
            {logText || '$ Ready — launch a niche hunt, seed paper dissection, or phase run to stream logs here.'}
          </pre>
        </div>
      </section>

      {/* AGENT_RUNBOOK.md */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">AGENT_RUNBOOK.md</h3>
            <p className="text-xs text-[var(--rf-muted)]">
              Step-by-step execution checklist and verification gates for autonomous coding agents.
            </p>
          </div>

          {detail?.slug && (
            <a
              href={fileUrl(detail.slug, 'methodology/AGENT_RUNBOOK.md', { download: true })}
              className="hyer-pill-outline inline-flex items-center gap-2 px-5 py-2.5 text-xs"
            >
              <DownloadSimple size={14} weight="bold" />
              <span>Download AGENT_RUNBOOK.md</span>
            </a>
          )}
        </div>

        <MarkdownView text={detail?.agent_runbook_md} />
      </section>
    </div>
  );
}
