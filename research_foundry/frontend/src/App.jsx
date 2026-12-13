import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, MotionConfig, AnimatePresence } from 'motion/react';
import { ArrowRight, Compass, FileText, Database } from '@phosphor-icons/react';
import { api, livePhase, loadDemoSnapshot } from './lib/api';
import { EASE, Reveal, move, rise, stagger } from './lib/motion';
import { TopInstrumentBar } from './components/TopInstrumentBar';
import { WorkspaceTabs, WORKSPACE_TABS } from './components/WorkspaceTabs';
import { ProjectSummary } from './components/ProjectSummary';
import { PortfolioRail } from './components/PortfolioRail';
import { PlanAndResultsTab } from './components/PlanAndResultsTab';
import { OverviewGapsTab } from './components/OverviewGapsTab';
import { MethodologyRunnerTab } from './components/MethodologyRunnerTab';
import { LiteratureTab } from './components/LiteratureTab';
import { DatasetsTab } from './components/DatasetsTab';
import { PaperStudioTab } from './components/PaperStudioTab';
import { RunbookConsoleTab } from './components/RunbookConsoleTab';
import { CommandDrawer } from './components/CommandDrawer';
import { LaunchModal } from './components/LaunchModal';

const EMPTY_CONFIG = { niches: [], venues: [] };

const MODE_CARDS = [
  {
    kind: 'niche',
    eyebrow: 'Mode A · Start here',
    title: 'Find a gap in a niche',
    body: 'Search scholarly databases, rank the assumptions nobody has tested, and draft a six-phase protocol.',
    cta: 'Hunt gaps',
    Icon: Compass,
    surface: 'bg-[var(--rf-cobalt)] shadow-[var(--shadow-cobalt)]',
  },
  {
    kind: 'paper',
    eyebrow: 'Mode B',
    title: 'Dissect one paper',
    body: 'Give an arXiv ID, DOI, or PDF. Get the blind spots its own citations leave open.',
    cta: 'Dissect a paper',
    Icon: FileText,
    surface: 'bg-[var(--rf-navy)] shadow-[var(--shadow-sky)]',
  },
  {
    kind: 'datasets',
    eyebrow: 'Mode C',
    title: 'Find datasets',
    body: 'Search open benchmarks, niche archives, and access-request registries in one pass.',
    cta: 'Find datasets',
    Icon: Database,
    surface: 'bg-[var(--rf-navy-deep)] shadow-[var(--shadow-sky)]',
  },
];

function ModeCard({ card, onOpen, delay }) {
  const { Icon } = card;
  return (
    <Reveal delay={delay} as="article" className="flex">
      <div
        className={`group rf-dark relative flex w-full flex-col items-start gap-4 rounded-[24px] p-7 text-white transition-transform duration-200 hover:-translate-y-1 ${card.surface}`}
      >
        <div className="flex w-full items-center justify-between gap-3">
          <span className="rf-eyebrow text-[var(--rf-sky-soft)]">{card.eyebrow}</span>
          <Icon size={28} weight="bold" className="text-[var(--rf-sky-soft)]" />
        </div>
        <h2 className="font-display mt-4 text-3xl leading-[1.1] font-bold">{card.title}</h2>
        <p className="text-base leading-relaxed text-[var(--rf-sky-soft)]">{card.body}</p>
        <span aria-hidden="true" className="hyer-pill-light mt-auto">
          {card.cta}
          <ArrowRight size={16} weight="bold" className="transition-transform group-hover:translate-x-1" />
        </span>
        <button type="button" aria-label={`${card.cta}: ${card.title}`} onClick={onOpen} className="rf-stretch ring-inside" />
      </div>
    </Reveal>
  );
}

function HeroStat({ value, label }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm font-bold text-[var(--rf-ink-2)]">{label}</dt>
      <dd className="num m-0 text-5xl leading-none font-semibold text-[var(--rf-ink)] md:text-6xl">{value}</dd>
    </div>
  );
}

