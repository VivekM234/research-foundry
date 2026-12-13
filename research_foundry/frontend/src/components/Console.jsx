import React, { useEffect, useRef, useState } from 'react';
import { CaretUp, CaretDown, Copy, StopCircle, Terminal } from '@phosphor-icons/react';
import { formatDuration } from '../lib/api';

/** Docked job console: lives in the layout (never covers content), streams logs, sticks to bottom unless scrolled up. */
export function Console({ status, open, onToggle, onStop, onCopied }) {
  const preRef = useRef(null);
  const stick = useRef(true);
  const [now, setNow] = useState(Date.now());

  const running = Boolean(status?.running);
  const logs = String(status?.logs || '');
  const hasJob = Boolean(status?.action);
  const failed = !running && status?.returncode !== null && status?.returncode !== undefined && status.returncode !== 0;

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    const el = preRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [logs, open]);

  if (!hasJob) return null;

  const elapsed = running && status.started_at ? now / 1000 - status.started_at : status.elapsed;
  const lastLine = logs.trim().split('\n').filter(Boolean).slice(-1)[0] || 'Starting…';

  return (
    <section className="console" aria-label="Job console">
      <div className="row" style={{ paddingRight: 8 }}>
        <button type="button" className="console-bar" onClick={onToggle} aria-expanded={open}>
          <i className={`dot ${running ? 'live' : failed ? 'bad' : 'ok'}`} />
          <Terminal size={16} aria-hidden="true" />
          <b style={{ fontSize: 13 }}>{status.action}</b>
          <span className="console-line">{lastLine}</span>
          <span className={`chip ${running ? '' : failed ? 'bad' : 'ok'}`} role="status">
            {running ? 'Running' : failed ? `Failed (exit ${status.returncode})` : 'Done'}
            <span className="num"> · {formatDuration(elapsed)}</span>
          </span>
          {open ? <CaretDown size={14} /> : <CaretUp size={14} />}
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Copy log"
          title="Copy log"
          onClick={() => navigator.clipboard?.writeText(logs).then(() => onCopied?.())}
        >
          <Copy size={16} />
        </button>
        {running && (
          <button type="button" className="btn danger sm" onClick={onStop}>
            <StopCircle size={15} weight="bold" /> Stop
          </button>
        )}
      </div>
      {open && (
        <pre
          ref={preRef}
          className="console-log scroll"
          tabIndex={0}
          aria-label="Job output"
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
        >
          {status.log_truncated ? '… earlier output trimmed …\n' : ''}
          {logs}
        </pre>
      )}
    </section>
  );
}
