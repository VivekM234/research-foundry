import React from 'react';

export function GapPortfolioChart({ gaps, selectedGapId }) {
  if (!gaps || !gaps.length) {
    return <div className="py-4 text-xs text-[var(--rf-muted)]">No candidate gaps synthesized yet.</div>;
  }
  const rowH = 42;
  const h = gaps.length * rowH + 16;

  return (
    <svg width="100%" viewBox={`0 0 420 ${h}`} role="img" aria-label="Candidate Gap Scores">
      {gaps.map((g, i) => {
        const y = i * rowH + 10;
        const pct = Math.round((g.overall_score || 0) * 100);
        const w = Math.max(8, Math.round((g.overall_score || 0) * 240));
        const isActive = g.gap_id === selectedGapId;
        return (
          <g key={g.gap_id || i}>
            <text
              x="0"
              y={y + 14}
              fill={isActive ? '#224cb5' : '#0c1322'}
              fontSize="12"
              fontWeight={isActive ? '700' : '600'}
              fontFamily="IBM Plex Mono, monospace"
            >
              {g.gap_id}
            </text>
            <rect x="96" y={y} width="240" height="20" rx="10" fill="#edf2f9" />
            <rect
              x="96"
              y={y}
              width={w}
              height="20"
              rx="10"
              fill={isActive ? '#224cb5' : '#0c1322'}
              fillOpacity={isActive ? 1 : 0.82}
            />
            <text
              x={96 + 240 + 12}
              y={y + 14}
              fill="#0c1322"
              fontSize="12"
              fontWeight="700"
              fontFamily="IBM Plex Mono, monospace"
            >
              {pct}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function OodStressChart({ curve, dark = true }) {
  if (!curve || !curve.length) {
    return (
      <div
        className={`rounded-2xl p-6 text-xs leading-relaxed ${
          dark ? 'bg-[var(--rf-navy-elevated)] text-[var(--rf-sky-soft)]' : 'bg-[var(--rf-ice)] text-[var(--rf-muted)]'
        }`}
      >
        Run <strong className={dark ? 'text-white' : 'text-[var(--rf-ink)]'}>Phase 3</strong> or{' '}
        <strong className={dark ? 'text-white' : 'text-[var(--rf-ink)]'}>Execute Phases 0–5 + Compile</strong> to plot the
        out-of-distribution shift degradation curve across &alpha; &isin; [0.0, 1.0].
      </div>
    );
  }

  const W = 460;
  const H = 205;
  const padL = 46;
  const padR = 18;
  const padT = 20;
  const padB = 34;

  const xFor = (i) => padL + (i / Math.max(1, curve.length - 1)) * (W - padL - padR);
  const yFor = (v) => H - padB - Math.max(0, Math.min(1, v)) * (H - padT - padB);

  const ptsBase = curve.map((c, i) => `${xFor(i)},${yFor(c.sota_erm_mean)}`).join(' ');
  const ptsProp = curve.map((c, i) => `${xFor(i)},${yFor(c.proposed_mean)}`).join(' ');

  const gridStroke = dark ? 'rgba(219,228,245,0.12)' : 'rgba(12,19,34,0.08)';
  const axisStroke = dark ? 'rgba(219,228,245,0.28)' : 'rgba(12,19,34,0.2)';
  const labelFill = dark ? '#b1c1e0' : '#656f86';
  const baseStroke = dark ? '#8ca3ce' : '#656f86';
  const propStroke = dark ? '#5b8cff' : '#224cb5';

  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="OOD Stress Curve">
        {[0.25, 0.5, 0.75, 1.0].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yFor(tick)}
              x2={W - padR}
              y2={yFor(tick)}
              stroke={gridStroke}
              strokeDasharray="3 3"
            />
            <text x="6" y={yFor(tick) + 4} fill={labelFill} fontSize="11" fontFamily="IBM Plex Mono, monospace">
              {tick.toFixed(2)}
            </text>
          </g>
        ))}
        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke={axisStroke} strokeWidth="1.2" />
        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke={axisStroke} strokeWidth="1.2" />
        <polyline fill="none" stroke={baseStroke} strokeWidth="2.2" strokeDasharray="5 4" points={ptsBase} />
        <polyline fill="none" stroke={propStroke} strokeWidth="3" points={ptsProp} />
        {curve.map((c, i) => (
          <g key={c.shift_alpha}>
            <circle cx={xFor(i)} cy={yFor(c.sota_erm_mean)} r="3.5" fill={baseStroke} />
            <circle cx={xFor(i)} cy={yFor(c.proposed_mean)} r="4.5" fill={propStroke} stroke="#ffffff" strokeWidth="1.5" />
            <text
              x={xFor(i)}
              y={H - 12}
              textAnchor="middle"
              fill={labelFill}
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
            >
              &alpha;={c.shift_alpha}
            </text>
          </g>
        ))}
      </svg>
      <div className={`mt-3 flex flex-wrap items-center gap-6 text-xs ${dark ? 'text-[var(--rf-sky-mid)]' : 'text-[var(--rf-muted)]'}`}>
        <span className={`inline-flex items-center gap-2 font-semibold ${dark ? 'text-white' : 'text-[var(--rf-ink)]'}`}>
          <span className="inline-block h-0.5 w-5 bg-[#5b8cff]" /> Proposed Invariant
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#8ca3ce]" /> SOTA ERM Baseline
        </span>
      </div>
    </div>
  );
}

export function VenueHistogram({ landscape }) {
  const venues = landscape && landscape.top_venues ? landscape.top_venues.slice(0, 6) : [];
  if (!venues.length) {
    return (
      <div className="py-3 text-xs text-[var(--rf-muted)]">
        Seed-paper mode tracks backward references &amp; forward citations directly rather than a niche venue histogram.
      </div>
    );
  }
  const maxC = Math.max(1, ...venues.map((v) => v[1]));
  const rowH = 34;
  const h = venues.length * rowH + 14;

  return (
    <svg width="100%" viewBox={`0 0 460 ${h}`} role="img" aria-label="Venue distribution">
      {venues.map((v, i) => {
        const y = i * rowH + 8;
        const w = Math.max(12, Math.round((v[1] / maxC) * 180));
        const label = String(v[0] || 'Unknown').slice(0, 28);
        return (
          <g key={label + i}>
            <text x="0" y={y + 13} fill="#0c1322" fontSize="12" fontWeight="500">
              {label}
            </text>
            <rect x="230" y={y} width="180" height="18" rx="9" fill="#edf2f9" />
            <rect x="230" y={y} width={w} height="18" rx="9" fill={i === 0 ? '#224cb5' : '#0c1322'} />
            <text x="418" y={y + 13} fill="#0c1322" fontSize="12" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {v[1]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
