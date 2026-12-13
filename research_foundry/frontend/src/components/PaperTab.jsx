import React, { useState } from 'react';
import { DownloadSimple, FilePdf, Sparkle } from '@phosphor-icons/react';
import { fileUrl } from '../lib/api';

export function PaperTab({ detail, config, busy, onDraft }) {
  const paper = detail.paper || {};
  const [venue, setVenue] = useState(paper.venue || config.venues[0]?.value || '');
  const [source, setSource] = useState('tex');
  const slug = detail.slug;
  const files = [
    ['has_pdf', 'paper/main.pdf', 'main.pdf'],
    ['has_tex', 'paper/main.tex', 'main.tex'],
    ['has_bib', 'paper/references.bib', 'references.bib'],
    ['has_md', 'paper/PAPER.md', 'PAPER.md'],
  ];
  const hasResults = Boolean(detail.results?.statistical_summary);

  return (
    <div className="stack enter">
      <section className="card stack" style={{ '--i': 0 }}>
        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 className="card-title">Manuscript</h2>
            <p className="small muted" style={{ marginTop: 2 }}>
              {hasResults
                ? 'Includes the latest Phase 5 results. Re-draft after re-running phases.'
                : 'Pre-execution registered report: result cells read [PENDING] until Phase 5 has run.'}
            </p>
          </div>
          <div className="row wrap">
            <label className="sr-only" htmlFor="paper-venue" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Venue template</label>
            <select id="paper-venue" className="select" style={{ width: 'auto', minWidth: 220 }} value={venue} onChange={(e) => setVenue(e.target.value)}>
              {config.venues.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
            </select>
            <button type="button" className="btn primary" aria-disabled={busy} onClick={() => onDraft(venue)}>
              <Sparkle size={15} weight="fill" /> Draft &amp; compile
            </button>
          </div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {files.filter(([k]) => paper[k]).map(([, path, label]) => (
            <a key={path} className="btn sm" href={fileUrl(slug, path, { download: true })}>
              <DownloadSimple size={14} /> {label}
            </a>
          ))}
          {!files.some(([k]) => paper[k]) && <span className="small muted">No files generated yet.</span>}
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card flush" style={{ '--i': 1 }}>
          <div className="inner" style={{ padding: 8 }}>
            {paper.has_pdf ? (
              <iframe className="pdf-frame" title="Compiled paper" src={`${fileUrl(slug, 'paper/main.pdf', { bust: detail._loadedAt })}#view=FitH`} />
            ) : (
              <div className="empty" style={{ height: 600 }}>
                <FilePdf size={32} />
                <h3>No PDF yet</h3>
                <p>Choose a venue and select “Draft &amp; compile”. The first compile can take a minute while LaTeX packages download.</p>
              </div>
            )}
          </div>
        </section>
        <section className="card flush" style={{ '--i': 2 }}>
          <div className="inner" style={{ padding: 8 }}>
            <div className="row" style={{ padding: '4px 4px 10px' }}>
              <div className="seg" role="radiogroup" aria-label="Source file" style={{ gridTemplateColumns: 'repeat(2, auto)' }}>
                <button type="button" role="radio" aria-checked={source === 'tex'} style={{ padding: '0 14px' }} onClick={() => setSource('tex')}>main.tex</button>
                <button type="button" role="radio" aria-checked={source === 'bib'} style={{ padding: '0 14px' }} onClick={() => setSource('bib')}>references.bib</button>
              </div>
            </div>
            <pre className="source mono scroll" style={{ background: 'var(--surface)' }}>
              {(source === 'tex' ? paper.tex_preview : paper.bib_preview) || '% Nothing generated yet.'}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
