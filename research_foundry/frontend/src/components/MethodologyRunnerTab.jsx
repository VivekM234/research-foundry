import React from 'react';
import { Play, DownloadSimple, Lightning, SpinnerGap, CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { OodStressChart } from './Charts';
import { MarkdownView } from './MarkdownView';
import { formatDate, isDone } from '../lib/api';

const PROXY_NOTE =
  'These numbers come from a generated benchmark, not your datasets. They verify pipeline splits, leakage guards, and statistical tests rather than confirming the hypothesis.';

export function MethodologyRunnerTab({ detail, busy, livePhaseIdx, onRunPhase, onRunAll }) {
  if (!detail) return null;

  const phases = detail.phases || [];
  const stats = detail.results?.statistical_summary;
  const stressCurve = detail.results?.phase3_stress_ood?.stress_curve || [];
  const rows = stats?.comparisons || [];
  const alpha = stats?.alpha ?? 0.05;

  return (
    <div className="fade-group flex flex-col gap-12">
      {/* Full-bleed Midnight Navy Execution Section */}
      <section className="rounded-[28px] bg-[var(--rf-navy)] p-7 text-white shadow-[var(--shadow-navy)] md:p-10">
        <div className="flex flex-wrap items-end justify-between gap-6 pb-8">
          <div>
            <span className="hyer-highlight-dark num text-xs font-bold uppercase tracking-wider">
              6-Phase Experimental Pipeline
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight text-white md:text-4xl">
              Methodology Execution &amp; Verification
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--rf-sky-mid)]">
              Run individual gated phases or execute the complete 0–5 pipeline with Holm–Bonferroni paired testing and
              Tectonic PDF compilation.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onRunAll}
            className="hyer-pill-white-outline inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-xs disabled:opacity-50"
          >
            <Lightning size={15} weight="bold" />
            <span>Execute Phases 0–5 + Compile</span>
          </button>
        </div>

        {/* 6 Phase Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {phases.map((ph) => {
            const done = isDone(ph);
            const live = livePhaseIdx === ph.phase;
            return (
              <div
                key={ph.phase}
                className="flex flex-col justify-between rounded-2xl bg-[var(--rf-navy-elevated)] p-5 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="num text-xs font-bold text-[var(--rf-sky-mid)]">PHASE {ph.phase}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        live
                          ? 'bg-[var(--rf-cobalt)] text-white'
                          : done
                          ? 'bg-white/15 text-white'
                          : 'bg-[var(--rf-navy-deep)] text-[var(--rf-sky-mid)]'
                      }`}
                    >
                      {live && <SpinnerGap size={13} className="animate-spin" />}
                      {done && !live && <CheckCircle size={13} weight="fill" />}
                      <span>{live ? 'Running Now' : done ? 'Completed' : ph.status || 'Pending'}</span>
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-white">{ph.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--rf-sky-mid)]">{ph.gate}</p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 pt-2">
                  <span className="num text-xs text-[var(--rf-sky-mid)]">
                    {ph.duration}
                    {ph.updated_at ? ` · ${formatDate(ph.updated_at)}` : ''}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRunPhase(ph.phase)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[var(--rf-ink)] transition hover:bg-[var(--rf-sky-soft)] disabled:opacity-50"
                  >
                    <Play size={12} weight="fill" />
                    <span>{done ? 'Re-run' : 'Run'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* OOD Stress Curve + Holm-Bonferroni Stats */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl bg-[var(--rf-navy-deep)] p-6 lg:col-span-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h3 className="font-display text-xl font-bold text-white">OOD Shift Curve</h3>
              <span className="num text-xs text-[var(--rf-sky-mid)]">&alpha; &isin; [0, 1]</span>
            </div>
            <OodStressChart curve={stressCurve} dark />
          </div>

          <div className="rounded-2xl bg-[var(--rf-navy-deep)] p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-white">Holm–Bonferroni Paired Tests</h3>
              <span className="num text-xs font-semibold text-[var(--rf-sky-mid)]">
                {stats?.mode || 'Awaiting Phase 5'}
              </span>
            </div>

            {stats?.mode === 'proxy_benchmark' && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[var(--rf-navy-elevated)] p-3.5 text-xs leading-relaxed text-[var(--rf-sky-soft)]">
                <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-[var(--rf-sky-mid)]" />
                <span>{PROXY_NOTE}</span>
              </div>
            )}

            {rows.length === 0 ? (
              <p className="py-6 text-xs text-[var(--rf-sky-mid)]">
                Execute Phase 5 (or Run All) to generate paired 5-seed Holm–Bonferroni comparisons against baselines.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[var(--rf-sky-mid)]">
                      <th className="py-2 pr-3 font-semibold">Method</th>
                      <th className="num py-2 px-2 text-right font-semibold">Mean</th>
                      <th className="num py-2 px-2 text-right font-semibold">95% CI</th>
                      <th className="num py-2 px-2 text-right font-semibold">&Delta; vs prop.</th>
                      <th className="num py-2 px-2 text-right font-semibold">p (Holm)</th>
                      <th className="py-2 pl-2 font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const isProposed = r.method === stats.proposed_method;
                      const pVal = r.holm_adjusted_p ?? r.p_holm;
                      const sig = r.significant_holm ?? (!isProposed && typeof pVal === 'number' && pVal < alpha);
                      const diff = r.mean_diff_vs_proposed ?? r.mean_diff;
                      return (
                        <tr key={r.method || r.baseline} className="text-white">
                          <td className="py-2.5 pr-3 font-medium">{r.method || r.baseline}</td>
                          <td className="num py-2.5 px-2 text-right">
                            {typeof r.mean === 'number' ? r.mean.toFixed(4) : '—'}
                          </td>
                          <td className="num py-2.5 px-2 text-right text-[var(--rf-sky-mid)]">
                            {typeof r.ci_low === 'number' ? `[${r.ci_low.toFixed(3)}, ${r.ci_high.toFixed(3)}]` : '—'}
                          </td>
                          <td className="num py-2.5 px-2 text-right">
                            {isProposed
                              ? '—'
                              : typeof diff === 'number'
                              ? `${diff >= 0 ? '+' : ''}${diff.toFixed(4)}`
                              : '—'}
                          </td>
                          <td className="num py-2.5 px-2 text-right">
                            {isProposed ? '—' : typeof pVal === 'number' ? pVal.toFixed(4) : '—'}
                          </td>
                          <td className="py-2.5 pl-2">
                            {isProposed ? (
                              <span className="rounded-full bg-[var(--rf-cobalt)] px-2.5 py-0.5 text-xs font-semibold">
                                Proposed
                              </span>
                            ) : sig ? (
                              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
                                Significant
                              </span>
                            ) : (
                              <span className="text-[var(--rf-sky-mid)]">Not Sig.</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* METHODOLOGY.md Full Specification */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">METHODOLOGY.md</h3>
            <p className="text-xs text-[var(--rf-muted)]">
              Full multi-page protocol generated for agentic or manual execution.
            </p>
          </div>

          <a
            href={`/api/file?slug=${encodeURIComponent(detail.slug)}&path=methodology/METHODOLOGY.md&download=1`}
            className="hyer-pill-outline inline-flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>Download METHODOLOGY.md</span>
          </a>
        </div>

        <MarkdownView text={detail.methodology_md} />
      </section>
    </div>
  );
}
