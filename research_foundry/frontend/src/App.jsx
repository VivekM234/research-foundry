import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Compass, FileText, Database } from '@phosphor-icons/react';
import { api, livePhase, loadDemoSnapshot } from './lib/api';
import { TopInstrumentBar, WORKSPACE_TABS } from './components/TopInstrumentBar';
import { PortfolioRail } from './components/PortfolioRail';
import { OverviewGapsTab } from './components/OverviewGapsTab';
import { MethodologyRunnerTab } from './components/MethodologyRunnerTab';
import { LiteratureTab } from './components/LiteratureTab';
import { DatasetsTab } from './components/DatasetsTab';
import { PaperStudioTab } from './components/PaperStudioTab';
import { RunbookConsoleTab } from './components/RunbookConsoleTab';
import { CommandDrawer } from './components/CommandDrawer';
import { LaunchModal } from './components/LaunchModal';

const EMPTY_CONFIG = { niches: [], venues: [] };

export default function App() {
  const [config, setConfig] = useState(EMPTY_CONFIG);
  const [health, setHealth] = useState(null);
  const [offline, setOffline] = useState(false);
  const [snapshot, setSnapshot] = useState(null);
  const [projects, setProjects] = useState([]);
  const [activeSlug, setActiveSlug] = useState(null);
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [query, setQuery] = useState('');
  const [nicheFilter, setNicheFilter] = useState('all');
  const [modalKind, setModalKind] = useState(null);
  const [toast, setToast] = useState('');
  const [status, setStatus] = useState({ running: false, logs: '', returncode: null });
  const wasRunningRef = useRef(false);
  const workspaceRef = useRef(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  }, []);

  const loadHealth = useCallback(async () => {
    try {
      const h = await api('/api/health');
      setHealth(h);
      setOffline(false);
      return true;
    } catch (_) {
      setOffline(true);
      return false;
    }
  }, []);

  const selectProject = useCallback(
    async (slug, snapOverride = null) => {
      if (!slug) return;
      setActiveSlug(slug);
      const snap = snapOverride || snapshot;
      if (offline && snap?.details?.[slug]) {
        setDetail({ ...snap.details[slug], _loadedAt: Date.now() });
        return;
      }
      try {
        const data = await api('/api/project?slug=' + encodeURIComponent(slug));
        data._loadedAt = Date.now();
        setDetail(data);
      } catch (_) {
        if (snap?.details?.[slug]) {
          setDetail({ ...snap.details[slug], _loadedAt: Date.now() });
        }
      }
    },
    [offline, snapshot]
  );

  const refreshProjects = useCallback(
    async (preferSlug = null) => {
      try {
        const list = await api('/api/projects');
        setProjects(list);
        const target = preferSlug || activeSlug || (list[0] ? list[0].slug : null);
        if (target) await selectProject(target);
      } catch (_) {
        const snap = await loadDemoSnapshot();
        if (snap) {
          setSnapshot(snap);
          setOffline(true);
          if (snap.config) setConfig(snap.config);
          setProjects(snap.projects || []);
          const target = preferSlug || snap.projects?.[0]?.slug;
          if (target) await selectProject(target, snap);
        }
      }
    },
    [activeSlug, selectProject]
  );

  useEffect(() => {
    (async () => {
      const ok = await loadHealth();
      if (ok) {
        try {
          setConfig(await api('/api/config'));
        } catch (_) {}
      }
      await refreshProjects();
    })();
  }, []);

  useEffect(() => {
    if (offline) return undefined;
    const id = setInterval(async () => {
      try {
        const st = await api('/api/status');
        setStatus(st);
        if (wasRunningRef.current && !st.running) {
          await loadHealth();
          const selectNewest = (st.action === 'hunt-niche' || st.action === 'hunt-paper') && st.returncode === 0;
          await refreshProjects(selectNewest ? null : activeSlug);
          if (selectNewest) {
            const pList = await api('/api/projects');
            if (pList[0]) await selectProject(pList[0].slug);
          }
        }
        wasRunningRef.current = !!st.running;
      } catch (_) {}
    }, 750);
    return () => clearInterval(id);
  }, [offline, activeSlug, loadHealth, refreshProjects, selectProject]);

  const runAction = async (payload) => {
    if (offline) {
      notify('Static Preview Mode: run locally (`python -m research_foundry ui`) to execute jobs.');
      return false;
    }
    try {
      await api('/api/run', { method: 'POST', body: payload });
      notify(`Started: ${payload.action}`);
      return true;
    } catch (err) {
      notify(`Action Needed: ${err.message}`);
      return false;
    }
  };

  const stopRun = async () => {
    try {
      await api('/api/stop', { method: 'POST' });
      notify('Stop signal sent');
    } catch (_) {}
  };

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (nicheFilter !== 'all' && p.niche !== nicheFilter) return false;
      if (!q) return true;
      return (p.title || '').toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q);
    });
  }, [projects, query, nicheFilter]);

  const scrollToWorkspace = (tab) => {
    if (tab) setActiveTab(tab);
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const busy = Boolean(status?.running);
  const livePhaseIdx = livePhase(status);

  return (
    <div id="top" className="min-h-[100svh] bg-white text-[var(--rf-ink)]">
      {/* 1. Eased Sky-Blue Gradient Hero */}
      <div className="hyer-hero-sky">
        <TopInstrumentBar
          health={health}
          offline={offline}
          running={busy}
          activeTab={activeTab}
          onSelectTab={scrollToWorkspace}
          onOpenModal={(kind) => setModalKind(kind)}
          onCheckEnv={() => runAction({ action: 'check-env' })}
          onStop={stopRun}
        />

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fade-group mx-auto flex min-h-[54svh] max-w-[1440px] flex-col justify-between px-6 pt-10 pb-14 md:px-12 md:pt-16 md:pb-20"
        >
          <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="hyer-highlight text-xs font-bold uppercase tracking-wider">
                Scientific Research Engine
              </span>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--rf-ink-2)]">
                Multi-database literature triangulation, assumption-breaking gap discovery, gated 6-phase runbooks, and
                Tectonic-compiled conference manuscripts.
              </p>
            </div>

            <div className="lg:col-span-7">
              <h1 className="font-display text-5xl font-bold leading-[0.96] tracking-[-0.03em] text-[var(--rf-ink)] sm:text-6xl md:text-7xl">
                Autonomous STEM Research.
                <br />
                Engineered.
              </h1>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-6">
            <div className="num flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--rf-ink-2)]">
              <span>{projects.length} Active Projects</span>
              <span>·</span>
              <span>{offline ? 'Static Showcase Mode' : health?.tectonic ? 'Tectonic LaTeX Ready' : 'Tectonic Checking'}</span>
              <span>·</span>
              <span>OpenAlex · arXiv · S2 · CrossRef</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setModalKind('niche')}
                className="hyer-pill-dark inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-xs"
              >
                <span>Hunt Niche Gaps</span>
                <ArrowRight size={14} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() => setModalKind('paper')}
                className="hyer-pill-outline cursor-pointer px-6 py-3 text-xs"
              >
                Dissect Seed Paper
              </button>
            </div>
          </div>
        </motion.section>
      </div>

      {/* 2. Single-Hue Midnight-Navy & Cobalt 3-Column Strip */}
      <section className="w-full">
        <div className="grid grid-cols-1 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setModalKind('niche')}
            className="group flex min-h-[260px] cursor-pointer flex-col justify-between bg-[var(--rf-navy)] p-10 text-left text-white whitespace-normal! transition-transform duration-200 hover:-translate-y-0.5 md:p-12"
          >
            <div className="flex w-full items-center justify-between">
              <span className="num text-xs font-bold uppercase tracking-widest text-[var(--rf-sky-mid)]">Mode A</span>
              <Compass size={22} className="text-[var(--rf-sky-mid)] transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-8">
              <h2 className="font-display text-3xl font-bold leading-tight">Niche Gap Discovery</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--rf-sky-mid)]">
                Triangulate multi-database literature to surface assumption violations and synthesize 6-phase protocols.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setModalKind('paper')}
            className="group flex min-h-[260px] cursor-pointer flex-col justify-between bg-[var(--rf-navy-deep)] p-10 text-left text-white whitespace-normal! transition-transform duration-200 hover:-translate-y-0.5 md:p-12"
          >
            <div className="flex w-full items-center justify-between">
              <span className="num text-xs font-bold uppercase tracking-widest text-[var(--rf-sky-mid)]">Mode B</span>
              <FileText size={22} className="text-[var(--rf-sky-mid)] transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-8">
              <h2 className="font-display text-3xl font-bold leading-tight">Seed Paper Dissection</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--rf-sky-mid)]">
                Deconstruct any arXiv ID, DOI, or PDF into forward-citation blind spots and Pareto stress-audits.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setModalKind('datasets')}
            className="group relative flex min-h-[260px] cursor-pointer flex-col justify-between overflow-hidden bg-[var(--rf-cobalt)] p-10 text-left text-white whitespace-normal! transition-transform duration-200 hover:-translate-y-0.5 md:p-12"
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -top-4 -right-4 h-44 w-44 opacity-25"
              viewBox="0 0 180 180"
              fill="none"
            >
              <path d="M12 160 C 55 95, 110 85, 165 20" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 6" />
              <circle cx="165" cy="20" r="4" fill="#ffffff" />
            </svg>
            <div className="relative flex w-full items-center justify-between">
              <span className="num text-xs font-bold uppercase tracking-widest text-[var(--rf-sky-soft)]">Mode C</span>
              <Database size={22} className="text-white" />
            </div>
            <div className="relative mt-8">
              <h2 className="font-display text-3xl font-bold leading-tight">3-Tier Dataset Hunter</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--rf-sky-soft)]">
                Source Big-Open benchmarks, Niche Open archives, and Credentialed DUA repositories in one pass.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 3. Main Research Workspace */}
      <main ref={workspaceRef} className="mx-auto max-w-[1440px] px-6 py-16 md:px-12 md:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <PortfolioRail
              projects={filteredProjects}
              config={config}
              activeSlug={activeSlug}
              query={query}
              nicheFilter={nicheFilter}
              onQuery={setQuery}
              onFilter={setNicheFilter}
              onSelect={(slug) => selectProject(slug)}
            />
          </div>

          <div className="min-w-0 lg:col-span-9">
            {/* Proper 6-Tab Workspace Bar */}
            <div className="mb-10 flex flex-wrap items-center gap-2.5">
              {WORKSPACE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={
                    activeTab === t.id
                      ? 'hyer-pill-dark px-5 py-2.5 text-xs'
                      : 'hyer-pill-outline px-5 py-2.5 text-xs'
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <OverviewGapsTab
                detail={detail}
                busy={busy}
                onActivateGap={(gapIndex) => {
                  if (!detail?.slug) return;
                  runAction({
                    action: 'design-methodology',
                    project: detail.slug,
                    gap_index: gapIndex,
                  });
                }}
              />
            )}

            {activeTab === 'methodology' && (
              <MethodologyRunnerTab
                detail={detail}
                busy={busy}
                livePhaseIdx={livePhaseIdx}
                onRunPhase={(phase) => {
                  if (!detail?.slug) return;
                  runAction({
                    action: 'run-phase',
                    project: detail.slug,
                    phase,
                  });
                }}
                onRunAll={() => {
                  if (!detail?.slug) return;
                  runAction({
                    action: 'run-all',
                    project: detail.slug,
                    venue: detail.paper?.venue || 'neurips',
                    compile: true,
                  });
                }}
              />
            )}

            {activeTab === 'literature' && <LiteratureTab detail={detail} />}

            {activeTab === 'datasets' && <DatasetsTab detail={detail} />}

            {activeTab === 'paper' && (
              <PaperStudioTab
                detail={detail}
                config={config}
                busy={busy}
                onDraftAndCompile={(venue) => {
                  if (!detail?.slug) return;
                  runAction({
                    action: 'draft-paper',
                    project: detail.slug,
                    venue,
                    compile: true,
                  });
                }}
              />
            )}

            {activeTab === 'runbook' && (
              <RunbookConsoleTab
                detail={detail}
                health={health}
                offline={offline}
                status={status}
                onCheckEnv={() => runAction({ action: 'check-env' })}
                onStop={stopRun}
              />
            )}
          </div>
        </div>
      </main>

      {/* 4. Closing Eased Sky CTA Band */}
      <section className="hyer-cta-sky px-6 py-20 md:px-12">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <div>
            <span className="hyer-highlight text-xs font-bold uppercase tracking-wider">Ready for Submission</span>
            <h2 className="mt-4 font-display text-4xl font-bold leading-tight text-[var(--rf-ink)] md:text-5xl">
              From gap hypothesis to compiled PDF.
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setModalKind('niche')}
            className="hyer-pill-dark inline-flex cursor-pointer items-center gap-2 px-7 py-3.5 text-xs"
          >
            <span>Start New Research Run</span>
            <ArrowRight size={14} weight="bold" />
          </button>
        </div>
      </section>

      {/* 5. Footer */}
      <footer className="bg-[var(--rf-ink)] px-6 py-10 text-[var(--rf-sky-mid)] md:px-12">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 text-xs">
          <div className="font-display text-lg font-bold text-white">Foundry®</div>
          <div className="num">Research Foundry · Autonomous STEM Pipeline &amp; Manuscript Studio</div>
        </div>
      </footer>

      {modalKind && (
        <LaunchModal
          mode={modalKind}
          config={config}
          defaults={{ niche: nicheFilter === 'all' ? 'ai_ml' : nicheFilter }}
          onMode={setModalKind}
          onClose={() => setModalKind(null)}
          onSubmit={async (payload) => {
            const ok = await runAction(payload);
            if (ok) setModalKind(null);
            return ok;
          }}
        />
      )}

      <CommandDrawer status={status} onStop={stopRun} />

      {toast && (
        <div
          role="status"
          className="fixed top-6 right-6 z-50 rounded-full bg-[var(--rf-ink)] px-5 py-2.5 text-xs font-semibold text-white shadow-[var(--shadow-navy)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
