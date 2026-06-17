function extractorSource() {
  return `
function clean(text) {
  return String(text || '')
    .replace(/\\r\\n/g, '\\n')
    .replace(/以全屏模式打开电子表格/g, '')
    .replace(/Open spreadsheet in full screen/gi, '')
    .replace(/(\\.(?:xlsx|xls|csv))Summary\\b/g, '$1')
    .replace(/[ \\t]+([、，。；：])/g, '$1')
    .replace(/([、，。；：])[ \\t]+/g, '$1')
    .replace(/[ \\t]+$/gm, '')
    .replace(/\\n{3,}/g, '\\n\\n')
    .trim();
}

function escapePipes(text) {
  return String(text || '').replace(/\\|/g, '\\\\|').trim();
}

function inlineText(node) {
  if (!node) return '';
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return '\\n';
  if (tag === 'code' && node.parentElement?.tagName?.toLowerCase() !== 'pre') {
    return '\`' + (node.textContent || '').trim() + '\`';
  }
  if (tag === 'a') {
    const text = joinInlineParts(Array.from(node.childNodes).map(inlineText)).trim() || node.href || '';
    const href = node.href || '';
    return href && !href.startsWith('javascript:') ? '[' + text + '](' + href + ')' : text;
  }
  return joinInlineParts(Array.from(node.childNodes).map(inlineText));
}

function joinInlineParts(parts) {
  let out = '';
  for (const part of parts.filter(Boolean)) {
    if (
      out &&
      !/\\s$/.test(out) &&
      !/^\\s/.test(part) &&
      (out.endsWith('\`') || part.startsWith('\`') || out.endsWith(']') || part.startsWith('['))
    ) {
      out += ' ';
    }
    out += part;
  }
  return out;
}

function tableMarkdown(table) {
  const rows = Array.from(table.querySelectorAll('tr')).map(row =>
    Array.from(row.querySelectorAll('th,td')).map(cell => escapePipes(cell.innerText || cell.textContent || ''))
  ).filter(row => row.length > 0);
  if (!rows.length) return clean(table.innerText);
  const width = Math.max(...rows.map(row => row.length));
  const fill = row => Array.from({ length: width }, (_, i) => row[i] || '');
  const out = [];
  out.push('| ' + fill(rows[0]).join(' | ') + ' |');
  out.push('| ' + Array.from({ length: width }, () => '---').join(' | ') + ' |');
  for (const row of rows.slice(1)) out.push('| ' + fill(row).join(' | ') + ' |');
  return out.join('\\n');
}

function blockMarkdown(node, listDepth) {
  if (!node) return '';
  if (node.nodeType === Node.TEXT_NODE) return clean(node.nodeValue);
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const tag = node.tagName.toLowerCase();
  if (node.getAttribute('aria-hidden') === 'true') return '';
  if (tag === 'button' || tag === 'svg') return '';
  if (tag === 'pre') {
    const code = node.querySelector('code');
    const language = (code?.className || '').match(/language-([\\w-]+)/)?.[1] || '';
    return '\`\`\`' + language + '\\n' + String((code || node).innerText || (code || node).textContent || '').replace(/\\n+$/g, '') + '\\n\`\`\`';
  }
  if (/^h[1-6]$/.test(tag)) return '#'.repeat(Number(tag[1])) + ' ' + clean(inlineText(node));
  if (tag === 'p') return clean(inlineText(node));
  if (tag === 'blockquote') {
    return clean(Array.from(node.childNodes).map(child => blockMarkdown(child, listDepth)).filter(Boolean).join('\\n\\n'))
      .split('\\n').map(line => line ? '> ' + line : '>').join('\\n');
  }
  if (tag === 'ul' || tag === 'ol') {
    const ordered = tag === 'ol';
    return Array.from(node.children).filter(child => child.tagName?.toLowerCase() === 'li').map((li, index) => {
      const marker = ordered ? String(index + 1) + '. ' : '- ';
      const nested = Array.from(li.children).filter(child => ['ul', 'ol'].includes(child.tagName?.toLowerCase()));
      const clone = li.cloneNode(true);
      clone.querySelectorAll(':scope > ul, :scope > ol').forEach(child => child.remove());
      const first = clean(inlineText(clone)).replace(/\\n+/g, ' ');
      const prefix = '   '.repeat(listDepth) + marker;
      const nestedText = nested.map(child => blockMarkdown(child, listDepth + 1)).filter(Boolean).join('\\n');
      return prefix + first + (nestedText ? '\\n' + nestedText : '');
    }).join('\\n');
  }
  if (tag === 'table') return tableMarkdown(node);
  if (tag === 'hr') return '---';
  if (tag === 'img') return '';
  const blocks = Array.from(node.childNodes).map(child => blockMarkdown(child, listDepth)).filter(Boolean);
  if (blocks.length) return blocks.join('\\n\\n');
  return clean(inlineText(node));
}

function markdownFrom(element) {
  return clean(Array.from(element.childNodes).map(child => blockMarkdown(child, 0)).filter(Boolean).join('\\n\\n'));
}

function turnRole(group) {
  const attrRole = group.getAttribute('data-message-author-role') || group.querySelector('[data-message-author-role]')?.getAttribute('data-message-author-role') || '';
  if (attrRole === 'user' || attrRole === 'assistant') return attrRole;
  const heading = group.querySelector('h4,h5,h6')?.textContent || '';
  return /you said|你说|您说/i.test(heading) ? 'user' : 'assistant';
}

function turnText(group) {
  const prose = group.querySelector('.markdown');
  if (prose) return markdownFrom(prose);
  const user = group.querySelector('[data-testid="collapsible-user-message-content"], .whitespace-pre-wrap');
  const text = user?.innerText || group.innerText || '';
  return clean(text.replace(/^You said:?\\s*/i, '').replace(/^你说[:：]?\\s*/, ''));
}

function visibleTurns() {
  let groups = Array.from(document.querySelectorAll('[data-testid^="conversation-turn-"]'));
  if (groups.length === 0) groups = Array.from(document.querySelectorAll('[data-message-author-role]'));
  if (groups.length === 0) groups = Array.from(document.querySelectorAll('main article, article'));
  return groups.map((group, index) => {
    const role = turnRole(group);
    return { index, role, text: turnText(group) };
  }).filter(turn => turn.text);
}

function extractChatGptConversation(turns) {
  return { title: document.title, url: location.href, turns: turns || visibleTurns() };
}
`;
}

