import React, { useState } from 'react';
import { ArrowSquareOut, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import { Reveal } from '../lib/motion';
import { humanize } from '../lib/api';

const TIERS = [
  { id: 'big_open', label: 'Big open', title: 'Big open benchmarks', note: 'Tier 1 · Download now' },
  { id: 'niche_open', label: 'Niche open', title: 'Niche open archives', note: 'Tier 2 · Specialist sources and APIs' },
  { id: 'request_access', label: 'Access request', title: 'Request-access data', note: 'Tier 3 · Action needed: apply before you can download' },
];

function DatasetCard({ ds }) {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-[24px] bg-[var(--rf-ice)] p-5">
      <div className="flex items-start justify-between gap-2">
        <h4 className="min-w-0 text-base leading-snug font-bold text-[var(--rf-ink)]">{ds.name}</h4>
        {ds.url && (
          <a
            href={ds.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${ds.name}`}
            className="-mt-2 -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--rf-cobalt)] hover:bg-white"
          >
            <ArrowSquareOut size={20} weight="bold" />
          </a>
        )}
      </div>
      <p className="text-sm leading-relaxed text-[var(--rf-ink-2)]">{ds.description}</p>
      <div className="flex flex-wrap gap-1.5 text-[13px] font-bold">
        <span className="rounded-full bg-white px-3 py-1 text-[var(--rf-ink)]">{ds.source || 'registry'}</span>
        {ds.access_model && (
          <span className="rounded-full bg-[var(--rf-cobalt-soft)] px-3 py-1 text-[var(--rf-cobalt)]">{ds.access_model}</span>
        )}
      </div>
      {ds.request_procedure && (
        <p className="text-sm leading-relaxed text-[var(--rf-ink-2)]">
          <strong className="text-[var(--rf-ink)]">How to get access:</strong> {ds.request_procedure}
        </p>
      )}
      {ds.download_command && (
        <code className="mt-auto block rounded-2xl bg-white px-3 py-2.5 text-[13px] break-all whitespace-pre-wrap text-[var(--rf-ink)]">
          {ds.download_command}
        </code>
      )}
    </li>
  );
}

function SplitAudit({ audit }) {
  const { disjoint_assertion: verdict, ...counts } = audit;
  const passed = String(verdict).toUpperCase() === 'PASSED';
  const Icon = passed ? ShieldCheck : WarningCircle;
  return (
    <div className="rounded-[24px] bg-[var(--rf-cobalt-soft)] p-5">
      <p className="flex items-center gap-2 text-lg font-bold text-[var(--rf-ink)]">
        <Icon size={24} weight="fill" className="shrink-0 text-[var(--rf-cobalt)]" />
        {passed ? 'Proxy benchmark splits do not overlap' : 'Action needed: check the proxy benchmark splits for leakage'}
      </p>
      <p className="mt-1 text-sm text-[var(--rf-ink-2)]">
        This checks the generated benchmark the phases run on. The datasets listed below have not been checked.
      </p>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {Object.entries(counts).map(([key, value]) => (
          <div key={key} className="flex flex-col-reverse">
            <dt className="text-[13px] font-semibold text-[var(--rf-ink-2)]">{humanize(key)}</dt>
            <dd className="num m-0 text-2xl font-semibold text-[var(--rf-ink)]">
              {typeof value === 'object' ? JSON.stringify(value) : String(value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function DatasetsTab({ detail, standaloneDatasets, onClearStandalone }) {
  const [tier, setTier] = useState('all');
  const activeSearch = standaloneDatasets && (standaloneDatasets.big_open || standaloneDatasets.niche_open || standaloneDatasets.request_access || standaloneDatasets.all);
  if (!detail && !activeSearch) return null;

  const datasets = activeSearch ? standaloneDatasets : detail?.datasets || {};
  const shown = TIERS.filter((t) => tier === 'all' || tier === t.id);

  return (
    <div className="flex flex-col gap-8">
      {activeSearch && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[var(--rf-cobalt-soft)] p-5">
          <div>
            <p className="rf-eyebrow text-[var(--rf-cobalt)]">Standalone dataset search</p>
            <p className="mt-1 text-base font-bold text-[var(--rf-ink)]">
              Showing results for “{standaloneDatasets.query || 'custom query'}”
            </p>
          </div>
          {detail && onClearStandalone && (
            <button type="button" onClick={onClearStandalone} className="hyer-pill-outline">
              Back to project datasets
            </button>
          )}
        </div>
      )}

      <div>
        <h2 className="font-display text-3xl font-bold text-[var(--rf-ink)]">
          {activeSearch ? 'Matched datasets' : 'Datasets for this project'}
        </h2>
        <div role="group" aria-label="Filter by tier" className="mt-4 flex flex-wrap gap-2">
          {[{ id: 'all', label: 'All tiers' }, ...TIERS].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tier === t.id}
              onClick={() => setTier(t.id)}
              className={tier === t.id ? 'hyer-pill-dark' : 'hyer-pill-outline'}
            >
              <span>{t.label}</span>
              {t.id !== 'all' && <span className="num">{(datasets[t.id] || []).length}</span>}
            </button>
          ))}
        </div>
      </div>

      {datasets.split_audit && <SplitAudit audit={datasets.split_audit} />}

      {shown.map((t) => {
        const items = datasets[t.id] || [];
        return (
          <Reveal as="section" key={t.id}>
            <p className="rf-eyebrow text-[var(--rf-cobalt)]">{t.note}</p>
            <h3 className="font-display mt-1 text-2xl font-bold text-[var(--rf-ink)]">{t.title}</h3>
            {items.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--rf-muted)]">No datasets matched in this tier.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {items.map((ds, idx) => (
                  <DatasetCard key={ds.uid || idx} ds={ds} />
                ))}
              </ul>
            )}
          </Reveal>
        );
      })}
    </div>
  );
}
