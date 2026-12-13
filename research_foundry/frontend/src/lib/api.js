export async function api(path, options = {}) {
  const init = { ...options };
  if (init.body && typeof init.body !== 'string') {
    init.body = JSON.stringify(init.body);
    init.headers = { 'Content-Type': 'application/json', ...(init.headers || {}) };
  }
  const res = await fetch(path, init);
  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    /* non-JSON body */
  }
  if (!res.ok || (data && data.error)) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function loadDemoSnapshot() {
  try {
    const res = await fetch('/demo-snapshot.json');
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

export const fileUrl = (slug, path, { download = false, bust = '' } = {}) =>
  `/api/file?slug=${encodeURIComponent(slug)}&path=${encodeURIComponent(path)}${download ? '&download=1' : ''}${
    bust ? `&v=${bust}` : ''
  }`;

export const isDone = (ph) => ph.status === 'completed' || ph.status === 'smoke_verified';

export const isFailed = (ph) => /fail|error/i.test(ph.status || '');

/** Phase state in plain words, so urgency never depends on color alone. */
export function phaseLabel(ph) {
  if (ph.status === 'completed') return 'Done';
  if (ph.status === 'smoke_verified') return 'Done (proxy check)';
  if (isFailed(ph)) return 'Action needed: failed';
  if (!ph.status || ph.status === 'pending') return 'Not run yet';
  return humanize(ph.status);
}

/** True while the drafted paper still has unfilled result cells. */
export const hasPendingCells = (paper) => /PENDING/.test(paper?.tex_preview || '');

/** "ASSUMPTION_VIOLATION" -> "Assumption violation" */
export function humanize(value = '') {
  const s = String(value).replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function nextPhase(phases = []) {
  return phases.find((p) => !isDone(p)) || null;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(s / 60);
  return m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function livePhase(status) {
  if (!status?.running) return null;
  if (status.action === 'run-phase' || status.action === 'stats-eval') {
    const m = /--phase\s+(\d)/.exec(status.command || '');
    return m ? Number(m[1]) : null;
  }
  if (status.action === 'run-all') {
    const all = [...String(status.logs || '').matchAll(/\[run-all\] phase (\d)/g)];
    return all.length ? Number(all[all.length - 1][1]) : 0;
  }
  return null;
}

export const NICHE_SHORT = {
  ai_ml: 'AI / ML',
  bio_compbio: 'Bio / Health',
  systems_sec_robotics: 'Systems / Sec',
  general_stem: 'General STEM',
};

export function slugDate(slug = '') {
  const m = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})/.exec(slug);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
