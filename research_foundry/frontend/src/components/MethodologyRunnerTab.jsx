import React from 'react';
import { Play, DownloadSimple, Lightning, SpinnerGap, CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { OodStressChart } from './Charts';
import { Markdown } from './Markdown';
import { Reveal } from '../lib/motion';
import { fileUrl, formatDate, isDone, isFailed, nextPhase, phaseLabel } from '../lib/api';

const PROXY_NOTE =
  'These numbers come from a generated benchmark, not your datasets. They check the data splits, leakage guards, and statistical tests. They do not confirm the hypothesis.';

function PhaseRow({ phase: ph, live, upNext, busy, onRun }) {
  const done = isDone(ph);
  const failed = isFailed(ph);
  const label = live ? 'Running now' : upNext && !failed ? 'Up next' : phaseLabel(ph);

  return (
    <li
      className={`flex flex-wrap items-start gap-x-5 gap-y-3 rounded-[24px] p-5 ${
        upNext || live ? 'bg-[var(--rf-navy-elevated)]' : 'bg-[var(--rf-navy-deep)]'
      }`}
    >
      <span
        className={`num flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl font-semibold ${
          done ? 'bg-white text-[var(--rf-navy)]' : upNext || live ? 'bg-[var(--rf-cobalt)] text-white' : 'bg-[var(--rf-navy-elevated)] text-[var(--rf-sky-soft)]'
        }`}
      >
        {ph.phase}
      </span>

      <div className="min-w-0 flex-1 basis-56">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--rf-sky-soft)]">
          {live && <SpinnerGap size={16} className="animate-spin" />}
          {done && !live && <CheckCircle size={16} weight="fill" />}
          {failed && !live && <WarningCircle size={16} weight="fill" />}
          <span>{label}</span>
        </p>
        <h3 className="font-display mt-1 text-xl leading-snug font-bold text-white">{ph.name}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--rf-sky-mid)]">Pass condition: {ph.gate}</p>
        <p className="num mt-1.5 text-[13px] text-[var(--rf-sky-mid)]">
          {ph.duration}
          {ph.updated_at ? ` · ${formatDate(ph.updated_at)}` : ''}
        </p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => onRun(ph.phase)}
        className={upNext ? 'hyer-pill-light' : 'hyer-pill-white-outline'}
        aria-label={`${done ? 'Re-run' : 'Run'} phase ${ph.phase}: ${ph.name}`}
      >
        <Play size={14} weight="fill" />
        <span>{done ? 'Re-run' : 'Run'}</span>
      </button>
    </li>
  );
}

