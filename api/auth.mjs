import {
  clearSessionCookie,
  cloneStarterProjectsForUser,
  createSession,
  ensureSchema,
  getSessionUser,
  getSql,
  hashPassword,
  parseCookies,
  readJsonBody,
  sendJson,
  setSessionCookie,
  verifyPassword,
} from './_lib/db.mjs';

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);

    if (req.method === 'GET') {
      const user = await getSessionUser(req, sql);
      return sendJson(res, 200, { ok: true, user });
    }

    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const body = await readJsonBody(req);
    const action = String(body.action || '').trim();

    if (action === 'logout') {
      const token = parseCookies(req).rf_session;
      if (token) {
        await sql`DELETE FROM rf_sessions WHERE token = ${token}`;
      }
      clearSessionCookie(res, req);
      return sendJson(res, 200, { ok: true, user: null });
    }

    if (action === 'register') {
      const email = String(body.email || '').trim().toLowerCase();
      const displayName = String(body.display_name || '').trim() || email.split('@')[0] || 'Researcher';
      const password = String(body.password || '');
      const defaultNiche = String(body.default_niche || 'ai_ml');
      const defaultVenue = String(body.default_venue || 'neurips');

      if (!email || !email.includes('@')) return sendJson(res, 400, { error: 'Valid email is required.' });
      if (password.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });

      const existing = await sql`SELECT id FROM rf_profiles WHERE email = ${email} LIMIT 1`;
      if (existing.length > 0) {
        return sendJson(res, 409, { error: 'An account with this email already exists. Try signing in.' });
      }

      const pwHash = hashPassword(password);
      const inserted = await sql`
        INSERT INTO rf_profiles (email, display_name, password_hash, default_niche, default_venue)
        VALUES (${email}, ${displayName}, ${pwHash}, ${defaultNiche}, ${defaultVenue})
        RETURNING id, email, display_name, default_niche, default_venue, created_at
      `;
      const user = inserted[0];
      await cloneStarterProjectsForUser(sql, user.id);
      const token = await createSession(sql, user.id);
      setSessionCookie(res, req, token);
      return sendJson(res, 200, { ok: true, user });
    }

    if (action === 'login') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!email || !password) return sendJson(res, 400, { error: 'Email and password are required.' });

      const rows = await sql`
        SELECT id, email, display_name, password_hash, default_niche, default_venue, created_at
        FROM rf_profiles
        WHERE email = ${email}
        LIMIT 1
      `;
      const row = rows[0];
      if (!row || !verifyPassword(password, row.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password.' });
      }
      const user = {
        id: row.id,
        email: row.email,
        display_name: row.display_name,
        default_niche: row.default_niche,
        default_venue: row.default_venue,
        created_at: row.created_at,
      };
      const token = await createSession(sql, user.id);
      setSessionCookie(res, req, token);
      return sendJson(res, 200, { ok: true, user });
    }

    if (action === 'profile') {
      const user = await getSessionUser(req, sql);
      if (!user) return sendJson(res, 401, { error: 'Sign in first to update your cloud profile.' });
      const displayName = String(body.display_name || user.display_name).trim();
      const defaultNiche = String(body.default_niche || user.default_niche);
      const defaultVenue = String(body.default_venue || user.default_venue);
      const updated = await sql`
        UPDATE rf_profiles
        SET display_name = ${displayName}, default_niche = ${defaultNiche}, default_venue = ${defaultVenue}, updated_at = now()
        WHERE id = ${user.id}::uuid
        RETURNING id, email, display_name, default_niche, default_venue, created_at
      `;
      return sendJson(res, 200, { ok: true, user: updated[0] });
    }

    return sendJson(res, 400, { error: 'Unknown auth action.' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
}
