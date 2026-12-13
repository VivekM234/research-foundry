import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import { GapPortfolioChart } from './Charts';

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
          timer.current = setTimeout(() => setArmed(false), 3000);
        }
      }}
      className={armed ? 'hyer-pill-dark px-4 py-2 text-xs' : 'hyer-pill-outline px-4 py-2 text-xs'}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

export function OverviewGapsTab({ detail, busy, onActivateGap }) {
  if (!detail || !detail.spec) {
    return (
      <div className="hyer-corner-card p-10 text-center">
        <p className="font-display text-xl font-bold text-[var(--rf-ink)]">Select or launch a research project</p>
        <p className="mt-2 text-sm text-[var(--rf-muted)]">
          Use Mode A (Hunt Niche) or Mode B (Dissect Seed Paper) to populate this dossier.
        </p>
      </div>
    );
  }

  const spec = detail.spec;
  const gaps = detail.gaps || [];
  const selectedId = detail.selected_gap_id || spec.gap?.gap_id || spec.gap_id;
  const activeGap = gaps.find((g) => g.gap_id === selectedId) || spec.gap || spec;
  const audits = detail.gap_audits || [];
  const audit = audits.find((a) => a.gap_id === activeGap.gap_id);
  const seed = detail.seed_dissection;
  const assumptions = seed?.extracted_assumptions || [];

  return (
    <div className="fade-group flex flex-col gap-12">
      {/* Selected Gap Hero Summary */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <span className="hyer-highlight num text-xs font-bold uppercase tracking-wider">
              {selectedId || 'GAP-01'} · {activeGap.gap_class || spec.gap_class || 'ASSUMPTION_VIOLATION'}
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold leading-[1.1] text-[var(--rf-ink)] md:text-4xl">
              {activeGap.title || spec.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeGap.estimated_compute_days && (
              <span className="num rounded-full bg-[var(--rf-ice)] px-4 py-2 text-xs font-semibold text-[var(--rf-ink)]">
                Horizon: {activeGap.estimated_compute_days}
              </span>
            )}
            <span className="num rounded-full bg-[var(--rf-ink)] px-4 py-2 text-xs font-bold text-white">
              Score {Math.round((activeGap.overall_score || spec.overall_score || 0.88) * 100)}%
            </span>
            {audit && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                  audit.passed
                    ? 'bg-[var(--rf-cobalt-soft)] text-[var(--rf-cobalt)]'
                    : 'bg-[var(--rf-navy)] text-white'
                }`}
              >
                {audit.passed ? <CheckCircle size={14} weight="fill" /> : <WarningCircle size={14} weight="fill" />}
                {audit.passed ? 'Novelty Audit Passed' : 'Action Needed · Audit Flagged'}
              </span>
            )}
          </div>
        </div>

        {/* Hanging quote mark outside text */}
        <blockquote className="hanging-quote ml-4 max-w-3xl text-base font-medium leading-relaxed text-[var(--rf-ink-2)]">
          {activeGap.problem_statement || spec.problem_statement}
        </blockquote>

        {/* 2x2 Soft-Surface USP Grid (fewer alignment lines) */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-[var(--rf-ice)] p-6">
            <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Primary Hypothesis (H₁)</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--rf-ink-2)]">
              {activeGap.hypothesis || spec.hypothesis || 'Not specified'}
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--rf-ice)] p-6">
            <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Null Hypothesis (H₀)</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--rf-ink-2)]">
              {activeGap.null_hypothesis || spec.null_hypothesis || 'Not specified'}
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--rf-ice)] p-6">
            <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Why Existing Methods Fail</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--rf-ink-2)]">
              {activeGap.why_existing_methods_fail || spec.why_existing_methods_fail || 'Not specified'}
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--rf-ice)] p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck size={20} weight="fill" className="text-[var(--rf-cobalt)]" />
              <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Anti-Replication Guard</h3>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--rf-ink-2)]">
              {activeGap.anti_replication_mitigation ||
                spec.anti_replication_mitigation ||
                '5-seed paired testing & grouped OOD splits enforced.'}
            </p>
          </div>
        </div>

        {audit && audit.findings?.length > 0 && (
          <div className="rounded-2xl bg-[var(--rf-navy)] p-5 text-white shadow-[var(--shadow-navy)]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--rf-sky-mid)]">
              <WarningCircle size={16} weight="fill" />
              <span>Action Needed · Audit Findings</span>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--rf-sky-soft)]">
              {audit.findings.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Gap Portfolio Chart + Proposed Method */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="hyer-corner-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between">
            <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Candidate Gap Portfolio</h3>
            <span className="num text-xs font-semibold text-[var(--rf-muted)]">{gaps.length} synthesized</span>
          </div>
          <GapPortfolioChart gaps={gaps} selectedGapId={selectedId} />
        </div>

        <div className="hyer-corner-card p-6 lg:col-span-5">
          <h3 className="font-display text-xl font-bold text-[var(--rf-ink)]">Proposed Method Concept</h3>
          <p className="mt-3 text-sm leading-relaxed text-[var(--rf-ink-2)]">
            {activeGap.proposed_method_concept || spec.proposed_method_concept || '—'}
          </p>

          {Array.isArray(activeGap.baselines_to_beat || spec.baselines_to_beat) && (
            <div className="mt-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--rf-muted)]">
                Compute-Matched Baselines
              </div>
              <ul className="mt-3 flex flex-col gap-2 text-xs font-medium text-[var(--rf-ink)]">
                {(activeGap.baselines_to_beat || spec.baselines_to_beat || []).map((b, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rf-cobalt)]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Seed Dissection Assumptions (when Mode B was used) */}
      {assumptions.length > 0 && (
        <section className="rounded-3xl bg-[var(--rf-ice)] p-7">
          <span className="hyer-highlight text-xs font-bold uppercase tracking-wider">Seed Dissection</span>
          <h3 className="mt-3 font-display text-2xl font-bold text-[var(--rf-ink)]">
            Extracted Assumptions Left Open
          </h3>
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {assumptions.map((a, i) => (
              <li key={i} className="rounded-2xl bg-white p-4 text-xs leading-relaxed text-[var(--rf-ink-2)]">
                {typeof a === 'string' ? a : a.assumption || JSON.stringify(a)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Ranked Candidate Gap Cards */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">All Candidate Research Gaps</h3>
          <span className="text-xs text-[var(--rf-muted)]">
            Click Activate twice to regenerate methodology &amp; manuscript for another gap
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {gaps.map((g, idx) => {
            const isActive = g.gap_id === selectedId;
            return (
              <div key={g.gap_id} className={`hyer-corner-card flex flex-col justify-between p-6 ${isActive ? 'active' : ''}`}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="num text-xs font-bold text-[var(--rf-cobalt)]">
                      {g.gap_id} · {g.gap_class}
                    </span>
                    <span className="num text-sm font-bold text-[var(--rf-ink)]">
                      {Math.round((g.overall_score || 0) * 100)}%
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-lg font-bold leading-snug text-[var(--rf-ink)]">{g.title}</h4>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--rf-ink-2)]">{g.problem_statement}</p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                  <span className="num text-xs text-[var(--rf-muted)]">
                    Horizon: {g.estimated_compute_days || '5-9 days'}
                  </span>
                  {isActive ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--rf-cobalt)]">
                      <CheckCircle size={16} weight="fill" /> Active Gap
                    </span>
                  ) : (
                    <ConfirmButton
                      confirmLabel="Click again to confirm"
                      disabled={busy}
                      onConfirm={() => onActivateGap(idx)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        Activate <ArrowUpRight size={13} weight="bold" />
                      </span>
                    </ConfirmButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
