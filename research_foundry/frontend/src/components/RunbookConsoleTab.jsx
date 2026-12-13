import React from 'react';
import {
  CheckCircle,
  DownloadSimple,
  FileText,
  FolderOpen,
  WarningCircle,
} from '@phosphor-icons/react';
import { Markdown } from './Markdown';
import { fileUrl, formatDate, formatDuration } from '../lib/api';

function jobState(status) {
  if (status?.running) return 'Running now';
  if (status?.returncode === 0) return 'Completed';
  if (status?.returncode != null) return `Action needed: failed (exit ${status.returncode})`;
  return 'Idle';
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
  const runHistory = detail?.run_history || [];
  const artifacts = detail?.artifacts || [];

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
          className="mt-4 h-[34svh] min-h-[200px] overflow-y-auto rounded-2xl bg-[var(--rf-navy-black)] p-4 text-[13px] leading-relaxed break-all whitespace-pre-wrap text-[var(--rf-sky-soft)]"
        >
          {logText || '$ Ready. Start a hunt or run a phase to stream logs here.'}
        </pre>
      </section>

      {detail && (
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-6">
            <div>
              <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Saved Run History</h3>
              <p className="text-sm text-[var(--rf-muted)]">
                Past CLI/UI runs stored cleanly so nothing gets lost when the terminal closes.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {runHistory.length === 0 ? (
                <div className="rounded-2xl bg-[var(--rf-ice)] p-5 text-sm text-[var(--rf-muted)]">
                  No runs recorded yet for this project.
                </div>
              ) : (
                runHistory.slice(0, 8).map((r) => (
                  <div key={r.id} className="rounded-2xl bg-[var(--rf-ice)] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[var(--rf-cobalt-soft)] px-3 py-0.5 text-xs font-bold text-[var(--rf-cobalt)]">
                        {r.action} · {r.ok ? 'Saved' : 'Action needed: failed'}
                      </span>
                      <span className="num text-xs text-[var(--rf-muted)]">
                        {formatDate(r.timestamp)}
                        {r.elapsed ? ` · ${formatDuration(r.elapsed)}` : ''}
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-bold text-[var(--rf-ink)]">{r.headline}</div>
                    {r.summary?.skipped_cached?.length > 0 && (
                      <p className="num mt-1 text-xs text-[var(--rf-cobalt)]">
                        Cached phases skipped: {r.summary.skipped_cached.join(', ')}
                      </p>
                    )}
                    {r.log_file && !offline && (
                      <div className="mt-2">
                        <a
                          href={fileUrl(detail.slug, r.log_file, { download: true })}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--rf-cobalt)] hover:underline"
                        >
                          <FileText size={14} /> Download saved raw log
                        </a>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">Stored Files Vault</h3>
                <p className="num text-sm text-[var(--rf-muted)]">{artifacts.length} files saved on disk</p>
              </div>
              <FolderOpen size={24} className="text-[var(--rf-cobalt)]" />
            </div>

            <div className="max-h-[420px] overflow-y-auto rounded-2xl bg-[var(--rf-ice)] p-3">
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {artifacts.map((a) => (
                  <li key={a.path} className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono-tech text-xs font-semibold text-[var(--rf-ink)]">{a.path}</div>
                      {a.description && <div className="truncate text-xs text-[var(--rf-muted)]">{a.description}</div>}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="num text-xs text-[var(--rf-muted)]">{formatBytes(a.size_bytes)}</span>
                      {!offline && (
                        <a
                          href={fileUrl(detail.slug, a.path, { download: true })}
                          aria-label={`Download ${a.path}`}
                          className="hyer-pill-outline px-3 py-1 text-xs"
                        >
                          <DownloadSimple size={14} weight="bold" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
                {artifacts.length === 0 && (
                  <li className="p-4 text-xs text-[var(--rf-muted)]">No artifacts indexed yet.</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      )}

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
              <li
                key={k}
                className={`rounded-full px-3 py-1 ${
                  v ? 'bg-[var(--rf-cobalt-soft)] text-[var(--rf-cobalt)]' : 'bg-[var(--rf-ice)] text-[var(--rf-muted)]'
                }`}
              >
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
