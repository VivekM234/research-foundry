import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle,
  ClipboardText,
  DownloadSimple,
  FileText,
  FolderOpen,
  Lightning,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react';
import { fileUrl, formatDate, formatDuration, hasPendingCells, humanize, isDone } from '../lib/api';

const PLAN_ITEMS = [
  {
    id: 'stage1_review_gap',
    stage: 'Stage 1 · Gap Discovery & Critique',
    title: 'Confirm the selected research gap & novelty audit',
    detail: 'Check H₁/H₀ hypotheses, required baselines, and candidate alternatives.',
    tab: 'overview',
    cta: 'Open 2 · Gap',
  },
  {
    id: 'stage2_check_literature',
    stage: 'Stage 2 · Literature & Data',
    title: 'Verify supporting literature & DOIs',
    detail: 'Ensure key citations exist in literature/papers.json and venue coverage fits your target conference.',
    tab: 'literature',
    cta: 'Open 3 · Literature',
  },
  {
    id: 'stage2_acquire_datasets',
    stage: 'Stage 2 · Literature & Data',
    title: 'Download Big-Open / Niche datasets (or submit DUA requests)',
    detail: 'Pull instant-download benchmarks now and file credentialed access requests for cohort validation.',
    tab: 'datasets',
    cta: 'Open 4 · Datasets',
  },
  {
    id: 'stage3_proxy_verify',
    stage: 'Stage 3 · Multi-Day Experiments',
    title: 'Verify Phases 0–5 splits, leakage guards & statistical test harness',
    detail: 'Cached phases are automatically skipped so you never re-run completed steps needlessly.',
    tab: 'methodology',
    cta: 'Open 5 · Phases',
  },
  {
    id: 'stage3_real_experiments',
    stage: 'Stage 3 · Multi-Day Experiments',
    title: 'Execute full multi-day experiments on real acquired datasets',
    detail: 'Use AGENT_RUNBOOK.md (or copy the Agent Handoff Brief below into Claude) to replace proxy metrics with real runs.',
    tab: 'runbook',
    cta: 'Open Runbook',
  },
  {
    id: 'stage4_compile_paper',
    stage: 'Stage 4 · Statistical Verification & Publication',
    title: 'Compile final conference PDF with verified citations & zero [PENDING] cells',
    detail: 'Run stats_eval.py -> draft-paper --compile in Paper Studio once empirical metrics are saved.',
    tab: 'paper',
    cta: 'Open 6 · Paper',
  },
];

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildAgentBrief(detail, activeGap) {
  return `Continue Research Foundry project: ${detail.slug}
Project Folder: ${detail.project_dir}

Selected Gap (${activeGap.gap_id || 'GAP-01'} · ${activeGap.gap_class || ''}):
${activeGap.title || detail.spec?.title || ''}

Problem Statement:
${activeGap.problem_statement || ''}

Hypothesis (H1):
${activeGap.hypothesis || ''}

Null Hypothesis (H0):
${activeGap.null_hypothesis || ''}

Required Compute-Matched Baselines:
${(activeGap.baselines_to_beat || []).map((b) => `- ${b}`).join('\n')}

Anti-Replication Guard:
${activeGap.anti_replication_mitigation || 'Enforce disjoint cohort splits and >=10 paired seeds.'}

Instructions (follow .agents/rules/scientific-rigor.md & workflows/research_pipeline.md):
1. Read ${detail.project_dir}/PROJECT_PLAN.md and ${detail.project_dir}/methodology/AGENT_RUNBOOK.md.
2. Acquire real datasets listed in ${detail.project_dir}/datasets/datasets.json.
3. Run Phases 0-5 empirically (without leakage), writing metrics to results/metrics.json.
4. Run python ${detail.project_dir}/experiments/stats_eval.py to update results/statistical_summary.json.
5. Re-draft & compile PDF: python -m research_foundry draft-paper --project-dir ${detail.slug} --compile`;
}

