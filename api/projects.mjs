import { ensureSchema, getSessionUser, getSql, sendJson } from './_lib/db.mjs';

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);

    const rows = user
      ? await sql`SELECT summary, title, niche, venue, status, overall_score, updated_at, detail->'phases' AS phases FROM rf_projects WHERE owner_id = ${user.id}::uuid ORDER BY updated_at DESC`
      : await sql`SELECT summary, title, niche, venue, status, overall_score, updated_at, detail->'phases' AS phases FROM rf_projects WHERE owner_id IS NULL ORDER BY updated_at DESC`;

    const projects = rows.map((r) => ({
      ...(r.summary || {}),
      title: r.title,
      niche: r.niche,
      venue: r.venue,
      status: r.status,
      overall_score: r.overall_score,
      updated_at: r.updated_at,
      phases: r.phases || r.summary?.phases || [],
    }));
    sendJson(res, 200, projects);
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
}
