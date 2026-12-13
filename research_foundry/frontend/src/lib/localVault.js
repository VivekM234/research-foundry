const KEY_PREFIX = 'rf.vault.v1';

function safeStorageGet(k, fallback = null) {
  try {
    const raw = window.localStorage.getItem(k);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function safeStorageSet(k, v) {
  try {
    window.localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch (_) {
    return false;
  }
}

function profileBucket(profileKey = 'guest') {
  return `${KEY_PREFIX}.${profileKey || 'guest'}`;
}

export function getSavedGuestProfile() {
  return safeStorageGet(`${KEY_PREFIX}.local_profile`, null);
}

export function setSavedGuestProfile(profile) {
  if (!profile) {
    try {
      window.localStorage.removeItem(`${KEY_PREFIX}.local_profile`);
    } catch (_) {}
    return;
  }
  safeStorageSet(`${KEY_PREFIX}.local_profile`, profile);
}

export function saveProjectToBrowserVault(profileKey, summary, detail) {
  if (!detail?.slug) return false;
  const bucket = profileBucket(profileKey);
  const index = safeStorageGet(`${bucket}.index`, []);
  const nextSummary = {
    ...(summary || {}),
    slug: detail.slug,
    title: summary?.title || detail.spec?.title || detail.slug,
    niche: summary?.niche || detail.spec?.niche || 'ai_ml',
    venue: summary?.venue || detail.paper?.venue || 'neurips',
    overall_score: summary?.overall_score ?? detail.spec?.gap?.overall_score ?? 0,
    updated_at: new Date().toISOString(),
    phases: detail.phases || summary?.phases || [],
  };
  const filtered = index.filter((p) => p.slug !== detail.slug);
  const ok1 = safeStorageSet(`${bucket}.index`, [nextSummary, ...filtered].slice(0, 30));
  const ok2 = safeStorageSet(`${bucket}.detail.${detail.slug}`, detail);
  return ok1 && ok2;
}

export function savePlanToBrowserVault(profileKey, slug, planState) {
  if (!slug) return;
  const bucket = profileBucket(profileKey);
  const existing = safeStorageGet(`${bucket}.detail.${slug}`, null);
  if (existing) {
    existing.plan_state = planState;
    safeStorageSet(`${bucket}.detail.${slug}`, existing);
  }
  safeStorageSet(`${bucket}.plan.${slug}`, planState);
}

export function getPlanFromBrowserVault(profileKey, slug) {
  if (!slug) return null;
  return safeStorageGet(`${profileBucket(profileKey)}.plan.${slug}`, null);
}

export function listBrowserVaultProjects(profileKey) {
  return safeStorageGet(`${profileBucket(profileKey)}.index`, []) || [];
}

export function getBrowserVaultDetail(profileKey, slug) {
  if (!slug) return null;
  return safeStorageGet(`${profileBucket(profileKey)}.detail.${slug}`, null);
}

export function listAllBrowserVaultBundles(profileKey) {
  const idx = listBrowserVaultProjects(profileKey);
  return idx
    .map((summary) => ({
      summary,
      detail: getBrowserVaultDetail(profileKey, summary.slug),
    }))
    .filter((b) => Boolean(b.detail));
}
