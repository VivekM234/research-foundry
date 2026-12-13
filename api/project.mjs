import { ensureSchema, getSessionUser, getSql, sendJson } from './_lib/db.mjs';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const slug = String(url.searchParams.get('slug') || '').trim();
    if (!slug) return sendJson(res, 400, { error: 'Missing slug parameter.' });

    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);

    const rows = user
      ? await sql`SELECT detail, plan_state, run_history FROM rf_projects WHERE owner_id = ${user.id}::uuid AND slug = ${slug} LIMIT 1`
      : await sql`SELECT detail, plan_state, run_history FROM rf_projects WHERE owner_id IS NULL AND slug = ${slug} LIMIT 1`;

    if (!rows.length) {
      return sendJson(res, 404, { error: `Unknown project: ${slug}` });
    }
    const row = rows[0];
    sendJson(res, 200, {
      ...(row.detail || {}),
      slug,
      plan_state: row.plan_state || { completed_tasks: [], notes: '', updated_at: '' },
      run_history: row.run_history || [],
    });
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
}