export function PlanAndResultsTab({
  detail,
  busy,
  offline,
  onGoToTab,
  onRunRemaining,
  onSavePlan,
  onCopied,
}) {
  const [notes, setNotes] = useState(detail?.plan_state?.notes || '');
  const [checked, setChecked] = useState(detail?.plan_state?.completed_tasks || []);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNotes(detail?.plan_state?.notes || '');
    setChecked(detail?.plan_state?.completed_tasks || []);
  }, [detail?.slug, detail?.plan_state?.updated_at]);

  if (!detail) return null;

  const spec = detail.spec || {};
  const gaps = detail.gaps || [];
  const selectedId = detail.selected_gap_id || spec.gap?.gap_id || spec.gap_id;
  const activeGap = gaps.find((g) => g.gap_id === selectedId) || spec.gap || spec;
  const phases = detail.phases || [];
  const donePhases = phases.filter(isDone).length;
  const hasStats = Boolean(detail.results?.statistical_summary);
  const hasPdf = Boolean(detail.paper?.has_pdf);
  const pendingPaper = hasPendingCells(detail.paper);
  const runHistory = detail.run_history || [];
  const artifacts = detail.artifacts || [];
  const latestRun = runHistory[0] || null;
  const baselines = activeGap.baselines_to_beat || spec.baselines_to_beat || [];
  const audits = detail.gap_audits || [];
  const audit = audits.find((a) => a.gap_id === activeGap.gap_id) || spec.novelty_audit;

  const autoCompleted = new Set(checked);
  if (gaps.length > 0 && audit?.passed !== false) autoCompleted.add('stage1_review_gap');
  if (donePhases >= 6) autoCompleted.add('stage3_proxy_verify');
  if (hasPdf && hasStats && !pendingPaper) autoCompleted.add('stage4_compile_paper');

  const toggleTask = async (taskId) => {
    const next = checked.includes(taskId) ? checked.filter((id) => id !== taskId) : [...checked, taskId];
    setChecked(next);
    if (!offline) {
      setSaving(true);
      try {
        await onSavePlan(next, notes);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleSaveNotes = async () => {
    if (offline) return;
    setSaving(true);
    try {
      await onSavePlan(checked, notes);
    } finally {
      setSaving(false);
    }
  };

  const copyBrief = () => {
    navigator.clipboard?.writeText(buildAgentBrief(detail, activeGap)).then(() => {
      onCopied?.('Copied full Agent / Claude project handoff brief.');
    });
  };

  const scorePct = (v) => (typeof v === 'number' ? `${Math.round(v * 100)}%` : '—');

  return (
    <div className="flex flex-col gap-10">
      {/* 1. Plain-English Saved Outcome Card (replaces raw terminal JSON) */}
      <section className="rounded-[28px] bg-[var(--rf-ice)] p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="hyer-highlight rf-eyebrow">Saved Discovery &amp; Project Outcome</span>
            <h2 className="font-display mt-3 text-2xl leading-tight font-bold text-[var(--rf-ink)] md:text-3xl">
              {activeGap.title || spec.title || detail.slug}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--rf-ink-2)]">
              Everything generated from your hunt is permanently stored in{' '}
              <code className="rounded bg-[var(--rf-cobalt-soft)] px-1.5 py-0.5 text-xs text-[var(--rf-cobalt)]">
                projects/{detail.slug}
              </code>
              . You never need to re-run Gap Discovery unless you want a new topic.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!offline && (
              <a
                href={fileUrl(detail.slug, 'PROJECT_PLAN.md', { download: true })}
                className="hyer-pill-outline"
              >
                <DownloadSimple size={15} weight="bold" />
                <span>PROJECT_PLAN.md</span>
              </a>
            )}
            <button type="button" onClick={copyBrief} className="hyer-pill-dark">
              <ClipboardText size={16} weight="bold" />
              <span>Copy Claude / Agent Brief</span>
            </button>
          </div>
        </div>

        {/* Scores Row */}
        <dl className="m-0 mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white p-4">
            <dt className="text-xs font-bold text-[var(--rf-muted)]">Overall score</dt>
            <dd className="num m-0 mt-1 text-3xl font-bold text-[var(--rf-cobalt)]">{scorePct(activeGap.overall_score)}</dd>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <dt className="text-xs font-bold text-[var(--rf-muted)]">Novelty</dt>
            <dd className="num m-0 mt-1 text-3xl font-bold text-[var(--rf-ink)]">{scorePct(activeGap.novelty_score)}</dd>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <dt className="text-xs font-bold text-[var(--rf-muted)]">Feasibility</dt>
            <dd className="num m-0 mt-1 text-3xl font-bold text-[var(--rf-ink)]">{scorePct(activeGap.feasibility_score)}</dd>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <dt className="text-xs font-bold text-[var(--rf-muted)]">Rigor</dt>
            <dd className="num m-0 mt-1 text-3xl font-bold text-[var(--rf-ink)]">{scorePct(activeGap.rigor_score)}</dd>
          </div>
        </dl>

        {/* Key Takeaways preserved from terminal JSON */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--rf-ink)]">
              <ShieldCheck size={18} weight="fill" className="text-[var(--rf-cobalt)]" />
              <span>Anti-Replication &amp; Rigor Rule</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--rf-ink-2)]">
              {activeGap.anti_replication_mitigation ||
                'Enforces disjoint cohort splitting and calibration/OOD evaluation rather than mean macro scores.'}
            </p>
            <p className="num mt-3 text-xs font-bold text-[var(--rf-muted)]">
              Horizon: {activeGap.estimated_compute_days || spec.compute_horizon || '7-14 days'} · Target venue:{' '}
              {(detail.paper?.venue || spec.venue || 'neurips').toUpperCase()}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5">
            <div className="text-sm font-bold text-[var(--rf-ink)]">Baselines You Must Beat</div>
            <ul className="mt-2.5 flex flex-col gap-1.5 text-sm text-[var(--rf-ink-2)]">
              {baselines.map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--rf-cobalt)]" />
                  <span>{b}</span>
                </li>
              ))}
              {baselines.length === 0 && <li className="text-[var(--rf-muted)]">See methodology_spec.json</li>}
            </ul>
          </div>
        </div>
      </section>

      {/* 2. Step-by-Step Action Plan Checklist */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)] md:text-3xl">Your Next Steps</h3>
            <p className="mt-1 text-sm text-[var(--rf-muted)]">
              Follow stages 1–4 in order. Completed stages are saved to disk so you can pick up right where you left off.
            </p>
          </div>

          {!offline && (
            <button
              type="button"
              disabled={busy}
              onClick={onRunRemaining}
              className="hyer-pill-cobalt hyer-pill-lg"
            >
              <Lightning size={18} weight="fill" />
              <span>{donePhases >= 6 ? 'All 6 phases cached · Go verify' : 'Run remaining phases (skip completed)'}</span>
            </button>
          )}
        </div>

        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {PLAN_ITEMS.map((item, idx) => {
            const isChecked = autoCompleted.has(item.id);
            return (
              <li
                key={item.id}
                className={`hyer-corner-card flex flex-wrap items-center justify-between gap-4 p-5 ${
                  isChecked ? 'active' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    aria-label={`Mark ${item.title} as ${isChecked ? 'incomplete' : 'complete'}`}
                    onClick={() => toggleTask(item.id)}
                    className={`mt-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                      isChecked
                        ? 'border-[var(--rf-cobalt)] bg-[var(--rf-cobalt)] text-white'
                        : 'border-[var(--rf-rule)] bg-white text-transparent hover:border-[var(--rf-cobalt)]'
                    }`}
                  >
                    <CheckCircle size={18} weight="fill" />
                  </button>
                  <div className="min-w-0">
                    <div className="rf-eyebrow text-[var(--rf-cobalt)]">
                      Step {idx + 1} · {item.stage}
                    </div>
                    <div
                      className={`mt-1 text-base font-bold ${
                        isChecked ? 'text-[var(--rf-ink)] line-through opacity-75' : 'text-[var(--rf-ink)]'
                      }`}
                    >
                      {item.title}
                    </div>
                    <p className="mt-1 text-sm text-[var(--rf-ink-2)]">{item.detail}</p>
                  </div>
                </div>

                <button type="button" onClick={() => onGoToTab(item.tab)} className="hyer-pill-outline">
                  <span>{item.cta}</span>
                  <ArrowRight size={14} weight="bold" />
                </button>
              </li>
            );
          })}
        </ol>

        {/* Persistent Lab Notes */}
        <div className="rounded-[24px] bg-[var(--rf-ice)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-lg font-bold text-[var(--rf-ink)]">Project Notes &amp; Decisions</h4>
              <p className="text-xs text-[var(--rf-muted)]">
                Saved directly inside <code>results/project_plan_state.json</code> for this research run.
              </p>
            </div>
            {!offline && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveNotes}
                className="hyer-pill-dark"
              >
                <Sparkle size={14} weight="fill" />
                <span>{saving ? 'Saving...' : 'Save notes'}</span>
              </button>
            )}
          </div>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record dataset access requests submitted, cluster GPU notes, or collaborator links..."
            className="mt-3 w-full rounded-2xl border border-[var(--rf-rule)] bg-white p-4 text-sm text-[var(--rf-ink)]"
          />
        </div>
      </section>

      {/* 3. Persistent Run History & Stored Files Vault */}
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
    </div>
  );
}
