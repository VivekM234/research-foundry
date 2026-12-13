import { ensureSchema, getSessionUser, getSql, readJsonBody, sendJson } from './_lib/db.mjs';
import {
  createCloudProjectFromHunt,
  huntDatasetsCloud,
  rebuildCloudMethodologyOrPaper,
  runCloudPhases,
} from './_lib/foundry_cloud.mjs';

async function upsertCloudProject(sql, ownerId, summary, detail, planState, runHistory) {
  await sql`
    INSERT INTO rf_projects (owner_id, slug, title, niche, venue, status, overall_score, summary, detail, plan_state, run_history, updated_at)
    VALUES (
      ${ownerId}::uuid,
      ${summary.slug},
      ${summary.title},
      ${summary.niche},
      ${summary.venue},
      ${summary.status},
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
      venue = EXCLUDED.venue,
      status = EXCLUDED.status,
      overall_score = EXCLUDED.overall_score,
      summary = EXCLUDED.summary,
      detail = EXCLUDED.detail,
      plan_state = EXCLUDED.plan_state,
      run_history = EXCLUDED.run_history,
      updated_at = now()
  `;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  const t0 = Date.now();
  try {
    const body = await readJsonBody(req);
    const action = String(body.action || '').trim();
    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);

    if (action === 'check-env') {
      return sendJson(res, 200, {
        ok: true,
        synchronous: true,
        action,
        elapsed: (Date.now() - t0) / 1000,
        message: 'Vercel Cloud API & Neon Postgres are connected.',
        result: { cloud: true, db_connected: true, tectonic: false },
      });
    }

    if (action === 'hunt-datasets') {
      const ds = await huntDatasetsCloud(String(body.query || body.topic || ''), String(body.niche || 'ai_ml'));
      return sendJson(res, 200, {
        ok: true,
        synchronous: true,
        action,
        elapsed: (Date.now() - t0) / 1000,
        datasets: ds,
      });
    }

    if (action === 'hunt-niche' || action === 'hunt-paper') {
      const topic = String(body.topic || '').trim();
      const paper = String(body.paper || '').trim();
      if (action === 'hunt-niche' && !topic) return sendJson(res, 400, { error: 'Enter a topic first.' });
      if (action === 'hunt-paper' && !paper) return sendJson(res, 400, { error: 'Enter a paper reference first.' });

      const bundle = await createCloudProjectFromHunt({
        action,
        topic,
        paper,
        niche: String(body.niche || 'ai_ml'),
        venue: String(body.venue || ''),
      });

      if (user) {
        await upsertCloudProject(sql, user.id, bundle.summary, bundle.detail, bundle.plan_state, bundle.run_history);
      }

      return sendJson(res, 200, {
        ok: true,
        synchronous: true,
        cloud_saved: Boolean(user),
        action,
        elapsed: (Date.now() - t0) / 1000,
        project_slug: bundle.summary.slug,
        summary: bundle.summary,
        detail: bundle.detail,
      });
    }

    // Actions on an existing project
    const slug = String(body.project || '').trim();
    if (!slug) return sendJson(res, 400, { error: 'Project slug is required.' });

    let existingRow = null;
    if (user) {
      const rows = await sql`SELECT * FROM rf_projects WHERE owner_id = ${user.id}::uuid AND slug = ${slug} LIMIT 1`;
      existingRow = rows[0] || null;
    }
    if (!existingRow) {
      const rows = await sql`SELECT * FROM rf_projects WHERE owner_id IS NULL AND slug = ${slug} LIMIT 1`;
      existingRow = rows[0] || null;
    }

    const baseDetail = body.client_detail || existingRow?.detail;
    if (!baseDetail) return sendJson(res, 404, { error: `Unknown project: ${slug}` });

    let nextDetail = baseDetail;
    let headline = action;

    if (action === 'design-methodology' || action === 'draft-paper') {
      nextDetail = rebuildCloudMethodologyOrPaper(baseDetail, {
        gapIndex: body.gap_index !== undefined ? Number(body.gap_index) : null,
        venue: body.venue ? String(body.venue) : null,
      });
      headline =
        action === 'design-methodology'
          ? `Activated ${nextDetail.selected_gap_id}`
          : `Re-drafted manuscript (${nextDetail.paper?.venue || 'neurips'})`;
    } else if (action === 'run-phase' || action === 'run-all' || action === 'stats-eval') {
      const ph = action === 'stats-eval' ? 5 : action === 'run-phase' ? Number(body.phase ?? 0) : null;
      const runOut = runCloudPhases(baseDetail, {
        phase: ph,
        skipCompleted: body.skip_completed !== false,
        venue: body.venue ? String(body.venue) : null,
      });
      nextDetail = runOut.detail;
      headline =
        ph !== null
          ? `Phase ${ph} verified in cloud`
          : `6-phase verification complete (skipped cached: ${runOut.skipped.length})`;
    } else {
      return sendJson(res, 400, { error: `Unsupported cloud action: ${action}` });
    }

    const runEntry = {
      id: `run-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action,
      ok: true,
      elapsed: (Date.now() - t0) / 1000,
      headline,
      summary: { phase: body.phase, venue: nextDetail.paper?.venue },
      log_file: '',
    };

    const nextHistory = [runEntry, ...(existingRow?.run_history || nextDetail.run_history || [])].slice(0, 50);
    nextDetail.run_history = nextHistory;
    const planState = existingRow?.plan_state || nextDetail.plan_state || { completed_tasks: [], notes: '', updated_at: '' };
    const nextSummary = {
      ...(existingRow?.summary || {}),
      slug,
      title: nextDetail.spec?.title || existingRow?.title || slug,
      niche: nextDetail.spec?.niche || existingRow?.niche || 'ai_ml',
      venue: nextDetail.paper?.venue || existingRow?.venue || 'neurips',
      status: nextDetail.results?.statistical_summary ? 'results_ready' : 'methodology_ready',
      overall_score: nextDetail.spec?.gap?.overall_score || existingRow?.overall_score || 0,
      has_pdf: Boolean(nextDetail.paper?.has_pdf),
      has_stats: Boolean(nextDetail.results?.statistical_summary),
      updated_at: new Date().toISOString(),
      phases: nextDetail.phases || [],
    };

    if (user) {
      await upsertCloudProject(sql, user.id, nextSummary, nextDetail, planState, nextHistory);
    }

    return sendJson(res, 200, {
      ok: true,
      synchronous: true,
      cloud_saved: Boolean(user),
      action,
      elapsed: (Date.now() - t0) / 1000,
      project_slug: slug,
      summary: nextSummary,
      detail: nextDetail,
    });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
}