function chatGptDomExtractExpression() {
  return `(() => { ${extractorSource()} return JSON.stringify(extractChatGptConversation()); })()`;
}

function chatGptDomExtractAllExpression() {
  return `(async () => {
    ${extractorSource()}
    const scroller = document.scrollingElement || document.body;
    const turns = [];
    const seen = new Set();
    function capture() {
      for (const turn of visibleTurns()) {
        const key = turn.role + '\\n' + turn.text.replace(/\\s+/g, ' ').slice(0, 500);
        if (seen.has(key)) continue;
        seen.add(key);
        turns.push({ ...turn, index: turns.length });
      }
    }
    window.scrollTo(0, 0);
    await new Promise(r => setTimeout(r, 800));
    capture();
    const step = Math.max(500, Math.floor((window.innerHeight || 900) * 0.75));
    let lastHeight = 0;
    for (let pass = 0; pass < 3; pass++) {
      const maxY = Math.max(scroller.scrollHeight, document.body.scrollHeight, document.documentElement.scrollHeight);
      for (let y = 0; y <= maxY + step; y += step) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 220));
        capture();
      }
      if (maxY === lastHeight) break;
      lastHeight = maxY;
    }
    return JSON.stringify(extractChatGptConversation(turns));
  })()`;
}

module.exports = {
  chatGptDomExtractAllExpression,
  chatGptDomExtractExpression
};
