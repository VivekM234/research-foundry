import { ensureSchema, getSessionUser, getSql, sendJson } from './_lib/db.mjs';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const slug = String(url.searchParams.get('slug') || '').trim();
    const rel = String(url.searchParams.get('path') || '').trim();
    const download = url.searchParams.get('download') === '1';
    if (!slug || !rel) return sendJson(res, 400, { error: 'Missing slug or path.' });

    const sql = getSql();
    await ensureSchema(sql);
    const user = await getSessionUser(req, sql);
    const rows = user
      ? await sql`SELECT detail FROM rf_projects WHERE owner_id = ${user.id}::uuid AND slug = ${slug} LIMIT 1`
      : await sql`SELECT detail FROM rf_projects WHERE owner_id IS NULL AND slug = ${slug} LIMIT 1`;

    if (!rows.length) return sendJson(res, 404, { error: 'Project not found.' });
    const d = rows[0].detail || {};

    let content = null;
    if (rel === 'PROJECT_PLAN.md') content = d.project_plan_md || '';
    else if (rel === 'methodology/METHODOLOGY.md') content = d.methodology_md || '';
    else if (rel === 'methodology/AGENT_RUNBOOK.md') content = d.agent_runbook_md || '';
    else if (rel === 'paper/main.tex') content = d.paper?.tex_preview || '';
    else if (rel === 'paper/references.bib') content = d.paper?.bib_preview || '';
    else if (rel === 'paper/PAPER.md') content = d.paper?.paper_md || '';
    else if (rel === 'methodology/methodology_spec.json') content = JSON.stringify(d.spec || {}, null, 2);
    else if (rel === 'literature/gaps.json') content = JSON.stringify({ selected_gap_id: d.selected_gap_id, gaps: d.gaps || [] }, null, 2);
    else if (rel === 'literature/papers.json') content = JSON.stringify(d.literature || {}, null, 2);
    else if (rel === 'datasets/datasets.json') content = JSON.stringify(d.datasets || {}, null, 2);
    else if (rel === 'results/statistical_summary.json') content = JSON.stringify(d.results?.statistical_summary || {}, null, 2);
    else if (rel === 'results/run_history.json') content = JSON.stringify(d.run_history || [], null, 2);

    if (content === null || content === '') {
      return sendJson(res, 404, { error: `File not stored in cloud DB (${rel}). Compile PDF locally via Tectonic if needed.` });
    }

    const name = rel.split('/').pop() || 'download.txt';
    res.statusCode = 200;
    res.setHeader('Content-Type', rel.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8');
    if (download) res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    res.end(content);
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
}
