import React, { useMemo } from 'react';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function MarkdownView({ text }) {
  const html = useMemo(() => {
    if (!text) return '<p style="color:#656f86">No document generated yet.</p>';
    let out = escapeHtml(text);
    out = out.replace(
      /```[a-zA-Z]*\n([\s\S]*?)```/g,
      '<pre class="my-4 overflow-x-auto rounded-2xl bg-[#f4f6fb] p-4 font-mono-tech text-xs text-[#0c1322]">$1</pre>'
    );
    out = out.replace(/^### (.*)$/gm, '<h3 class="mt-6 mb-2 font-display text-lg font-bold text-[#0c1322]">$1</h3>');
    out = out.replace(/^## (.*)$/gm, '<h2 class="mt-7 mb-2 font-display text-xl font-bold text-[#0c1322]">$1</h2>');
    out = out.replace(/^# (.*)$/gm, '<h1 class="mt-2 mb-3 font-display text-2xl font-bold text-[#0c1322]">$1</h1>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-[#0c1322]">$1</strong>');
    out = out.replace(
      /`([^`]+)`/g,
      '<code class="rounded-md bg-[#dee8fc] px-1.5 py-0.5 font-mono-tech text-xs text-[#224cb5]">$1</code>'
    );
    out = out.replace(/\n/g, '<br/>');
    return out;
  }, [text]);

  return (
    <div
      className="max-h-[540px] overflow-y-auto rounded-2xl bg-[var(--rf-ice)] p-6 text-sm leading-relaxed text-[var(--rf-ink-2)]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
