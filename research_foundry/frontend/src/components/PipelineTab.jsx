import React, { useState } from 'react';
import { CheckCircle, DownloadSimple, Flask, Play, SpinnerGap, WarningCircle } from '@phosphor-icons/react';
import { OodStressChart } from './Charts';
import { Markdown } from './Markdown';
import { fileUrl, formatDate, isDone } from '../lib/api';

const PROXY_NOTE =
  'These numbers come from a generated benchmark, not your datasets. They test the pipeline (splits, leakage guards, statistics) and cannot confirm the hypothesis.';

function PhaseRow({ ph, live, busy, onRun }) {
  const done = isDone(ph);
  return (
    <li className={`phase ${done ? 'done' : ''} ${live ? 'live' : ''}`} style={{ listStyle: 'none' }}>
      <span className="phase-n num">{done ? <CheckCircle size={16} weight="fill" /> : live ? <SpinnerGap size={16} className="spin" /> : ph.phase}</span>
      <div style={{ minWidth: 0 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <b style={{ fontSize: 13.5 }}>{ph.name}</b>
          <span className={`chip ${done ? 'ok' : live ? 'accent' : ''}`}>{live ? 'running' : ph.status}</span>
        </div>
        <p className="small muted" style={{ marginTop: 2 }}>{ph.gate}</p>
        <p className="small muted num" style={{ marginTop: 2 }}>
          {ph.duration && <>Planned: {ph.duration}</>}
          {ph.updated_at && <> · Last run {formatDate(ph.updated_at)}</>}
        </p>
      </div>
      <button type="button" className="btn sm" aria-disabled={busy} onClick={() => onRun(ph.phase)} aria-label={`${done ? 'Re-run' : 'Run'} phase ${ph.phase}`}>
        <Play size={12} weight="fill" /> {done ? 'Re-run' : 'Run'}
      </button>
    </li>
  );
}

function Stats({ stats, nSeeds, underpowered }) {
  const rows = stats.comparisons || [];
  const alpha = stats.alpha ?? 0.05;
  return (
    <div className="table-wrap">
      <table className="tbl tr-hover">
        <thead>
          <tr>
            <th>Method</th>
            <th className="r">Mean</th>
            <th className="r">95% CI</th>
            <th className="r">Δ vs proposed</th>
            <th className="r">Cliff’s δ</th>
            <th className="r">p (Holm)</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isProposed = r.method === stats.proposed_method;
            const sig = r.significant_holm ?? (!isProposed && r.holm_adjusted_p < alpha);
            const diff = r.mean_diff_vs_proposed;
            return (
              <tr key={r.method}>
                <td style={{ fontWeight: isProposed ? 700 : 500 }}>
                  {r.method}
                  {isProposed && <span className="chip accent" style={{ marginLeft: 8 }}>proposed</span>}
                </td>
                <td className="r num">{r.mean.toFixed(4)}</td>
                <td className="r num muted">[{r.ci_low.toFixed(3)}, {r.ci_high.toFixed(3)}]</td>
                <td className="r num">{isProposed ? '—' : typeof diff === 'number' ? `${diff >= 0 ? '+' : ''}${diff.toFixed(4)}` : '—'}</td>
                <td className="r num">{isProposed ? '—' : r.cliffs_delta_vs_proposed.toFixed(2)}</td>
                <td className="r num">{isProposed ? '—' : r.holm_adjusted_p.toFixed(4)}</td>
                <td>{isProposed ? '' : sig ? <span className="chip ok">significant</span> : <span className="chip">not significant</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="small muted" style={{ marginTop: 8 }}>
        {nSeeds} paired seeds · two-sided Wilcoxon · Holm-corrected · α = {alpha}
      </p>
    </div>
  );
}

export function PipelineTab({ detail, busy, livePhaseIdx, onRunPhase, onRunAll }) {
  const [doc, setDoc] = useState('methodology');
  const phases = detail.phases || [];
  const results = detail.results || {};
  const stats = results.statistical_summary;
  const curve = results.phase3_stress_ood?.stress_curve || [];
  const ablations = results.phase4_ablations?.ablations || {};
  const metrics = results.metrics;

  const nSeeds = stats?.n_seeds ?? (metrics ? Object.values(metrics.seed_scores || {})[0]?.length : 0) ?? 0;
  const underpowered = stats?.underpowered ?? (nSeeds > 0 && 2 / 2 ** nSeeds >= 0.05);
  const isProxy = (stats?.mode || metrics?.mode) === 'benchmark_proxy_smoke';
  const caveats = stats?.caveats?.length ? stats.caveats : metrics?.caveats;

  return (
    <div className="stack enter">
      <section className="card flush" style={{ '--i': 0 }}>
        <div className="inner" style={{ padding: 0, background: 'var(--surface)' }}>
          <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px' }}>
            <div>
              <h2 className="card-title">Phases 0–5</h2>
              <p className="small muted">Each phase writes a checkpoint under results/checkpoints, so runs can resume.</p>
            </div>
            <button type="button" className="btn" aria-disabled={busy} onClick={onRunAll}>
              <Play size={13} weight="fill" /> Run all + paper
            </button>
          </div>
          <ol style={{ margin: 0, padding: 0 }}>
            {phases.map((ph) => (
              <PhaseRow key={ph.phase} ph={ph} live={livePhaseIdx === ph.phase} busy={busy} onRun={onRunPhase} />
            ))}
          </ol>
        </div>
      </section>

      {stats && (
        <section className="card stack" style={{ '--i': 1 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 className="card-title">Results · {stats.primary_metric}</h2>
            {isProxy && <span className="chip warn"><Flask size={13} weight="fill" /> synthetic proxy</span>}
          </div>
          {isProxy && (
            <div className="banner info">
              <Flask size={18} weight="fill" />
              <div>
                <b>{PROXY_NOTE}</b>
                {caveats?.length > 1 && <p className="small muted" style={{ marginTop: 4 }}>{caveats[1]}</p>}
              </div>
            </div>
          )}
          {underpowered && (
            <div className="banner warn">
              <WarningCircle size={18} weight="fill" />
              <div>
                <b>Too few seeds to reach significance.</b> With {nSeeds} paired seeds the smallest possible Wilcoxon p-value is{' '}
                <span className="num">{(2 / 2 ** nSeeds).toFixed(4)}</span>, which is above 0.05, so nothing can be called significant whatever the effect.
                Re-run all phases to use 10 seeds.
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn sm" aria-disabled={busy} onClick={onRunAll}>Re-run all with 10 seeds</button>
                </div>
              </div>
            </div>
          )}
          <Stats stats={stats} nSeeds={nSeeds} underpowered={underpowered} />
        </section>
      )}

      {(curve.length > 0 || Object.keys(ablations).length > 0) && (
        <div className="grid-2 enter" style={{ '--i': 2, alignItems: 'start' }}>
          {curve.length > 0 && (
            <section className="card stack">
              <h2 className="card-title">Robustness to distribution shift</h2>
              <OodStressChart curve={curve} />
            </section>
          )}
          {Object.keys(ablations).length > 0 && (
            <section className="card stack">
              <h2 className="card-title">Ablations</h2>
              <table className="tbl">
                <thead><tr><th>Variant</th><th className="r">Mean</th><th className="r">Range</th></tr></thead>
                <tbody>
                  {Object.entries(ablations).map(([name, vals]) => {
                    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
                    return (
                      <tr key={name}>
                        <td>{name}</td>
                        <td className="r num">{mean.toFixed(3)}</td>
                        <td className="r num muted">{Math.min(...vals).toFixed(2)}–{Math.max(...vals).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="small muted">The negative control should sit near 0.50. If it doesn’t, the split leaks.</p>
            </section>
          )}
        </div>
      )}

      {!stats && (
        <div className="banner info" style={{ '--i': 1 }}>
          <Flask size={18} weight="fill" />
          <div>No results yet. Run Phase 5, or “Run all + paper”, to compute the statistical summary.</div>
        </div>
      )}

      <section className="card stack" style={{ '--i': 3 }}>
        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <div className="seg" role="radiogroup" aria-label="Document" style={{ gridTemplateColumns: 'repeat(2, auto)' }}>
            <button type="button" role="radio" aria-checked={doc === 'methodology'} style={{ padding: '0 16px' }} onClick={() => setDoc('methodology')}>Methodology</button>
            <button type="button" role="radio" aria-checked={doc === 'runbook'} style={{ padding: '0 16px' }} onClick={() => setDoc('runbook')}>Agent runbook</button>
          </div>
          <a className="btn sm" href={fileUrl(detail.slug, doc === 'methodology' ? 'methodology/METHODOLOGY.md' : 'methodology/AGENT_RUNBOOK.md', { download: true })}>
            <DownloadSimple size={14} /> Download
          </a>
        </div>
        <div className="scroll" style={{ maxHeight: 560 }}>
          <Markdown text={doc === 'methodology' ? detail.methodology_md : detail.agent_runbook_md} />
        </div>
      </section>
    </div>
  );
}
