import React, { useState } from 'react';
import { ArrowSquareOut, Database, ShieldCheck } from '@phosphor-icons/react';

const TIERS = [
  { id: 'all', label: 'All 3 Tiers' },
  { id: 'big_open', label: 'Big Open' },
  { id: 'niche_open', label: 'Niche Open' },
  { id: 'request_access', label: 'Request-Access & DUA' },
];

function DatasetColumn({ title, subtitle, items }) {
  return (
    <div className="hyer-corner-card flex flex-col gap-5 p-6">
      <div>
        <span className="hyer-highlight text-xs font-bold uppercase tracking-wider">{subtitle}</span>
        <h3 className="mt-3 font-display text-xl font-bold text-[var(--rf-ink)]">{title}</h3>
      </div>

      {!items || items.length === 0 ? (
        <p className="text-xs text-[var(--rf-muted)]">No datasets matched in this tier.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((ds, idx) => (
            <div key={ds.uid || idx} className="rounded-2xl bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-bold text-[var(--rf-ink)]">{ds.name}</div>
                {ds.url && (
                  <a
                    href={ds.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${ds.name}`}
                    className="shrink-0 text-[var(--rf-cobalt)] hover:text-[var(--rf-ink)]"
                  >
                    <ArrowSquareOut size={16} weight="bold" />
                  </a>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--rf-ink-2)]">{ds.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-[var(--rf-ice)] px-3 py-0.5 font-semibold text-[var(--rf-ink)]">
                  {ds.source || 'registry'}
                </span>
                {ds.access_model && (
                  <span className="rounded-full bg-[var(--rf-cobalt-soft)] px-3 py-0.5 font-semibold text-[var(--rf-cobalt)]">
                    {ds.access_model}
                  </span>
                )}
              </div>
              {ds.request_procedure && (
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--rf-muted)]">
                  <strong className="text-[var(--rf-ink)]">Access:</strong> {ds.request_procedure}
                </p>
              )}
              {ds.download_command && (
                <code className="mt-2.5 block overflow-x-auto rounded-xl bg-[var(--rf-ice)] px-3 py-2 text-xs text-[var(--rf-ink)]">
                  {ds.download_command}
                </code>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DatasetsTab({ detail }) {
  const [tier, setTier] = useState('all');
  if (!detail) return null;

  const datasets = detail.datasets || {};
  const big = datasets.big_open || [];
  const niche = datasets.niche_open || [];
  const req = datasets.request_access || [];
  const splitAudit = datasets.split_audit;

  return (
    <div className="fade-group flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[var(--rf-cobalt)]">
            <Database size={20} weight="bold" />
            <span className="text-xs font-bold uppercase tracking-wider">3-Tier Dataset Governance</span>
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold text-[var(--rf-ink)]">
            Open Benchmarks, Niche Archives &amp; Credentialed DUAs
          </h2>
          <p className="num mt-1 text-xs text-[var(--rf-muted)]">
            {big.length} Big Open · {niche.length} Niche Open · {req.length} Request-Access
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTier(t.id)}
              className={tier === t.id ? 'hyer-pill-dark px-4 py-2 text-xs' : 'hyer-pill-outline px-4 py-2 text-xs'}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {splitAudit && (
        <div className="flex items-center gap-3 rounded-2xl bg-[var(--rf-ice)] p-4 text-xs font-medium text-[var(--rf-ink)]">
          <ShieldCheck size={18} weight="fill" className="shrink-0 text-[var(--rf-cobalt)]" />
          <span>
            <strong>Split &amp; Leakage Audit:</strong> {JSON.stringify(splitAudit)}
          </span>
        </div>
      )}

      <div className={`grid grid-cols-1 gap-6 ${tier === 'all' ? 'lg:grid-cols-3' : 'lg:grid-cols-1'}`}>
        {(tier === 'all' || tier === 'big_open') && (
          <DatasetColumn title="Big Open Benchmarks" subtitle="Tier 1 · Instant Download" items={big} />
        )}
        {(tier === 'all' || tier === 'niche_open') && (
          <DatasetColumn title="Niche Open Archives" subtitle="Tier 2 · Specialist & API" items={niche} />
        )}
        {(tier === 'all' || tier === 'request_access') && (
          <DatasetColumn title="Request-Access & DUA" subtitle="Tier 3 · Credentialed" items={req} />
        )}
      </div>
    </div>
  );
}
