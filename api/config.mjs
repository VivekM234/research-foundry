import { sendJson } from './_lib/db.mjs';
import { loadConfigs } from './_lib/foundry_cloud.mjs';

export default async function handler(_req, res) {
  const { niches, venues } = loadConfigs();
  sendJson(res, 200, {
    niches: Object.entries(niches).map(([value, v]) => ({
      value,
      label: v.label || value,
      default_venue: v.default_venue || 'neurips',
    })),
    venues: Object.entries(venues).map(([value, v]) => ({
      value,
      label: v.label || v.name || value,
    })),
  });
}
