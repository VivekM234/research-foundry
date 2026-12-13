import { ensureSchema, getSessionUser, getSql, readJsonBody, sendJson } from './_lib/db.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  try {
    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);
    if (!user) return sendJson(res, 401, { error: 'Sign in first to sync projects to your cloud database.' });

    const body = await readJsonBody(req);
    const items = Array.isArray(body.projects) ? body.projects : body.detail ? [{ detail: body.detail, summary: body.summary }] : [];
    let synced = 0;

    for (const item of items.slice(0, 20)) {
      const detail = item.detail || item;
      const slug = String(detail?.slug || item.slug || '').trim();
      if (!slug) continue;
      const summary = item.summary || {
        slug,
        title: detail.spec?.title || slug,
        niche: detail.spec?.niche || 'ai_ml',
        venue: detail.paper?.venue || detail.spec?.venue || 'neurips',
        status: detail.results?.statistical_summary ? 'results_ready' : 'methodology_ready',
        overall_score: detail.spec?.gap?.overall_score || 0,
        has_pdf: Boolean(detail.paper?.has_pdf),
        has_stats: Boolean(detail.results?.statistical_summary),
        phases: detail.phases || [],
      };
      const planState = detail.plan_state || { completed_tasks: [], notes: '', updated_at: '' };
      const runHistory = detail.run_history || [];

      await sql`
        INSERT INTO rf_projects (owner_id, slug, title, niche, venue, status, overall_score, summary, detail, plan_state, run_history, updated_at)
        VALUES (
          ${user.id}::uuid,
          ${slug},
          ${summary.title || slug},
          ${summary.niche || 'ai_ml'},
          ${summary.venue || 'neurips'},
          ${summary.status || 'methodology_ready'},
          ${Number(summary.overall_score || 0)},
          ${JSON.stringify(summary)}::jsonb,
          ${JSON.stringify(detail)}::jsonb,
          ${JSON.stringify(planState)}::jsonb,
          ${JSON.stringify(runHistory)}::jsonb,
          now()
        )
        ON CONFLICT (COALESCE(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), slug)
        DO UPDATE SET
          title = EXCLUDED.title,
          summary = EXCLUDED.summary,
          detail = EXCLUDED.detail,
          plan_state = EXCLUDED.plan_state,
          run_history = EXCLUDED.run_history,
          updated_at = now()
      `;
      synced += 1;
    }

    return sendJson(res, 200, { ok: true, synced });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
}
