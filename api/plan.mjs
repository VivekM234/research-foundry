import { ensureSchema, getSessionUser, getSql, readJsonBody, sendJson } from './_lib/db.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  try {
    const body = await readJsonBody(req);
    const slug = String(body.project || '').trim();
    if (!slug) return sendJson(res, 400, { error: 'Project slug is required.' });

    const planState = {
      completed_tasks: Array.from(new Set((body.completed_tasks || []).map(String).filter(Boolean))).sort(),
      notes: String(body.notes || '').slice(0, 8000),
      updated_at: new Date().toISOString(),
    };

    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);

    if (!user) {
      return sendJson(res, 200, { ok: true, cloud_saved: false, plan_state: planState });
    }

    await sql`
      UPDATE rf_projects
      SET plan_state = ${JSON.stringify(planState)}::jsonb, updated_at = now()
      WHERE owner_id = ${user.id}::uuid AND slug = ${slug}
    `;
    return sendJson(res, 200, { ok: true, cloud_saved: true, plan_state: planState });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
}
