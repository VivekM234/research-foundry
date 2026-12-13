import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bar, EASE } from '../lib/motion';

/** Draws the SVG at its real pixel width so axis text never shrinks on narrow screens. */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

const AXIS_TEXT = { fill: 'var(--rf-sky-mid)', fontSize: 13, fontWeight: 500, fontFamily: 'var(--font-mono)' };

function Curve({ points, stroke, width, dashed }) {
  return (
    <motion.polyline
      fill="none"
      style={{ stroke }}
      strokeWidth={width}
      strokeDasharray={dashed ? '6 5' : undefined}
      points={points}
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, ease: EASE }}
    />
  );
}

function OodPlot({ curve, width }) {
  const H = 240;
  const padL = 46;
  const padR = 28;
  const padT = 16;
  const padB = 34;

  const xFor = (i) => padL + (i / Math.max(1, curve.length - 1)) * (width - padL - padR);
  const yFor = (v) => H - padB - Math.max(0, Math.min(1, v)) * (H - padT - padB);
  const base = curve.map((c, i) => `${xFor(i)},${yFor(c.sota_erm_mean)}`).join(' ');
  const prop = curve.map((c, i) => `${xFor(i)},${yFor(c.proposed_mean)}`).join(' ');

  return (
    <svg width={width} height={H} className="num block" role="img" aria-label="Accuracy under distribution shift: proposed method versus SOTA ERM baseline">
      {[0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line x1={padL} y1={yFor(tick)} x2={width - padR} y2={yFor(tick)} style={{ stroke: 'var(--rf-navy-elevated)' }} />
          <text x="0" y={yFor(tick) + 4} style={AXIS_TEXT}>
            {tick.toFixed(2)}
          </text>
        </g>
      ))}
      <line x1={padL} y1={H - padB} x2={width - padR} y2={H - padB} style={{ stroke: 'var(--rf-sky-top)' }} />
      <Curve points={base} stroke="var(--rf-sky-top)" width="2.5" dashed />
      <Curve points={prop} stroke="var(--rf-cobalt-bright)" width="4" />
      {curve.map((c, i) => (
        <g key={c.shift_alpha}>
          <circle cx={xFor(i)} cy={yFor(c.sota_erm_mean)} r="4" style={{ fill: 'var(--rf-sky-top)' }} />
          <circle
            cx={xFor(i)}
            cy={yFor(c.proposed_mean)}
            r="5"
            strokeWidth="2"
            style={{ fill: 'var(--rf-cobalt-bright)', stroke: 'var(--rf-white)' }}
          />
          <text x={xFor(i)} y={H - 10} textAnchor="middle" style={AXIS_TEXT}>
            {c.shift_alpha}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function OodStressChart({ curve }) {
  const [ref, width] = useWidth();

  const hasData = Boolean(curve?.length);

  // The measured wrapper stays mounted in both states, so the chart appears as soon as data arrives.
  return (
    <div ref={ref} className="w-full min-w-0">
      {!hasData && (
        <p className="text-sm leading-relaxed text-[var(--rf-sky-mid)]">
          Run Phase 3, or all phases, to plot how accuracy falls as the test data shifts.
        </p>
      )}
      {hasData && width > 0 && <OodPlot curve={curve} width={width} />}
      {hasData && (
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-2 font-bold text-white">
          <span className="inline-block h-1 w-6 bg-[var(--rf-cobalt-bright)]" /> Proposed method
        </span>
        <span className="inline-flex items-center gap-2 text-[var(--rf-sky-mid)]">
          <span className="inline-block w-6 border-t-2 border-dashed border-[var(--rf-sky-top)]" /> SOTA ERM baseline
        </span>
      </div>
      )}
    </div>
  );
}

export function VenueHistogram({ landscape }) {
  const venues = landscape?.top_venues ? landscape.top_venues.slice(0, 6) : [];
  if (!venues.length) {
    return (
      <p className="text-sm text-[var(--rf-muted)]">
        Seed-paper projects follow references and citations directly, so there is no venue breakdown.
      </p>
    );
  }
  const maxC = Math.max(1, ...venues.map((v) => v[1]));

  return (
    <ul className="flex flex-col gap-3">
      {venues.map(([name, count], i) => (
        <li key={`${name}-${i}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm font-semibold text-[var(--rf-ink)]">
            <span className="min-w-0">{name || 'Unknown venue'}</span>
            <span className="num font-semibold">{count}</span>
          </div>
          <Bar value={count / maxC} className="mt-1" fillClassName={i === 0 ? 'bg-[var(--rf-cobalt)]' : 'bg-[var(--rf-navy)]'} />
        </li>
      ))}
    </ul>
  );
}
