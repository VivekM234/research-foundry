import { ensureSchema, getSessionUser, getSql, sendJson } from './_lib/db.mjs';

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);
    const rows = user
      ? await sql`SELECT count(*)::int AS cnt FROM rf_projects WHERE owner_id = ${user.id}::uuid`
      : await sql`SELECT count(*)::int AS cnt FROM rf_projects WHERE owner_id IS NULL`;

    sendJson(res, 200, {
      ok: true,
      cloud: true,
      db_connected: true,
      tectonic: null,
      backends: { neon_postgres: true, vercel_cloud_api: true },
      user,
      project_count: rows[0]?.cnt ?? 0,
    });
  } catch (err) {
    sendJson(res, 200, {
      ok: true,
      cloud: true,
      db_connected: false,
      tectonic: null,
      backends: { vercel_cloud_api: true },
      error: err.message,
    });
  }
}
