import React, { useMemo } from 'react';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}

const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

/** Renders list lines, nesting by indentation so sub-steps stay under their parent. */
function renderList(rows) {
  let html = '';
  const stack = [];
  const open = (tag, marker) => (tag === 'ol' ? `<ol start="${parseInt(marker, 10)}">` : '<ul>');
  rows.forEach(([, space, marker, text]) => {
    const indent = space.length;
    const tag = /\d/.test(marker) ? 'ol' : 'ul';
    while (stack.length && indent < stack[stack.length - 1].indent) html += `</li></${stack.pop().tag}>`;
    const top = stack[stack.length - 1];
    if (!top || indent > top.indent) {
      stack.push({ indent, tag });
      html += open(tag, marker);
    } else {
      html += '</li>';
      if (top.tag !== tag) {
        html += `</${top.tag}>${open(tag, marker)}`;
        top.tag = tag;
      }
    }
    html += `<li>${inline(text)}`;
  });
  while (stack.length) html += `</li></${stack.pop().tag}>`;
  return html;
}

const isTableSep = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/** Small, dependency-free markdown renderer: headings, lists, tables, fenced code, quotes, rules. Output is escaped. */
export function toHtml(md) {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i += 1;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
    } else if (/^#{1,4}\s/.test(line)) {
      const level = line.match(/^#+/)[0].length;
      out.push(`<h${level}>${inline(line.replace(/^#+\s*/, ''))}</h${level}>`);
      i += 1;
    } else if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      out.push('<hr/>');
      i += 1;
    } else if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(
        `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`
      );
    } else if (LIST_ITEM.test(line)) {
      const rows = [];
      while (i < lines.length && LIST_ITEM.test(lines[i])) rows.push(lines[i++].match(LIST_ITEM));
      out.push(renderList(rows));
    } else if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
    } else if (!line.trim()) {
      i += 1;
    } else {
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|>\s?|\s*([-*]|\d+\.)\s+)/.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}

export function Markdown({ text, empty = 'Nothing generated yet.' }) {
  const html = useMemo(() => (text ? toHtml(text) : ''), [text]);
  if (!text) return <p className="md">{empty}</p>;
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}