function StatsTable({ stats }) {
  const rows = stats?.comparisons || [];
  const alpha = stats?.alpha ?? 0.05;
  const diffOf = (r) => r.mean_diff_vs_proposed ?? r.mean_diff;
  const hasDiff = rows.some((r) => typeof diffOf(r) === 'number');

  if (!rows.length) {
    return (
      <p className="text-sm text-[var(--rf-sky-mid)]">
        Run Phase 5, or all phases, to compare the proposed method against its baselines over paired seeds.
      </p>
    );
  }

  return (
    <div className="@container">
      <table className="rf-table text-white">
        <thead>
          <tr className="text-[13px] text-[var(--rf-sky-mid)]">
            <th className="py-2 pr-3 font-bold">Method</th>
            <th className="px-2 py-2 text-right font-bold">Mean</th>
            <th className="px-2 py-2 text-right font-bold">95% CI</th>
            {hasDiff && <th className="px-2 py-2 text-right font-bold">&Delta; vs proposed</th>}
            <th className="px-2 py-2 text-right font-bold">p (Holm)</th>
            <th className="py-2 pl-3 font-bold">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const name = r.method || r.baseline;
            const isProposed = name === stats.proposed_method;
            const pVal = r.holm_adjusted_p ?? r.p_holm;
            const sig = r.significant_holm ?? (!isProposed && typeof pVal === 'number' && pVal < alpha);
            const diff = diffOf(r);
            return (
              <tr key={name} className={isProposed ? 'bg-[var(--rf-navy-elevated)] font-bold' : ''}>
                <td className="rf-cell-lead rounded-l-xl py-3 pr-3 pl-2 font-bold">{name}</td>
                <td data-label="Mean" className={`num px-2 py-3 text-right ${isProposed ? 'text-lg' : ''}`}>
                  {typeof r.mean === 'number' ? r.mean.toFixed(4) : '—'}
                </td>
                <td data-label="95% CI" className="num px-2 py-3 text-right text-[var(--rf-sky-mid)]">
                  {typeof r.ci_low === 'number' ? `[${r.ci_low.toFixed(3)}, ${r.ci_high.toFixed(3)}]` : '—'}
                </td>
                {hasDiff && (
                  <td data-label="Δ vs proposed" className="num px-2 py-3 text-right">
                    {!isProposed && typeof diff === 'number' ? `${diff >= 0 ? '+' : ''}${diff.toFixed(4)}` : '—'}
                  </td>
                )}
                <td data-label="p (Holm)" className="num px-2 py-3 text-right">
                  {!isProposed && typeof pVal === 'number' ? pVal.toFixed(4) : '—'}
                </td>
                <td data-label="Result" className="rounded-r-xl py-3 pr-2 pl-3">
                  {isProposed ? 'Proposed' : sig ? 'Significant' : 'Not significant'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function MethodologyRunnerTab({ detail, busy, offline, livePhaseIdx, onRunPhase, onRunAll, onForceRunAll }) {
  if (!detail) return null;

  const phases = detail.phases || [];
  const stats = detail.results?.statistical_summary;
  const stressCurve = detail.results?.phase3_stress_ood?.stress_curve || [];
  const upNext = nextPhase(phases)?.phase;
  const doneCount = phases.filter(isDone).length;
  const isProxy = [stats?.mode, detail.results?.phase3_stress_ood?.mode].some((mode) => /proxy/i.test(mode || ''));

  return (
    <div className="flex flex-col gap-12">
      <section className="rf-dark rounded-[28px] bg-[var(--rf-navy)] p-5 text-white shadow-[var(--shadow-navy)] md:p-8">
        <span className="hyer-highlight-dark rf-eyebrow">6-phase pipeline</span>
        <h2 className="font-display mt-4 text-3xl leading-tight font-bold md:text-4xl">Run the experiment</h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[var(--rf-sky-mid)]">
          Completed phases stay cached on disk so you never repeat finished work. Run only the remaining steps or force a fresh pass.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy} onClick={onRunAll} className="hyer-pill-light hyer-pill-lg">
            <Lightning size={18} weight="fill" />
            <span>{doneCount > 0 && doneCount < 6 ? `Run remaining (${6 - doneCount} left)` : 'Run remaining (skip cached)'}</span>
          </button>
          {doneCount > 0 && (
            <button type="button" disabled={busy} onClick={onForceRunAll} className="hyer-pill-white-outline hyer-pill-lg">
              <span>Force re-run all 6</span>
            </button>
          )}
        </div>
        {(busy || offline) && (
          <p className="mt-3 text-sm font-bold text-[var(--rf-sky-soft)]">
            {offline ? 'Preview only: run this project on your computer.' : 'Wait: a job is already running.'}
          </p>
        )}

        <ol className="mt-8 flex flex-col gap-3">
          {phases.map((ph) => (
            <PhaseRow
              key={ph.phase}
              phase={ph}
              live={livePhaseIdx === ph.phase}
              upNext={upNext === ph.phase}
              busy={busy}
              onRun={onRunPhase}
            />
          ))}
        </ol>
      </section>

      <Reveal as="section" className="rf-dark rounded-[28px] bg-[var(--rf-navy)] p-5 text-white shadow-[var(--shadow-navy)] md:p-8">
        <h2 className="font-display text-3xl font-bold">Results</h2>
        {isProxy && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[var(--rf-cobalt)] p-5">
            <WarningCircle size={24} weight="fill" className="mt-0.5 shrink-0" />
            <div>
              <p className="text-base font-bold">Action needed before citing: proxy data only</p>
              <p className="mt-1 text-sm leading-relaxed">{PROXY_NOTE}</p>
            </div>
          </div>
        )}

        <h3 className="font-display mt-8 text-xl font-bold">Paired tests (Holm–Bonferroni)</h3>
        <div className="mt-3">
          <StatsTable stats={stats} />
        </div>

        <h3 className="font-display mt-8 text-xl font-bold">
          Accuracy as the data shifts <span className="num text-sm text-[var(--rf-sky-mid)]">&alpha; 0 → 1</span>
        </h3>
        <div className="mt-3">
          <OodStressChart curve={stressCurve} />
        </div>
      </Reveal>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-[var(--rf-ink)]">METHODOLOGY.md</h3>
            <p className="text-sm text-[var(--rf-muted)]">The full protocol, for you or a coding agent.</p>
          </div>
          {offline ? (
            <span className="text-sm font-bold text-[var(--rf-muted)]">Downloads need the local server</span>
          ) : (
            <a href={fileUrl(detail.slug, 'methodology/METHODOLOGY.md', { download: true })} className="hyer-pill-outline">
              <DownloadSimple size={16} weight="bold" />
              <span>Download</span>
            </a>
          )}
        </div>
        <div tabIndex={0} aria-label="Methodology document" className="max-h-[70svh] overflow-y-auto rounded-[24px] bg-[var(--rf-ice)] p-6 md:px-8">
          <Markdown text={detail.methodology_md} empty="No methodology generated yet." />
        </div>
      </section>
    </div>
  );
}
