import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, MotionConfig, AnimatePresence } from 'motion/react';
import { ArrowRight, Compass, FileText, Database } from '@phosphor-icons/react';
import { api, livePhase, loadDemoSnapshot } from './lib/api';
import {
  getBrowserVaultDetail,
  getPlanFromBrowserVault,
  listAllBrowserVaultBundles,
  listBrowserVaultProjects,
  savePlanToBrowserVault,
  saveProjectToBrowserVault,
} from './lib/localVault';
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
import { ProfileModal } from './components/ProfileModal';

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
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState(null);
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

  const profileKey = user?.id || 'guest';

  const selectProject = useCallback(
    async (slug, snapOverride = null, pKeyOverride = null) => {
      if (!slug) return;
      const pKey = pKeyOverride || profileKey;
      setActiveSlug(slug);
      wantedSlug.current = slug;
      const snap = snapOverride || snapshot;
      const vaultDetail = getBrowserVaultDetail(pKey, slug);
      const vaultPlan = getPlanFromBrowserVault(pKey, slug);

      if (offline) {
        const picked = vaultDetail || snap?.details?.[slug];
        if (picked) {
          setDetail({ ...picked, plan_state: vaultPlan || picked.plan_state, _loadedAt: Date.now() });
        }
        return;
      }
      try {
        const data = await api('/api/project?slug=' + encodeURIComponent(slug));
        const merged = {
          ...data,
          plan_state:
            vaultPlan && (!data.plan_state?.updated_at || vaultPlan.updated_at > data.plan_state.updated_at)
              ? vaultPlan
              : data.plan_state,
          _loadedAt: Date.now(),
        };
        if (wantedSlug.current === slug) setDetail(merged);
      } catch (_) {
        const picked = vaultDetail || snap?.details?.[slug];
        if (picked) {
          setDetail({ ...picked, plan_state: vaultPlan || picked.plan_state, _loadedAt: Date.now() });
        }
      }
    },
    [offline, snapshot, profileKey]
  );

  const refreshProjects = useCallback(
    async (preferSlug = null, pKeyOverride = null) => {
      const pKey = pKeyOverride || profileKey;
      const localList = listBrowserVaultProjects(pKey);
      try {
        const serverList = await api('/api/projects');
        const seen = new Set(serverList.map((p) => p.slug));
        const merged = [...localList.filter((p) => !seen.has(p.slug)), ...serverList];
        setProjects(merged);
        const target = preferSlug || activeSlug || (merged[0] ? merged[0].slug : null);
        if (target) await selectProject(target, null, pKey);
      } catch (_) {
        const snap = await loadDemoSnapshot();
        if (snap) {
          setSnapshot(snap);
          setOffline(true);
          if (snap.config) setConfig(snap.config);
          const snapList = snap.projects || [];
          const seen = new Set(snapList.map((p) => p.slug));
          const merged = [...localList.filter((p) => !seen.has(p.slug)), ...snapList];
          setProjects(merged);
          const target = preferSlug || merged[0]?.slug;
          if (target) await selectProject(target, snap, pKey);
        }
      }
    },
    [activeSlug, selectProject, profileKey]
  );

  useEffect(() => {
    (async () => {
      const ok = await loadHealth();
      let currentUser = null;
      if (ok) {
        try {
          setConfig(await api('/api/config'));
        } catch (_) {}
        try {
          const authRes = await api('/api/auth');
          currentUser = authRes.user || null;
          setUser(currentUser);
        } catch (_) {}
      }
      await refreshProjects(null, currentUser?.id || 'guest');
    })();
  }, []);

  useEffect(() => {
    if (offline || health?.cloud) return undefined;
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
    if (offline && !health?.cloud) {
      const why = 'Offline mode: open your Profile to sign in or run `python -m research_foundry ui` locally.';
      notify(`Action needed: ${why}`);
      return why;
    }
    const isCloud = Boolean(health?.cloud);
    if (isCloud) {
      setStatus({ running: true, action: payload.action, command: `cloud://${payload.action}`, logs: 'Running in Vercel Cloud…', returncode: null });
    }
    try {
      const body = isCloud && payload.project ? { ...payload, client_detail: detail } : payload;
      const res = await api('/api/run', { method: 'POST', body });
      if (res?.synchronous) {
        setStatus({
          running: false,
          action: payload.action,
          command: `cloud://${payload.action}`,
          elapsed: res.elapsed || 0,
          logs: res.message || JSON.stringify(res.result || { ok: true, project_slug: res.project_slug }, null, 2),
          returncode: 0,
        });
        if (res.detail && res.summary) {
          saveProjectToBrowserVault(profileKey, res.summary, res.detail);
          setProjects((prev) => [res.summary, ...prev.filter((p) => p.slug !== res.summary.slug)]);
          setActiveSlug(res.project_slug);
          setDetail({ ...res.detail, _loadedAt: Date.now() });
          if (payload.action === 'hunt-niche' || payload.action === 'hunt-paper') {
            setActiveTab('plan');
            contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          notify(
            res.cloud_saved
              ? 'Saved permanently to Neon Postgres cloud!'
              : 'Saved to your Browser Vault (Sign in to sync across devices).'
          );
        } else if (payload.action === 'check-env') {
          notify(res.message || 'Cloud DB ready.');
        } else if (res.datasets) {
          notify(`Found ${res.datasets.all?.length || 0} datasets across 3 tiers.`);
        }
        return true;
      }
      notify(`Started: ${payload.action}`);
      return true;
    } catch (err) {
      if (isCloud) {
        setStatus((prev) => ({ ...prev, running: false, returncode: 1, logs: err.message }));
      }
      notify(`Action needed: ${err.message}`);
      return err.message;
    }
  };

  const runForProject = (payload) => {
    if (detail?.slug) runAction({ ...payload, project: detail.slug });
  };

  const savePlan = async (completedTasks, notes) => {
    if (!detail?.slug) return;
    const planState = {
      completed_tasks: Array.from(new Set(completedTasks)).sort(),
      notes: String(notes || ''),
      updated_at: new Date().toISOString(),
    };
    savePlanToBrowserVault(profileKey, detail.slug, planState);
    if (offline) {
      setDetail((prev) => (prev ? { ...prev, plan_state: planState } : prev));
      notify('Saved to Browser Storage.');
      return;
    }
    try {
      const res = await api('/api/plan', {
        method: 'POST',
        body: { project: detail.slug, completed_tasks: completedTasks, notes },
      });
      setDetail((prev) => (prev ? { ...prev, plan_state: res.plan_state || planState } : prev));
      notify(res.cloud_saved === false ? 'Saved to Browser Storage (Sign in for Cloud DB).' : 'Project plan saved!');
    } catch (err) {
      setDetail((prev) => (prev ? { ...prev, plan_state: planState } : prev));
      notify('Saved to Browser Storage (Cloud sync unavailable).');
    }
  };

  const handleAuth = async (payload) => {
    const res = await api('/api/auth', { method: 'POST', body: payload });
    const nextUser = res.user || null;
    setUser(nextUser);
    if (nextUser && health?.db_connected) {
      const guestBundles = listAllBrowserVaultBundles('guest');
      if (guestBundles.length > 0) {
        await api('/api/sync', { method: 'POST', body: { projects: guestBundles } }).catch(() => {});
      }
    }
    await loadHealth();
    await refreshProjects(null, nextUser?.id || 'guest');
    notify(nextUser ? `Signed in as ${nextUser.display_name}` : 'Signed out.');
  };

  const handleSyncVault = async () => {
    const bundles = [
      ...listAllBrowserVaultBundles('guest'),
      ...listAllBrowserVaultBundles(profileKey),
    ];
    if (!bundles.length) return;
    const res = await api('/api/sync', { method: 'POST', body: { projects: bundles } });
    await refreshProjects();
    notify(`Synced ${res.synced || 0} project(s) to Neon Postgres cloud.`);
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
            user={user}
            running={busy}
            onHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            onOpenModal={setModalKind}
            onOpenProfile={() => setProfileOpen(true)}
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
                  cloud={Boolean(health?.cloud)}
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

        {profileOpen && (
          <ProfileModal
            user={user}
            cloud={Boolean(health?.cloud)}
            dbConnected={Boolean(health?.db_connected)}
            config={config}
            vaultCount={listBrowserVaultProjects('guest').length + (user ? listBrowserVaultProjects(user.id).length : 0)}
            onClose={() => setProfileOpen(false)}
            onAuth={handleAuth}
            onSyncVault={handleSyncVault}
            onUseLocalOnly={() => notify('Using local browser storage for this session.')}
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
