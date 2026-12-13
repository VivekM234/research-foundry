import React from 'react';
import { DownloadSimple, CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { Markdown } from './Markdown';
import { fileUrl, formatDuration } from '../lib/api';

function jobState(status) {
  if (status?.running) return 'Running now';
  if (status?.returncode === 0) return 'Completed';
  if (status?.returncode != null) return `Action needed: failed (exit ${status.returncode})`;
  return 'Idle';
}

function EnvRow({ label, ok, value }) {
  const Icon = ok ? CheckCircle : WarningCircle;
  return (
    <div className="rounded-2xl bg-[var(--rf-ice)] p-4">
      <dt className="text-[13px] font-bold text-[var(--rf-muted)]">{label}</dt>
      <dd className="m-0 mt-1 flex items-center gap-2 text-base font-bold text-[var(--rf-ink)]">
        <Icon size={20} weight="fill" className="shrink-0 text-[var(--rf-cobalt)]" />
        {value}
      </dd>
    </div>
  );
}

export function RunbookConsoleTab({ detail, health, offline, status, onCheckEnv, onStop }) {
  const rawLogs = status?.logs;
  const logText = Array.isArray(rawLogs) ? rawLogs.join('\n') : String(rawLogs || '');
  const running = Boolean(status?.running);
  const backends = Object.entries(health?.backends || {});

  return (
    <div className="flex flex-col gap-10">
      <section className="rf-dark rounded-[28px] bg-[var(--rf-navy-deep)] p-5 text-white shadow-[var(--shadow-navy)] md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">Live console</h2>
            <p className="mt-1 text-sm font-bold text-[var(--rf-sky-soft)]">
              {jobState(status)}
              {status?.elapsed > 0 && <span className="num"> · {formatDuration(status.elapsed)}</span>}
            </p>
          </div>
          {running && (
            <button type="button" onClick={onStop} className="hyer-pill-light">
              Stop job
            </button>
          )}
        </div>
        <pre
          tabIndex={0}
          aria-label="Job log"
          className="mt-4 h-[36svh] min-h-[220px] overflow-y-auto rounded-2xl bg-[var(--rf-navy-black)] p-4 text-[13px] leading-relaxed break-all whitespace-pre-wrap text-[var(--rf-sky-soft)]"
        >
          {logText || '$ Ready. Start a hunt or run a phase to stream logs here.'}
        </pre>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Your setup</h3>
          <button type="button" onClick={onCheckEnv} className="hyer-pill-outline">
            Check again
          </button>
        </div>
        <dl className="m-0 grid grid-cols-1 gap-4 md:grid-cols-2">
          <EnvRow
            label="Backend & Database"
            ok={!offline || Boolean(health?.cloud)}
            value={
              health?.cloud
                ? health?.db_connected
                  ? 'Vercel Cloud + Neon Postgres'
                  : 'Vercel Cloud + Browser Vault'
                : offline
                ? 'Browser storage only'
                : 'Running on your computer'
            }
          />
          <EnvRow
            label="Tectonic LaTeX PDF"
            ok={Boolean(health?.tectonic)}
            value={
              health?.tectonic
                ? 'Ready'
                : health?.cloud
                ? 'Local only (TeX/Bib download ready in Cloud)'
                : offline || !health
                ? 'Not checked'
                : 'Action needed: not found'
            }
          />
        </dl>
        {backends.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-[13px] font-bold">
            {backends.map(([k, v]) => (
              <li key={k} className={`rounded-full px-3 py-1 ${v ? 'bg-[var(--rf-cobalt-soft)] text-[var(--rf-cobalt)]' : 'bg-[var(--rf-ice)] text-[var(--rf-muted)]'}`}>
                {k}: {v ? 'available' : 'off'}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">AGENT_RUNBOOK.md</h3>
            <p className="text-sm text-[var(--rf-muted)]">Step-by-step checklist and pass conditions for coding agents.</p>
          </div>
          {detail?.slug &&
            (offline ? (
              <span className="text-sm font-bold text-[var(--rf-muted)]">Downloads need the local server</span>
            ) : (
              <a href={fileUrl(detail.slug, 'methodology/AGENT_RUNBOOK.md', { download: true })} className="hyer-pill-outline">
                <DownloadSimple size={16} weight="bold" />
                <span>Download</span>
              </a>
            ))}
        </div>
        <div tabIndex={0} aria-label="Agent runbook" className="max-h-[70svh] overflow-y-auto rounded-[24px] bg-[var(--rf-ice)] p-6 md:px-8">
          <Markdown text={detail?.agent_runbook_md} empty="No runbook generated yet." />
        </div>
      </section>
    </div>
  );
}
