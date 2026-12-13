import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, WarningCircle, ArrowsClockwise } from '@phosphor-icons/react';

function Fact({ label, children }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <p style={{ marginTop: 6, color: 'var(--ink-2)' }}>{children || <span className="muted">Not specified</span>}</p>
    </div>
  );
}

/** Two-step button: first click arms it, second click within 3s confirms. Avoids accidental regeneration without a modal. */
function ConfirmButton({ children, confirmLabel, onConfirm, disabled }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className={`btn sm ${armed ? 'primary' : ''}`}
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
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

export function OverviewTab({ detail, busy, onActivateGap }) {
  const spec = detail.spec || {};
  const gaps = detail.gaps || [];
  const selectedId = detail.selected_gap_id || spec.gap?.gap_id;
  const active = gaps.find((g) => g.gap_id === selectedId) || spec.gap || {};
  const audits = detail.gap_audits || [];
  const audit = audits.find((a) => a.gap_id === active.gap_id);
  const seed = detail.seed_dissection;
  const assumptions = seed?.extracted_assumptions || [];

  return (
    <div className="stack enter">
      <section className="card stack" style={{ '--i': 0 }}>
        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <div className="eyebrow">Selected gap · {active.gap_id}</div>
            <h2 className="card-title" style={{ fontSize: 17, marginTop: 4 }}>{active.title || spec.title}</h2>
          </div>
          <div className="row wrap">
            {active.estimated_compute_days && <span className="chip num">Compute: {active.estimated_compute_days}</span>}
            {audit && (
              <span className={`chip ${audit.passed ? 'ok' : 'warn'}`}>
                {audit.passed ? <CheckCircle size={13} weight="fill" /> : <WarningCircle size={13} weight="fill" />}
                Novelty audit {audit.passed ? 'passed' : 'flagged'}
              </span>
            )}
          </div>
        </div>
        <p style={{ color: 'var(--ink-2)', maxWidth: '72ch' }}>{active.problem_statement}</p>
        <div className="grid-2" style={{ rowGap: 20, paddingTop: 4 }}>
          <Fact label="Hypothesis (H₁)">{active.hypothesis}</Fact>
          <Fact label="Null hypothesis (H₀)">{active.null_hypothesis}</Fact>
          <Fact label="Why existing methods fail">{active.why_existing_methods_fail}</Fact>
          <Fact label="Proposed method">{active.proposed_method_concept}</Fact>
        </div>
        {audit && audit.findings?.length > 0 && (
          <div className="banner warn">
            <WarningCircle size={18} weight="fill" />
            <div>
              <b>Audit findings</b>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {audit.findings.map((f, i) => (
                  <li key={i}>{typeof f === 'string' ? f : f.message || JSON.stringify(f)}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {active.baselines_to_beat?.length > 0 && (
          <div>
            <div className="eyebrow">Compute-matched baselines to beat</div>
            <div className="row wrap" style={{ marginTop: 8 }}>
              {active.baselines_to_beat.map((b) => (
                <span key={b} className="chip">{b}</span>
              ))}
            </div>
          </div>
        )}
      </section>

      {assumptions.length > 0 && (
        <section className="card stack" style={{ '--i': 1 }}>
          <h2 className="card-title">Assumptions extracted from the seed paper</h2>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-2)' }}>
            {assumptions.slice(0, 8).map((a, i) => (
              <li key={i} style={{ margin: '4px 0' }}>{typeof a === 'string' ? a : a.assumption || a.text || JSON.stringify(a)}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="stack" style={{ '--i': 2 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 className="card-title">Candidate gaps <span className="muted num">({gaps.length})</span></h2>
          <span className="muted small">Switching regenerates the methodology and paper scaffold. Existing result files stay on disk.</span>
        </div>
        <div className="grid-2">
          {gaps.map((g) => {
            const isActive = g.gap_id === selectedId;
            const pct = Math.round((g.overall_score || 0) * 100);
            return (
              <article key={g.gap_id} className="card stack" style={{ gap: 12, boxShadow: isActive ? '0 0 0 1.5px var(--accent)' : undefined }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="eyebrow">{g.gap_id} · {String(g.gap_class || '').replace(/_/g, ' ')}</span>
                  <span className="num" style={{ fontWeight: 700 }}>{pct}</span>
                </div>
                <h3 style={{ fontSize: 14.5 }}>{g.title}</h3>
                <span style={{ height: 4, borderRadius: 2, background: 'var(--surface-2)' }}>
                  <i style={{ display: 'block', height: '100%', width: `${pct}%`, borderRadius: 2, background: isActive ? 'var(--accent)' : 'var(--ink-3)', opacity: isActive ? 1 : 0.5 }} />
                </span>
                <p className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{g.problem_statement}</p>
                <div className="row" style={{ justifyContent: 'space-between', marginTop: 'auto' }}>
                  <span className="small muted num">{g.estimated_compute_days}</span>
                  {isActive ? (
                    <span className="chip ok"><CheckCircle size={13} weight="fill" /> Active</span>
                  ) : (
                    <ConfirmButton disabled={busy} confirmLabel="Confirm: regenerate" onConfirm={() => onActivateGap(g.gap_id)}>
                      <ArrowsClockwise size={14} /> Use this gap
                    </ConfirmButton>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
