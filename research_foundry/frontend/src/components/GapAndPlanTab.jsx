import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  ClipboardText,
  DownloadSimple,
  ShieldCheck,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import { Bar, Reveal } from '../lib/motion';
import { fileUrl, hasPendingCells, humanize, isDone } from '../lib/api';

const PLAN_ITEMS = [
  {
    id: 'stage1_review_gap',
    stage: 'Step 1 · Gap & Plan',
    title: 'Confirm the selected research gap & novelty audit',
    detail: 'Check H₁/H₀ hypotheses, required baselines, and candidate alternatives below.',
    tab: null,
  },
  {
    id: 'stage2_check_literature',
    stage: 'Step 2 · Literature',
    title: 'Verify supporting literature & DOIs',
    detail: 'Confirm key citations in literature/papers.json and venue coverage.',
    tab: 'literature',
    cta: 'Literature',
  },
  {
    id: 'stage2_acquire_datasets',
    stage: 'Step 3 · Datasets',
    title: 'Download open benchmarks (or submit DUA requests)',
    detail: 'Pull Tier 1/2 datasets now and file credentialed requests for Tier 3 cohorts.',
    tab: 'datasets',
    cta: 'Datasets',
  },
  {
    id: 'stage3_proxy_verify',
    stage: 'Step 4 · Experiments',
    title: 'Run Phases 0–5 & verify leakage guards / stats harness',
    detail: 'Cached phases stay skipped. Replace proxy runs with real dataset runs via AGENT_RUNBOOK.md.',
    tab: 'methodology',
    cta: 'Experiments',
  },
  {
    id: 'stage4_compile_paper',
    stage: 'Step 5 · Paper',
    title: 'Compile conference PDF with zero [PENDING] cells',
    detail: 'Draft & compile your LaTeX manuscript once empirical metrics are saved.',
    tab: 'paper',
    cta: 'Paper',
  },
];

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

function ConfirmButton({ children, confirmLabel, onConfirm, disabled }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      aria-disabled={disabled}
      onClick={() => {
        if (disabled) return;
        if (armed) {
          clearTimeout(timer.current);
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          timer.current = setTimeout(() => setArmed(false), 4000);
        }
      }}
      className={armed ? 'hyer-pill-cobalt' : 'hyer-pill-outline'}
    >
      {disabled ? 'Wait: job running' : armed ? confirmLabel : children}
    </button>
  );
}

function TextCard({ title, children, className = 'bg-[var(--rf-ice)]', Icon }) {
  return (
    <Reveal className={`rounded-[24px] p-6 ${className}`}>
      <h3 className="font-display flex items-center gap-2 text-xl font-bold text-[var(--rf-ink)]">
        {Icon && <Icon size={22} weight="fill" className="shrink-0 text-[var(--rf-cobalt)]" />}
        {title}
      </h3>
      <p className="mt-2.5 text-[15px] leading-relaxed text-[var(--rf-ink-2)]">{children}</p>
    </Reveal>
  );
}