export default function App() {
  const [config, setConfig] = useState(EMPTY_CONFIG);
  const [health, setHealth] = useState(null);
  const [offline, setOffline] = useState(false);
  const [snapshot, setSnapshot] = useState(null);
  const [projects, setProjects] = useState([]);
  const [activeSlug, setActiveSlug] = useState(null);
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('plan');
  const [query, setQuery] = useState('');
  const [nicheFilter, setNicheFilter] = useState('all');
  const [modalKind, setModalKind] = useState(null);
  const [toast, setToast] = useState('');
  const [status, setStatus] = useState({ running: false, logs: '', returncode: null });
  const wasRunningRef = useRef(false);
  const workspaceRef = useRef(null);
  const contentRef = useRef(null);
  const toastTimer = useRef(null);
  const wantedSlug = useRef(null);

  const notify = useCallback((msg) => {
    clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(''), 4500);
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
      wantedSlug.current = slug;
      const snap = snapOverride || snapshot;
      if (offline && snap?.details?.[slug]) {
        setDetail({ ...snap.details[slug], _loadedAt: Date.now() });
        return;
      }
      try {
        const data = await api('/api/project?slug=' + encodeURIComponent(slug));
        data._loadedAt = Date.now();
        // A slower, older request must not replace the project picked after it.
        if (wantedSlug.current === slug) setDetail(data);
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
            if (pList[0]) {
              await selectProject(pList[0].slug);
              setActiveTab('plan');
              contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              notify('Project created & saved! Follow your step-by-step Plan below.');
            }
          } else if (st.returncode === 0 && (st.action === 'run-all' || st.action === 'run-phase')) {
            notify('Results saved to disk.');
          }
        }
        wasRunningRef.current = !!st.running;
      } catch (_) {}
    }, 750);
    return () => clearInterval(id);
  }, [offline, activeSlug, loadHealth, refreshProjects, selectProject]);

  const runAction = async (payload) => {
    if (offline) {
      const why = 'this is a preview. Run `python -m research_foundry ui` on your computer to start jobs.';
      notify(`Action needed: ${why}`);
      return why;
    }
    try {
      await api('/api/run', { method: 'POST', body: payload });
      notify(`Started: ${payload.action}`);
      return true;
    } catch (err) {
      notify(`Action needed: ${err.message}`);
      return err.message;
    }
  };

  const runForProject = (payload) => {
    if (detail?.slug) runAction({ ...payload, project: detail.slug });
  };

  const savePlan = async (completedTasks, notes) => {
    if (!detail?.slug || offline) return;
    try {
      const res = await api('/api/plan', {
        method: 'POST',
        body: { project: detail.slug, completed_tasks: completedTasks, notes },
      });
      setDetail((prev) => (prev ? { ...prev, plan_state: res.plan_state } : prev));
      notify('Project plan progress saved.');
    } catch (err) {
      notify(`Action needed: ${err.message}`);
    }
  };

  const stopRun = async () => {
    try {
      await api('/api/stop', { method: 'POST' });
      notify('Stop signal sent');
    } catch (_) {
      notify('Action needed: could not stop the job. Check the terminal running the server.');
    }
  };

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (nicheFilter !== 'all' && p.niche !== nicheFilter) return false;
      if (!q) return true;
      return (p.title || '').toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q);
    });
  }, [projects, query, nicheFilter]);

  const scrollTo = (ref) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const goToTab = (tab) => {
    setActiveTab(tab);
    scrollTo(contentRef);
  };

  const openProject = (slug) => {
    selectProject(slug);
    // On narrow screens the project opens below the list, so bring it into view.
    if (window.matchMedia('(max-width: 1023px)').matches) scrollTo(contentRef);
  };

  const busy = Boolean(status?.running);
  // Only the project the job belongs to shows it as running.
  const livePhaseIdx = detail && status?.command?.includes(detail.slug) ? livePhase(status) : null;
  const activeProject = projects.find((p) => p.slug === activeSlug);
  const nextTab = WORKSPACE_TABS[WORKSPACE_TABS.findIndex((t) => t.id === activeTab) + 1];

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="min-h-[100svh]">
        <div className="hyer-hero-sky">
          <TopInstrumentBar
            health={health}
            offline={offline}
            running={busy}
            onHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            onOpenModal={setModalKind}
            onCheckEnv={() => runAction({ action: 'check-env' })}
            onStop={stopRun}
          />

          <motion.section variants={stagger} initial="hidden" animate="show" className="rf-wrap pt-12 pb-16 md:pt-20 md:pb-24">
            <motion.p variants={rise}>
              <span className="hyer-highlight rf-eyebrow">Scientific research engine</span>
            </motion.p>
            <motion.h1
              variants={rise}
              className="font-display mt-6 text-[clamp(2.375rem,9vw,7.5rem)] leading-[1] font-bold text-[var(--rf-ink)]"
            >
              Autonomous <br />
              STEM research. <br />
              <span className="rf-mark">Engineered.</span>
            </motion.h1>
            <motion.p variants={rise} className="mt-8 max-w-2xl text-lg leading-relaxed font-semibold text-[var(--rf-ink-2)] md:text-xl">
              Find an untested assumption, plan six gated phases to test it, and draft the conference paper.
            </motion.p>

            <motion.div variants={rise} className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setModalKind('niche')} className="hyer-pill-dark hyer-pill-lg">
                <span>Hunt niche gaps</span>
                <ArrowRight size={18} weight="bold" />
              </button>
              <button type="button" onClick={() => setModalKind('paper')} className="hyer-pill-outline hyer-pill-lg">
                Dissect a seed paper
              </button>
            </motion.div>

            <motion.div variants={rise} className="mt-12">
              <dl className="m-0 flex flex-wrap gap-x-8 gap-y-4 md:gap-x-12">
                <HeroStat value={projects.length} label="projects" />
                <HeroStat value="6" label="gated phases" />
                <HeroStat value="3" label="dataset tiers" />
              </dl>
              {offline && (
                <p className="mt-4 text-sm font-bold text-[var(--rf-ink)]">
                  Preview only: running jobs is turned off on this hosted copy.
                </p>
              )}
            </motion.div>
          </motion.section>
        </div>

        <section aria-label="Ways to start" className="rf-wrap grid grid-cols-1 gap-4 md:grid-cols-3">
          {MODE_CARDS.map((card, i) => (
            <ModeCard key={card.kind} card={card} delay={i * 0.08} onOpen={() => setModalKind(card.kind)} />
          ))}
        </section>

        <main ref={workspaceRef} className="rf-wrap grid grid-cols-1 gap-12 py-16 md:py-24 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <PortfolioRail
            projects={filteredProjects}
            config={config}
            activeSlug={activeSlug}
            query={query}
            nicheFilter={nicheFilter}
            onQuery={setQuery}
            onFilter={setNicheFilter}
            onSelect={openProject}
          />

          <div ref={contentRef} className="min-w-0">
            <ProjectSummary detail={detail} project={activeProject} livePhaseIdx={livePhaseIdx} onGoTo={goToTab} />
            <WorkspaceTabs activeTab={activeTab} onSelect={setActiveTab} />

            {/* A CSS animation, so it stays smooth while a heavy tab is still rendering */}
            <div key={`${activeTab}-${detail?.slug || 'none'}`} className="fade-group rf-enter pt-4">
              {activeTab === 'plan' && (
                <PlanAndResultsTab
                  detail={detail}
                  busy={busy}
                  offline={offline}
                  onGoToTab={goToTab}
                  onRunRemaining={() =>
                    runForProject({
                      action: 'run-all',
                      venue: detail?.paper?.venue || 'neurips',
                      skip_completed: true,
                      compile: true,
                    })
                  }
                  onSavePlan={savePlan}
                  onCopied={(msg) => notify(msg)}
                />
              )}

              {activeTab === 'overview' && (
                <OverviewGapsTab
                  detail={detail}
                  busy={busy}
                  onOpenModal={setModalKind}
                  onActivateGap={(gapIndex) => runForProject({ action: 'design-methodology', gap_index: gapIndex })}
                />
              )}

              {activeTab === 'methodology' && (
                <MethodologyRunnerTab
                  detail={detail}
                  busy={busy}
                  offline={offline}
                  livePhaseIdx={livePhaseIdx}
                  onRunPhase={(phase) => runForProject({ action: 'run-phase', phase })}
                  onRunAll={() =>
                    runForProject({
                      action: 'run-all',
                      venue: detail?.paper?.venue || 'neurips',
                      skip_completed: true,
                      compile: true,
                    })
                  }
                  onForceRunAll={() =>
                    runForProject({
                      action: 'run-all',
                      venue: detail?.paper?.venue || 'neurips',
                      skip_completed: false,
                      compile: true,
                    })
                  }
                />
              )}

              {activeTab === 'literature' && <LiteratureTab detail={detail} />}

              {activeTab === 'datasets' && <DatasetsTab detail={detail} />}

              {activeTab === 'paper' && (
                <PaperStudioTab
                  detail={detail}
                  config={config}
                  busy={busy}
                  offline={offline}
                  onDraftAndCompile={(venue) => runForProject({ action: 'draft-paper', venue, compile: true })}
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

            {nextTab && detail && (
              <div className="mt-10 flex justify-end">
                <button type="button" onClick={() => goToTab(nextTab.id)} className="hyer-pill-outline hyer-pill-lg">
                  <span>
                    Next: {nextTab.step ? `${nextTab.step}. ` : ''}
                    {nextTab.label}
                  </span>
                  <ArrowRight size={18} weight="bold" />
                </button>
              </div>
            )}
          </div>
        </main>

        <section className="hyer-cta-sky py-20 md:py-28">
          <Reveal className="rf-wrap flex flex-col items-start gap-8">
            <span className="hyer-highlight rf-eyebrow">Ready for submission</span>
            <h2 className="font-display max-w-4xl text-4xl leading-[1.05] font-bold text-[var(--rf-ink)] md:text-7xl">
              From gap hypothesis to compiled PDF.
            </h2>
            <button type="button" onClick={() => setModalKind('niche')} className="hyer-pill-dark hyer-pill-lg">
              <span>Start a research run</span>
              <ArrowRight size={18} weight="bold" />
            </button>
          </Reveal>
        </section>

        <footer className="bg-[var(--rf-ink)] py-10 text-[var(--rf-sky-mid)]">
          <div className="rf-wrap flex flex-col gap-2 text-sm font-semibold">
            <div className="font-display text-2xl font-bold text-white">Foundry®</div>
            <div>Research Foundry · Autonomous STEM pipeline and manuscript studio</div>
          </div>
        </footer>

        {modalKind && (
          <LaunchModal
            mode={modalKind}
            config={config}
            offline={offline}
            defaults={{ niche: nicheFilter === 'all' ? 'ai_ml' : nicheFilter }}
            onMode={setModalKind}
            onClose={() => setModalKind(null)}
            onSubmit={async (payload) => {
              // true when started, otherwise the reason, which the dialog shows (it covers the toast).
              const result = await runAction(payload);
              if (result === true) setModalKind(null);
              return result;
            }}
          />
        )}

        <CommandDrawer status={status} onStop={stopRun} onOpenPlan={() => goToTab('plan')} />

        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              initial={{ opacity: 0, transform: move('translateY(-16px)') }}
              animate={{ opacity: 1, transform: move('translateY(0px)') }}
              exit={{ opacity: 0, transform: move('translateY(-16px)') }}
              transition={{ duration: 0.24, ease: EASE }}
              className="fade-group rf-dark fixed top-4 right-4 left-4 z-50 rounded-2xl bg-[var(--rf-ink)] px-5 py-4 text-sm font-bold text-white shadow-[var(--shadow-navy)] sm:left-auto sm:max-w-md"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
