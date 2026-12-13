import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

const COOKIE_NAME = 'rf_session';
let schemaPromise = null;

export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL is not configured on this server.');
  return neon(url);
}

export async function ensureSchema(sql) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS rf_profiles (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          default_niche TEXT NOT NULL DEFAULT 'ai_ml',
          default_venue TEXT NOT NULL DEFAULT 'neurips',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS rf_sessions (
          token TEXT PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES rf_profiles(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_rf_sessions_user ON rf_sessions (user_id, expires_at)`;

      await sql`
        CREATE TABLE IF NOT EXISTS rf_projects (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_id UUID REFERENCES rf_profiles(id) ON DELETE CASCADE,
          slug TEXT NOT NULL,
          title TEXT NOT NULL,
          niche TEXT NOT NULL,
          venue TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'methodology_ready',
          overall_score DOUBLE PRECISION NOT NULL DEFAULT 0,
          summary JSONB NOT NULL DEFAULT '{}'::jsonb,
          detail JSONB NOT NULL DEFAULT '{}'::jsonb,
          plan_state JSONB NOT NULL DEFAULT '{"completed_tasks":[],"notes":"","updated_at":""}'::jsonb,
          run_history JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_rf_projects_owner_slug ON rf_projects (COALESCE(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), slug)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_rf_projects_owner_updated ON rf_projects (owner_id, updated_at DESC)`;

      // Seed public starter showcase projects from demo-snapshot.json if DB has zero public starter rows
      const countRows = await sql`SELECT count(*)::int AS cnt FROM rf_projects WHERE owner_id IS NULL`;
      if ((countRows[0]?.cnt ?? 0) === 0) {
        const snapPath = path.join(process.cwd(), 'research_foundry', 'frontend', 'public', 'demo-snapshot.json');
        if (fs.existsSync(snapPath)) {
          const snap = JSON.parse(fs.readFileSync(snapPath, 'utf-8'));
          const list = snap.projects || [];
          const details = snap.details || {};
          for (const p of list) {
            const detail = details[p.slug] || {};
            const planState = detail.plan_state || { completed_tasks: [], notes: '', updated_at: '' };
            const runHistory = detail.run_history || [];
            await sql`
              INSERT INTO rf_projects (owner_id, slug, title, niche, venue, status, overall_score, summary, detail, plan_state, run_history)
              VALUES (
                NULL,
                ${p.slug},
                ${p.title || p.slug},
                ${p.niche || 'ai_ml'},
                ${p.venue || 'neurips'},
                ${p.status || 'methodology_ready'},
                ${Number(p.overall_score || 0)},
                ${JSON.stringify(p)}::jsonb,
                ${JSON.stringify(detail)}::jsonb,
                ${JSON.stringify(planState)}::jsonb,
                ${JSON.stringify(runHistory)}::jsonb
              )
              ON CONFLICT (COALESCE(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), slug) DO NOTHING
            `;
          }
        }
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, origHex] = String(stored || '').split(':');
  if (!salt || !origHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const orig = Buffer.from(origHex, 'hex');
  if (derived.length !== orig.length) return false;
  return crypto.timingSafeEqual(derived, orig);
}

export function parseCookies(req) {
  const raw = req.headers?.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

export function setSessionCookie(res, req, token, maxAgeSec = 60 * 60 * 24 * 30) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const secure = proto === 'https' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`
  );
}

export function clearSessionCookie(res, req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const secure = proto === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

export async function getSessionUser(req, sql) {
  const cookies = parseCookies(req);
  const bearer = (req.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const token = cookies[COOKIE_NAME] || bearer;
  if (!token) return null;

  const rows = await sql`
    SELECT u.id, u.email, u.display_name, u.default_niche, u.default_venue, u.created_at
    FROM rf_sessions s
    JOIN rf_profiles u ON u.id = s.user_id
    WHERE s.token = ${token} AND s.expires_at > now()
    LIMIT 1
  `;
  return rows[0] || null;
}

export async function createSession(sql, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await sql`
    INSERT INTO rf_sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}::uuid, now() + interval '30 days')
  `;
  return token;
}

export async function cloneStarterProjectsForUser(sql, userId) {
  // Copy starter template projects into a newly registered user's personal workspace so they can edit/save right away
  const existing = await sql`SELECT count(*)::int AS cnt FROM rf_projects WHERE owner_id = ${userId}::uuid`;
  if ((existing[0]?.cnt ?? 0) > 0) return;
  const starters = await sql`SELECT * FROM rf_projects WHERE owner_id IS NULL ORDER BY updated_at DESC LIMIT 2`;
  for (const row of starters) {
    await sql`
      INSERT INTO rf_projects (owner_id, slug, title, niche, venue, status, overall_score, summary, detail, plan_state, run_history)
      VALUES (
        ${userId}::uuid,
        ${row.slug},
        ${row.title},
        ${row.niche},
        ${row.venue},
        ${row.status},
        ${row.overall_score},
        ${JSON.stringify(row.summary || {})}::jsonb,
        ${JSON.stringify(row.detail || {})}::jsonb,
        ${JSON.stringify(row.plan_state || {})}::jsonb,
        ${JSON.stringify(row.run_history || [])}::jsonb
      )
      ON CONFLICT (COALESCE(owner_id, '00000000-0000-0000-0000-000000000000'::uuid), slug) DO NOTHING
    `;
  }
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString('utf-8');
  return raw ? JSON.parse(raw) : {};
}

export function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}