function RankedGap({ gap, rank, isActive, busy, onActivate }) {
  const score = Math.round((gap.overall_score || 0) * 100);
  return (
    <li className={`hyer-corner-card flex flex-col gap-3 p-6 ${isActive ? 'active' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <p className="num text-[13px] font-semibold text-[var(--rf-cobalt)]">
          #{rank} · {gap.gap_id}
          <span className="font-sans font-bold"> · {humanize(gap.gap_class)}</span>
        </p>
        <span className="num text-3xl leading-none font-semibold text-[var(--rf-ink)]">
          {score}
          <span className="text-base">%</span>
        </span>
      </div>
      <h4 className="font-display text-xl leading-snug font-bold text-[var(--rf-ink)]">{gap.title}</h4>
      <Bar value={gap.overall_score} fillClassName={isActive ? 'bg-[var(--rf-cobalt)]' : 'bg-[var(--rf-navy)]'} />
      <p className="text-sm leading-relaxed text-[var(--rf-ink-2)]">{gap.problem_statement}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] font-semibold text-[var(--rf-muted)]">
          Estimated time: {gap.estimated_compute_days || '5-9 days'}
        </span>
        {isActive ? (
          <span className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-bold text-[var(--rf-cobalt)]">
            <CheckCircle size={18} weight="fill" /> Active gap
          </span>
        ) : (
          <ConfirmButton confirmLabel="Confirm: replace plan" disabled={busy} onConfirm={onActivate}>
            Use this gap <ArrowUpRight size={14} weight="bold" />
          </ConfirmButton>
        )}
      </div>
    </li>
  );
}

export function GapAndPlanTab({
  detail,
  busy,
  offline,
  onGoToTab,
  onActivateGap,
  onOpenModal,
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

  if (!detail || !detail.spec) {
    return (
      <div className="hyer-corner-card flex flex-col items-center gap-4 p-10 text-center">
        <p className="font-display text-2xl font-bold text-[var(--rf-ink)]">No project open yet</p>
        <p className="max-w-md text-[15px] text-[var(--rf-muted)]">Pick a project from the list, or start a new hunt.</p>
        <button type="button" onClick={() => onOpenModal('niche')} className="hyer-pill-dark hyer-pill-lg">
          Hunt niche gaps
        </button>
      </div>
    );
  }

  const spec = detail.spec;
  const gaps = detail.gaps || [];
  const selectedId = detail.selected_gap_id || spec.gap?.gap_id || spec.gap_id;
  const activeGap = gaps.find((g) => g.gap_id === selectedId) || spec.gap || spec;
  const audit = (detail.gap_audits || []).find((a) => a.gap_id === activeGap.gap_id) || spec.novelty_audit;
  const assumptions = detail.seed_dissection?.extracted_assumptions || [];
  const baselines = activeGap.baselines_to_beat || spec.baselines_to_beat || [];
  const gapTitle = activeGap.title || spec.title;
  const score = Math.round((activeGap.overall_score || spec.overall_score || 0) * 100);

  const phases = detail.phases || [];
  const donePhases = phases.filter(isDone).length;
  const hasStats = Boolean(detail.results?.statistical_summary);
  const hasPdf = Boolean(detail.paper?.has_pdf);
  const pendingPaper = hasPendingCells(detail.paper);

  const autoCompleted = new Set(checked);
  if (gaps.length > 0 && audit?.passed !== false) autoCompleted.add('stage1_review_gap');
  if (donePhases >= 6) autoCompleted.add('stage3_proxy_verify');
  if (hasPdf && hasStats && !pendingPaper) autoCompleted.add('stage4_compile_paper');

  const toggleTask = async (taskId) => {
    const next = checked.includes(taskId) ? checked.filter((id) => id !== taskId) : [...checked, taskId];
    setChecked(next);
    setSaving(true);
    try {
      await onSavePlan(next, notes);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      await onSavePlan(checked, notes);
    } finally {
      setSaving(false);
    }
  };

  const copyBrief = () => {
    navigator.clipboard?.writeText(buildAgentBrief(detail, activeGap)).then(() => {
      onCopied?.('Copied Agent / Claude project handoff brief.');
    });
  };

  return (
    <div className="flex flex-col gap-12">
      {/* 1. Selected Gap & Core Hypotheses */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <p className="flex items-baseline gap-2">
              <span className="num text-6xl leading-none font-semibold text-[var(--rf-cobalt)]">{score}%</span>
              <span className="text-sm font-bold text-[var(--rf-ink)]">gap score</span>
            </p>
            <div className="flex flex-col items-start gap-2 text-sm font-bold text-[var(--rf-ink)]">
              <span className="hyer-highlight num">
                {selectedId || 'GAP-01'} · {humanize(activeGap.gap_class || spec.gap_class || 'ASSUMPTION_VIOLATION')}
              </span>
              {activeGap.estimated_compute_days && <span>Estimated time: {activeGap.estimated_compute_days}</span>}
              {audit && (
                <span className="inline-flex items-center gap-1.5">
                  {audit.passed ? (
                    <CheckCircle size={18} weight="fill" className="text-[var(--rf-cobalt)]" />
                  ) : (
                    <WarningCircle size={18} weight="fill" className="text-[var(--rf-cobalt)]" />
                  )}
                  {audit.passed ? 'Novelty audit passed' : 'Action needed: novelty audit flagged this gap'}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!offline && (
              <a href={fileUrl(detail.slug, 'PROJECT_PLAN.md', { download: true })} className="hyer-pill-outline">
                <DownloadSimple size={15} weight="bold" />
                <span>PROJECT_PLAN.md</span>
              </a>
            )}
            <button type="button" onClick={copyBrief} className="hyer-pill-dark">
              <ClipboardText size={16} weight="bold" />
              <span>Copy Agent Brief</span>
            </button>
          </div>
        </div>

        {gapTitle !== spec.title && <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">{gapTitle}</h3>}

        <blockquote className="hanging-quote max-w-3xl text-xl leading-relaxed font-semibold text-[var(--rf-ink)] md:text-2xl">
          {activeGap.problem_statement || spec.problem_statement}
        </blockquote>

        {audit && audit.findings?.length > 0 && (
          <div className="rounded-[24px] bg-[var(--rf-navy)] p-6 text-white shadow-[var(--shadow-navy)]">
            <p className="flex items-center gap-2 text-base font-bold">
              <WarningCircle size={20} weight="fill" />
              Action needed: review the audit findings
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--rf-sky-soft)]">
              {audit.findings.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>
        )}

        <Reveal className="rounded-[24px] bg-[var(--rf-navy)] p-7 text-white shadow-[var(--shadow-navy)] md:p-9">
          <h3 className="font-display text-2xl font-bold">Primary hypothesis (H₁)</h3>
          <p className="mt-3 text-lg leading-relaxed text-[var(--rf-sky-soft)] md:text-xl">
            {activeGap.hypothesis || spec.hypothesis || 'Not specified'}
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextCard title="Null hypothesis (H₀)">
            {activeGap.null_hypothesis || spec.null_hypothesis || 'Not specified'}
          </TextCard>
          <TextCard title="Why current methods fail">
            {activeGap.why_existing_methods_fail || spec.why_existing_methods_fail || 'Not specified'}
          </TextCard>
        </div>

        <TextCard title="Anti-replication guard" Icon={ShieldCheck} className="bg-[var(--rf-cobalt-soft)]">
          {activeGap.anti_replication_mitigation ||
            spec.anti_replication_mitigation ||
            '10-seed paired testing and grouped out-of-distribution splits are enforced.'}
        </TextCard>
      </section>

      {/* 2. Proposed Method & Baselines */}
      <Reveal as="section">
        <h3 className="font-display text-3xl font-bold text-[var(--rf-ink)]">Proposed method</h3>
        <p className="mt-3 max-w-3xl text-lg leading-relaxed text-[var(--rf-ink-2)]">
          {activeGap.proposed_method_concept || spec.proposed_method_concept || '—'}
        </p>
        {Array.isArray(baselines) && baselines.length > 0 && (
          <>
            <h4 className="rf-eyebrow mt-6 text-[var(--rf-muted)]">Baselines it has to beat</h4>
            <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-sm font-semibold text-[var(--rf-ink)] md:grid-cols-2">
              {baselines.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--rf-cobalt)]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Reveal>

      {assumptions.length > 0 && (
        <section className="rounded-[24px] bg-[var(--rf-ice)] p-6">
          <span className="hyer-highlight rf-eyebrow">Seed paper</span>
          <h3 className="font-display mt-3 text-2xl font-bold text-[var(--rf-ink)]">Assumptions the paper leaves open</h3>
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {assumptions.map((a, i) => (
              <li key={i} className="rounded-2xl bg-white p-4 text-sm leading-relaxed text-[var(--rf-ink-2)]">
                {typeof a === 'string' ? a : a.assumption || JSON.stringify(a)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. Research Checklist & Persistent Notes */}
      <section className="flex flex-col gap-5">
        <div>
          <h3 className="font-display text-3xl font-bold text-[var(--rf-ink)]">Research checklist</h3>
          <p className="mt-1 text-sm text-[var(--rf-muted)]">
            Track your progress from gap validation to compiled PDF. Saved automatically.
          </p>
        </div>

        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {PLAN_ITEMS.map((item) => {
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
                    <div className="rf-eyebrow text-[var(--rf-cobalt)]">{item.stage}</div>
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

                {item.tab && (
                  <button type="button" onClick={() => onGoToTab(item.tab)} className="hyer-pill-outline">
                    <span>{item.cta}</span>
                    <ArrowRight size={14} weight="bold" />
                  </button>
                )}
              </li>
            );
          })}
        </ol>

        <div className="rounded-[24px] bg-[var(--rf-ice)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-lg font-bold text-[var(--rf-ink)]">Project Notes &amp; Decisions</h4>
              <p className="text-xs text-[var(--rf-muted)]">
                Saved directly inside <code>results/project_plan_state.json</code> for this research run.
              </p>
            </div>
            <button type="button" disabled={saving} onClick={handleSaveNotes} className="hyer-pill-dark">
              <Sparkle size={14} weight="fill" />
              <span>{saving ? 'Saving...' : 'Save notes'}</span>
            </button>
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

      {/* 4. Candidate Gaps */}
      {gaps.length > 1 && (
        <section className="flex flex-col gap-4">
          <div>
            <h3 className="font-display text-3xl font-bold text-[var(--rf-ink)]">
              Candidate gaps <span className="num text-xl text-[var(--rf-muted)]">{gaps.length}</span>
            </h3>
            <p className="mt-1 text-sm text-[var(--rf-muted)]">
              Switching gaps rewrites the methodology only. Re-run the phases and draft the paper again afterwards.
            </p>
          </div>
          <ol className="flex flex-col gap-3">
            {gaps
              .map((g, index) => ({ g, index }))
              .sort((a, b) => (b.g.overall_score || 0) - (a.g.overall_score || 0))
              .map(({ g, index }, position) => (
                <RankedGap
                  key={g.gap_id}
                  gap={g}
                  rank={position + 1}
                  isActive={g.gap_id === selectedId}
                  busy={busy}
                  onActivate={() => onActivateGap(index)}
                />
              ))}
          </ol>
        </section>
      )}
    </div>
  );
}
