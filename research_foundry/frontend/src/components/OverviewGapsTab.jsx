import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import { Bar, Reveal } from '../lib/motion';
import { humanize } from '../lib/api';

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

export function OverviewGapsTab({ detail, busy, onActivateGap, onOpenModal }) {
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
  const audit = (detail.gap_audits || []).find((a) => a.gap_id === activeGap.gap_id);
  const assumptions = detail.seed_dissection?.extracted_assumptions || [];
  const baselines = activeGap.baselines_to_beat || spec.baselines_to_beat;
  const gapTitle = activeGap.title || spec.title;
  const score = Math.round((activeGap.overall_score || spec.overall_score || 0) * 100);

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-6">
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

      <Reveal as="section">
        <h3 className="font-display text-3xl font-bold text-[var(--rf-ink)]">Proposed method</h3>
        <p className="mt-3 max-w-3xl text-lg leading-relaxed text-[var(--rf-ink-2)]">
          {activeGap.proposed_method_concept || spec.proposed_method_concept || '—'}
        </p>
        {Array.isArray(baselines) && (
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
    </div>
  );
}
