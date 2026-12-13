import React, { useState } from 'react';
import { ArrowSquareOut, WarningCircle } from '@phosphor-icons/react';
import { Bars } from './Charts';

const TIERS = [
  { id: 'big_open', label: 'Big open', hint: 'Instant download benchmarks' },
  { id: 'niche_open', label: 'Niche open', hint: 'Specialist archives and APIs' },
  { id: 'request_access', label: 'Request access', hint: 'Credentialed or DUA-gated, with an open proxy' },
];

function SourceChip({ name, info }) {
  const obj = typeof info === 'object' && info !== null ? info : { count: info, ok: true };
  const ok = obj.ok !== false;
  return (
    <span className={`chip ${ok ? '' : 'bad'}`} title={ok ? undefined : String(obj.error || 'Source failed')}>
      {!ok && <WarningCircle size={12} weight="fill" />}
      {name} <span className="num">{obj.count ?? 0}</span>
    </span>
  );
}

export function EvidenceTab({ detail }) {
  const [tier, setTier] = useState('big_open');
  const lit = detail.literature || {};
  const papers = lit.papers || [];
  const ds = detail.datasets || {};
  const venues = (lit.landscape?.top_venues || []).slice(0, 6);
  const failed = Object.entries(lit.sources || {}).filter(([, v]) => v && typeof v === 'object' && v.ok === false);
  const items = ds[tier] || [];

  return (
    <div className="stack enter">
      <section className="card stack" style={{ '--i': 0 }}>
        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <h2 className="card-title">Literature <span className="muted num">· {lit.total_unique ?? papers.length} unique papers</span></h2>
          {lit.query && <span className="chip mono" title="Search query" style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis' }}>{lit.query}</span>}
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {Object.entries(lit.sources || {}).map(([k, v]) => <SourceChip key={k} name={k} info={v} />)}
        </div>
        {failed.length > 0 && (
          <div className="banner warn">
            <WarningCircle size={18} weight="fill" />
            <div>
              <b>{failed.length} of {Object.keys(lit.sources).length} sources failed</b> ({failed.map(([k]) => k).join(', ')}). Rate limits are usually temporary, so re-run the hunt to fill the gaps.
              Set <code>SEMANTIC_SCHOLAR_API_KEY</code> or <code>OPENALEX_EMAIL</code> in <code>.env</code> for higher limits.
            </div>
          </div>
        )}
        {venues.length > 0 && (
          <div style={{ paddingTop: 4 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Where this work is published</div>
            <Bars rows={venues} />
          </div>
        )}
      </section>

      <section className="card flush" style={{ '--i': 1 }}>
        <div className="inner" style={{ padding: 0, background: 'var(--surface)' }}>
          <h2 className="card-title" style={{ padding: '16px 16px 4px' }}>Papers <span className="muted num">· top {papers.length}</span></h2>
          <div className="table-wrap scroll" style={{ maxHeight: 520 }}>
            <table className="tbl tr-hover">
              <thead><tr><th>Title</th><th>Venue</th><th className="r">Year</th><th className="r">Cited</th></tr></thead>
              <tbody>
                {papers.map((p, i) => (
                  <tr key={p.uid || i}>
                    <td>
                      {p.url ? <a href={p.url} target="_blank" rel="noreferrer" style={{ color: 'var(--ink)', fontWeight: 600 }}>{p.title}</a> : <b>{p.title}</b>}
                      <div className="small muted">{(p.authors || []).slice(0, 3).join(', ')}{(p.authors || []).length > 3 ? ' et al.' : ''}</div>
                    </td>
                    <td className="small">{p.venue || 'Preprint'}</td>
                    <td className="r num">{p.year || '—'}</td>
                    <td className="r num">{p.citation_count ?? 0}</td>
                  </tr>
                ))}
                {papers.length === 0 && <tr><td colSpan="4" className="muted">No papers were retrieved.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="card stack" style={{ '--i': 2 }}>
        <h2 className="card-title">Datasets</h2>
        <div className="seg" role="radiogroup" aria-label="Dataset tier">
          {TIERS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={tier === t.id} onClick={() => setTier(t.id)}>
              {t.label} <span className="num muted">{(ds[t.id] || []).length}</span>
            </button>
          ))}
        </div>
        <p className="small muted">{TIERS.find((t) => t.id === tier).hint}</p>
        <div className="stack" style={{ gap: 0 }}>
          {items.length === 0 && <p className="muted">Nothing matched in this tier.</p>}
          {items.map((d, i) => (
            <article key={d.uid || i} style={{ padding: '14px 0', boxShadow: i ? '0 -1px 0 var(--line)' : 'none' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <b style={{ fontSize: 13.5 }}>{d.name}</b>
                {d.url && (
                  <a className="icon-btn" href={d.url} target="_blank" rel="noreferrer" aria-label={`Open ${d.name}`}>
                    <ArrowSquareOut size={16} />
                  </a>
                )}
              </div>
              {d.description && <p className="small" style={{ color: 'var(--ink-2)', marginTop: 4, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{d.description}</p>}
              <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                <span className="chip">{d.source}</span>
                {d.access_model && <span className="chip">{d.access_model}</span>}
                {d.typical_approval_time && <span className="chip warn">approval {d.typical_approval_time}</span>}
              </div>
              {d.request_procedure && <p className="small muted" style={{ marginTop: 8 }}><b>How to get access:</b> {d.request_procedure}</p>}
              {d.open_proxy_alternative && <p className="small muted" style={{ marginTop: 4 }}><b>Open proxy meanwhile:</b> {d.open_proxy_alternative}</p>}
              {d.download_command && <code className="small" style={{ display: 'block', marginTop: 8, padding: '6px 10px', borderRadius: 8, background: 'var(--surface-2)', overflowX: 'auto' }}>{d.download_command}</code>}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
