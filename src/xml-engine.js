/**
 * EXML Core Engine
 * Pure ES module for XML tokenization, formatting, minification,
 * validation, AST building, XPath/text querying, and JSON conversion.
 */

export function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Tokenize XML source into syntax-highlighted HTML preserving exact character positions
 * so a transparent <textarea> overlays cleanly on top of the highlighted <pre>.
 */
export function highlightXmlToHtml(source) {
  if (!source) return '';
  const len = source.length;
  let i = 0;
  let out = '';

  const pushSpan = (cls, text) => {
    out += `<span class="tok-${cls}">${escapeHtml(text)}</span>`;
  };

  while (i < len) {
    const ch = source[i];

    if (ch === '<') {
      // Comment <!-- ... -->
      if (source.startsWith('<!--', i)) {
        const end = source.indexOf('-->', i + 4);
        const stop = end === -1 ? len : end + 3;
        pushSpan('comment', source.slice(i, stop));
        i = stop;
        continue;
      }

      // CDATA <![CDATA[ ... ]]>
      if (source.startsWith('<![CDATA[', i)) {
        const end = source.indexOf(']]>', i + 9);
        if (end === -1) {
          pushSpan('cdata', source.slice(i));
          i = len;
        } else {
          pushSpan('punct', '<![CDATA[');
          pushSpan('cdata', source.slice(i + 9, end));
          pushSpan('punct', ']]>');
          i = end + 3;
        }
        continue;
      }

      // Processing Instruction <? ... ?>
      if (source.startsWith('<?', i)) {
        const end = source.indexOf('?>', i + 2);
        const stop = end === -1 ? len : end + 2;
        out += highlightPiOrTag(source.slice(i, stop), true);
        i = stop;
        continue;
      }

      // DOCTYPE <!DOCTYPE ... >
      if (source.slice(i, i + 9).toUpperCase() === '<!DOCTYPE' || source.startsWith('<!', i)) {
        const end = findTagClose(source, i + 2);
        const stop = end === -1 ? len : end + 1;
        pushSpan('doctype', source.slice(i, stop));
        i = stop;
        continue;
      }

      // Regular opening/closing/self-closing tag
      const end = findTagClose(source, i + 1);
      const stop = end === -1 ? len : end + 1;
      out += highlightPiOrTag(source.slice(i, stop), false);
      i = stop;
      continue;
    }

    // Entities &...;
    if (ch === '&') {
      const semi = source.indexOf(';', i + 1);
      if (semi !== -1 && semi - i <= 12 && /^&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][\w.-]*);$/.test(source.slice(i, semi + 1))) {
        pushSpan('entity', source.slice(i, semi + 1));
        i = semi + 1;
        continue;
      }
    }

    // Plain text up to next '<' or '&'
    let next = i + 1;
    while (next < len && source[next] !== '<' && source[next] !== '&') {
      next++;
    }
    out += escapeHtml(source.slice(i, next));
    i = next;
  }

  // Ensure trailing newline renders an extra line cleanly inside <pre>
  if (source.endsWith('\n')) {
    out += ' ';
  }
  return out;
}

function findTagClose(source, start) {
  let quote = null;
  for (let i = start; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (c === quote) quote = null;
    } else {
      if (c === '"' || c === "'") quote = c;
      else if (c === '>') return i;
    }
  }
  return -1;
}

function highlightPiOrTag(tagText, isPi) {
  let out = '';
  let i = 0;
  const len = tagText.length;
  const span = (cls, txt) => `<span class="tok-${cls}">${escapeHtml(txt)}</span>`;

  if (isPi) {
    out += span('pi-punct', tagText.slice(0, 2));
    i = 2;
  } else if (tagText.startsWith('</')) {
    out += span('punct', '</');
    i = 2;
  } else {
    out += span('punct', '<');
    i = 1;
  }

  // Whitespace after <
  const wsStart = i;
  while (i < len && /\s/.test(tagText[i])) i++;
  if (i > wsStart) out += escapeHtml(tagText.slice(wsStart, i));

  // Tag / PI target name
  const nameStart = i;
  while (i < len && !/[\s/>?]/.test(tagText[i])) i++;
  if (i > nameStart) {
    const rawName = tagText.slice(nameStart, i);
    const colonIdx = rawName.indexOf(':');
    if (!isPi && colonIdx > 0) {
      out += span('ns', rawName.slice(0, colonIdx + 1));
      out += span('tag', rawName.slice(colonIdx + 1));
    } else {
      out += span(isPi ? 'pi-name' : 'tag', rawName);
    }
  }

  // Attributes & closing punctuation
  while (i < len) {
    const ch = tagText[i];

    if (isPi && tagText.slice(i) === '?>') {
      out += span('pi-punct', '?>');
      i += 2;
      break;
    }
    if (!isPi && tagText.slice(i) === '/>') {
      out += span('punct', '/>');
      i += 2;
      break;
    }
    if (!isPi && ch === '>' && i === len - 1) {
      out += span('punct', '>');
      i += 1;
      break;
    }

    if (/\s/.test(ch)) {
      const s = i;
      while (i < len && /\s/.test(tagText[i])) i++;
      out += escapeHtml(tagText.slice(s, i));
      continue;
    }

    if (ch === '"' || ch === "'") {
      const q = ch;
      let end = i + 1;
      while (end < len && tagText[end] !== q) end++;
      if (end < len) end++;
      out += span('attr-val', tagText.slice(i, end));
      i = end;
      continue;
    }

    if (ch === '=') {
      out += span('punct', '=');
      i++;
      continue;
    }

    // Attribute name
    const attrStart = i;
    while (i < len && !/[\s=/>?"']/.test(tagText[i])) i++;
    if (i > attrStart) {
      const attrName = tagText.slice(attrStart, i);
      const colonIdx = attrName.indexOf(':');
      if (colonIdx > 0) {
        out += span('ns', attrName.slice(0, colonIdx + 1));
        out += span('attr-name', attrName.slice(colonIdx + 1));
      } else {
        out += span('attr-name', attrName);
      }
    } else {
      out += escapeHtml(tagText[i]);
      i++;
    }
  }

  return out;
}

/**
 * Lightweight token stream used by formatting, minification, and fallback parsing
 * (works identically in browser and Node.js without DOM dependencies).
 */
export function scanXmlTokens(source) {
  const tokens = [];
  const len = source.length;
  let i = 0;
  let line = 1;
  let col = 1;

  const advance = (str) => {
    for (let k = 0; k < str.length; k++) {
      if (str[k] === '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
    }
  };

  while (i < len) {
    const startLine = line;
    const startCol = col;

    if (source[i] === '<') {
      if (source.startsWith('<!--', i)) {
        const end = source.indexOf('-->', i + 4);
        const stop = end === -1 ? len : end + 3;
        const raw = source.slice(i, stop);
        tokens.push({ type: 'comment', raw, line: startLine, col: startCol, closed: end !== -1 });
        advance(raw);
        i = stop;
        continue;
      }

      if (source.startsWith('<![CDATA[', i)) {
        const end = source.indexOf(']]>', i + 9);
        const stop = end === -1 ? len : end + 3;
        const raw = source.slice(i, stop);
        tokens.push({ type: 'cdata', raw, line: startLine, col: startCol, closed: end !== -1 });
        advance(raw);
        i = stop;
        continue;
      }

      if (source.startsWith('<?', i)) {
        const end = source.indexOf('?>', i + 2);
        const stop = end === -1 ? len : end + 2;
        const raw = source.slice(i, stop);
        tokens.push({ type: 'pi', raw, line: startLine, col: startCol, closed: end !== -1 });
        advance(raw);
        i = stop;
        continue;
      }

      if (source.startsWith('<!', i)) {
        const end = findTagClose(source, i + 2);
        const stop = end === -1 ? len : end + 1;
        const raw = source.slice(i, stop);
        tokens.push({ type: 'doctype', raw, line: startLine, col: startCol, closed: end !== -1 });
        advance(raw);
        i = stop;
        continue;
      }

      const end = findTagClose(source, i + 1);
      const stop = end === -1 ? len : end + 1;
      const raw = source.slice(i, stop);
      const isClose = raw.startsWith('</');
      const isSelfClose = !isClose && raw.endsWith('/>');
      const nameMatch = raw.match(/^<\/?\s*([^\s/>]+)/);
      tokens.push({
        type: isClose ? 'closeTag' : isSelfClose ? 'selfTag' : 'openTag',
        name: nameMatch ? nameMatch[1] : '',
        raw,
        line: startLine,
        col: startCol,
        closed: end !== -1,
      });
      advance(raw);
      i = stop;
      continue;
    }

    const nextLt = source.indexOf('<', i);
    const stop = nextLt === -1 ? len : nextLt;
    const raw = source.slice(i, stop);
    tokens.push({ type: 'text', raw, line: startLine, col: startCol });
    advance(raw);
    i = stop;
  }

  return tokens;
}

/**
 * Pretty-print XML with deterministic indentation, preserving inline text-only elements,
 * comments, CDATA blocks, processing instructions, and attribute formatting.
 */
export function formatXml(source, indentSize = 2) {
  const trimmed = source.trim();
  if (!trimmed) return '';

  const tokens = scanXmlTokens(trimmed);
  const indentUnit = ' '.repeat(indentSize);
  const lines = [];
  let depth = 0;

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];

    if (tok.type === 'text') {
      const content = tok.raw.trim();
      if (!content) continue;
      lines.push(`${indentUnit.repeat(depth)}${content}`);
      continue;
    }

    if (tok.type === 'pi' || tok.type === 'doctype' || tok.type === 'comment' || tok.type === 'cdata') {
      lines.push(`${indentUnit.repeat(depth)}${tok.raw.trim()}`);
      continue;
    }

    if (tok.type === 'selfTag') {
      lines.push(`${indentUnit.repeat(depth)}${normalizeTagWhitespace(tok.raw)}`);
      continue;
    }

    if (tok.type === 'openTag') {
      const next = tokens[idx + 1];
      const nextNext = tokens[idx + 2];

      // Compact <tag>short text</tag> on a single line when there are no newlines and text is concise
      if (
        next &&
        next.type === 'text' &&
        nextNext &&
        nextNext.type === 'closeTag' &&
        nextNext.name === tok.name &&
        !next.raw.includes('\n') &&
        next.raw.trim().length <= 80
      ) {
        lines.push(
          `${indentUnit.repeat(depth)}${normalizeTagWhitespace(tok.raw)}${next.raw.trim()}${normalizeTagWhitespace(nextNext.raw)}`
        );
        idx += 2;
        continue;
      }

      // Empty <tag></tag> stays compact
      if (next && next.type === 'closeTag' && next.name === tok.name) {
        lines.push(
          `${indentUnit.repeat(depth)}${normalizeTagWhitespace(tok.raw)}${normalizeTagWhitespace(next.raw)}`
        );
        idx += 1;
        continue;
      }

      lines.push(`${indentUnit.repeat(depth)}${normalizeTagWhitespace(tok.raw)}`);
      depth++;
      continue;
    }

    if (tok.type === 'closeTag') {
      depth = Math.max(0, depth - 1);
      lines.push(`${indentUnit.repeat(depth)}${normalizeTagWhitespace(tok.raw)}`);
    }
  }

  return lines.join('\n');
}

function normalizeTagWhitespace(tagRaw) {
  // Collapse extraneous whitespace inside tag headers while preserving attribute string values
  let out = '';
  let inQuote = null;
  let prevSpace = false;

  for (let i = 0; i < tagRaw.length; i++) {
    const ch = tagRaw[i];
    if (inQuote) {
      out += ch;
      if (ch === inQuote) inQuote = null;
      prevSpace = false;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      out += ch;
      prevSpace = false;
      continue;
    }
    if (/\s/.test(ch)) {
      if (!prevSpace && out.length > 0 && !out.endsWith('<') && !out.endsWith('</')) {
        out += ' ';
        prevSpace = true;
      }
      continue;
    }
    if (ch === '>' && out.endsWith(' ')) {
      out = out.slice(0, -1);
    }
    if (ch === '/' && tagRaw[i + 1] === '>' && out.endsWith(' ')) {
      // Keep clean single space before '/>' only if attributes exist, otherwise none
      if (!/\s/.test(out.trim())) {
        out = out.slice(0, -1);
      }
    }
    out += ch;
    prevSpace = false;
  }
  return out;
}

/**
 * Minify XML by removing inter-element whitespace while keeping text nodes, CDATA, and PIs intact.
 */
export function minifyXml(source) {
  const trimmed = source.trim();
  if (!trimmed) return '';

  const tokens = scanXmlTokens(trimmed);
  let out = '';

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'text') {
      const t = tok.raw.trim();
      if (t) out += t;
    } else if (tok.type === 'comment') {
      // Strip comments in minified output
      continue;
    } else if (tok.type === 'openTag' || tok.type === 'closeTag' || tok.type === 'selfTag') {
      out += normalizeTagWhitespace(tok.raw);
    } else {
      out += tok.raw.trim();
    }
  }
  return out;
}

/**
 * Parse XML into a rich AST + diagnostics object.
 * Uses browser DOMParser when available for strict W3C XML validation,
 * combined with token line tracking so every node knows its source line & XPath.
 */
export function analyzeXml(source) {
  const bytes = new TextEncoder().encode(source).length;
  const lineCount = source ? source.split('\n').length : 0;

  if (!source.trim()) {
    return {
      status: 'empty',
      valid: false,
      error: null,
      ast: null,
      stats: {
        elements: 0,
        attributes: 0,
        textNodes: 0,
        comments: 0,
        maxDepth: 0,
        namespaces: [],
        rootTag: null,
        bytes,
        lines: lineCount,
      },
      previewKind: 'empty',
    };
  }

  // Validate with DOMParser in browser environments
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(source, 'application/xml');
    const parserError = doc.querySelector('parsererror');
    if (parserError) {
      const parsedErr = extractDomParserError(parserError.textContent || '', source);
      return {
        status: 'error',
        valid: false,
        error: parsedErr,
        ast: null,
        stats: {
          elements: 0,
          attributes: 0,
          textNodes: 0,
          comments: 0,
          maxDepth: 0,
          namespaces: [],
          rootTag: null,
          bytes,
          lines: lineCount,
        },
        previewKind: 'error',
      };
    }

    const lineHints = collectOpenTagLines(source);
    const { ast, stats } = buildAstFromDom(doc, lineHints, bytes, lineCount);
    const previewKind = detectPreviewKind(ast, source);
    return {
      status: 'valid',
      valid: true,
      error: null,
      ast,
      stats,
      previewKind,
    };
  }

  // Fallback pure-JS structural validator & AST builder (for Node tests)
  return analyzeXmlPure(source, bytes, lineCount);
}

function collectOpenTagLines(source) {
  const tokens = scanXmlTokens(source);
  const queue = [];
  for (const t of tokens) {
    if (t.type === 'openTag' || t.type === 'selfTag') {
      queue.push({ name: t.name, line: t.line, col: t.col });
    }
  }
  return queue;
}

function extractDomParserError(rawMsg, source) {
  let line = null;
  let col = null;

  // Chrome/Edge format: "error on line 5 at column 12: ..."
  // Firefox format: "XML Parsing Error: ... Line Number 5, Column 12:"
  const lineMatch =
    rawMsg.match(/line\s+(?:number\s+)?(\d+)/i) ||
    rawMsg.match(/row\s+(\d+)/i);
  const colMatch =
    rawMsg.match(/column\s+(\d+)/i) ||
    rawMsg.match(/col\s+(\d+)/i);

  if (lineMatch) line = parseInt(lineMatch[1], 10);
  if (colMatch) col = parseInt(colMatch[1], 10);

  // Clean noisy browser boilerplate from message
  let message = rawMsg
    .replace(/This page contains the following errors:/i, '')
    .replace(/Below is a rendering of the page up to the first error\./i, '')
    .replace(/XML Parsing Error:\s*/i, '')
    .replace(/Location:.*?\n/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!line) {
    const fallback = analyzeXmlPure(source, 0, 0);
    if (fallback.error) {
      line = fallback.error.line;
      col = fallback.error.col;
      if (!message) message = fallback.error.message;
    }
  }

  if (/Unescaped '<' not allowed in attributes values/i.test(message)) {
    message = `${message} — check for an unclosed quote (") or missing "/>" on the previous line`;
  }

  return {
    line: line || 1,
    col: col || 1,
    message: message || 'Malformed XML syntax',
  };
}

function buildAstFromDom(doc, lineHints, bytes, lineCount) {
  let hintIdx = 0;
  let nextId = 1;
  const stats = {
    elements: 0,
    attributes: 0,
    textNodes: 0,
    comments: 0,
    maxDepth: 0,
    namespaces: new Set(),
    rootTag: doc.documentElement ? doc.documentElement.tagName : null,
    bytes,
    lines: lineCount,
  };

  function nextLineFor(tagName) {
    for (let k = hintIdx; k < lineHints.length; k++) {
      if (lineHints[k].name === tagName) {
        hintIdx = k + 1;
        return { line: lineHints[k].line, col: lineHints[k].col };
      }
    }
    return { line: 1, col: 1 };
  }

  function walk(node, depth, parentPath, siblingCounts) {
    if (node.nodeType === 9) {
      // Document root
      const children = [];
      const counts = Object.create(null);
      for (const child of node.childNodes) {
        const mapped = walk(child, 0, '', counts);
        if (mapped) children.push(mapped);
      }
      return {
        id: 'node-0',
        kind: 'document',
        name: '#document',
        path: '/',
        children,
      };
    }

    if (node.nodeType === 1) {
      // Element
      stats.elements++;
      if (depth + 1 > stats.maxDepth) stats.maxDepth = depth + 1;

      const tagName = node.tagName;
      const idxCount = (siblingCounts[tagName] || 0) + 1;
      siblingCounts[tagName] = idxCount;
      const xpath = `${parentPath}/${tagName}[${idxCount}]`;
      const pos = nextLineFor(tagName);

      const attributes = [];
      for (const attr of node.attributes) {
        stats.attributes++;
        if (attr.name === 'xmlns' || attr.name.startsWith('xmlns:')) {
          stats.namespaces.add(attr.value);
        }
        attributes.push({ name: attr.name, value: attr.value });
      }

      const childCounts = Object.create(null);
      const children = [];
      for (const child of node.childNodes) {
        const mapped = walk(child, depth + 1, xpath, childCounts);
        if (mapped) children.push(mapped);
      }

      return {
        id: `node-${nextId++}`,
        kind: 'element',
        name: tagName,
        localName: node.localName || tagName,
        prefix: node.prefix || null,
        namespaceURI: node.namespaceURI || null,
        path: xpath,
        line: pos.line,
        col: pos.col,
        attributes,
        children,
      };
    }

    if (node.nodeType === 3) {
      const trimmed = node.nodeValue.trim();
      if (!trimmed) return null;
      stats.textNodes++;
      return {
        id: `node-${nextId++}`,
        kind: 'text',
        name: '#text',
        value: trimmed,
        rawValue: node.nodeValue,
        path: `${parentPath}/text()`,
      };
    }

    if (node.nodeType === 4) {
      stats.textNodes++;
      return {
        id: `node-${nextId++}`,
        kind: 'cdata',
        name: '#cdata',
        value: node.nodeValue,
        path: `${parentPath}/cdata()`,
      };
    }

    if (node.nodeType === 8) {
      stats.comments++;
      return {
        id: `node-${nextId++}`,
        kind: 'comment',
        name: '#comment',
        value: node.nodeValue.trim(),
        path: `${parentPath}/comment()`,
      };
    }

    if (node.nodeType === 7) {
      return {
        id: `node-${nextId++}`,
        kind: 'pi',
        name: node.target,
        value: node.data,
        path: `/${node.target}`,
      };
    }

    return null;
  }

  const ast = walk(doc, 0, '', Object.create(null));
  stats.namespaces = Array.from(stats.namespaces);
  return { ast, stats };
}

/**
 * Pure-JS XML structural validator & AST builder (runs in Node tests and as fallback).
 */
export function analyzeXmlPure(source, bytes = 0, lineCount = 0) {
  const tokens = scanXmlTokens(source);
  const stack = [];
  let rootCount = 0;
  let nextId = 1;

  const root = {
    id: 'node-0',
    kind: 'document',
    name: '#document',
    path: '/',
    children: [],
  };

  const stats = {
    elements: 0,
    attributes: 0,
    textNodes: 0,
    comments: 0,
    maxDepth: 0,
    namespaces: new Set(),
    rootTag: null,
    bytes: bytes || new TextEncoder().encode(source).length,
    lines: lineCount || source.split('\n').length,
  };

  const errResult = (line, col, message) => ({
    status: 'error',
    valid: false,
    error: { line, col, message },
    ast: null,
    stats: { ...stats, namespaces: Array.from(stats.namespaces) },
    previewKind: 'error',
  });

  const currentParent = () => (stack.length ? stack[stack.length - 1].node : root);

  for (const tok of tokens) {
    if (tok.closed === false) {
      return errResult(tok.line, tok.col, `Unclosed ${tok.type === 'comment' ? 'comment' : 'tag or directive'}`);
    }

    if (tok.type === 'pi') {
      const m = tok.raw.match(/^<\?\s*([^\s?>]+)\s*([\s\S]*?)\?>$/);
      currentParent().children.push({
        id: `node-${nextId++}`,
        kind: 'pi',
        name: m ? m[1] : 'xml',
        value: m ? m[2].trim() : '',
        path: `/${m ? m[1] : 'xml'}`,
      });
      continue;
    }

    if (tok.type === 'comment') {
      stats.comments++;
      currentParent().children.push({
        id: `node-${nextId++}`,
        kind: 'comment',
        name: '#comment',
        value: tok.raw.slice(4, -3).trim(),
        path: `${currentParent().path}/comment()`,
      });
      continue;
    }

    if (tok.type === 'cdata') {
      stats.textNodes++;
      currentParent().children.push({
        id: `node-${nextId++}`,
        kind: 'cdata',
        name: '#cdata',
        value: tok.raw.slice(9, -3),
        path: `${currentParent().path}/cdata()`,
      });
      continue;
    }

    if (tok.type === 'text') {
      const trimmed = tok.raw.trim();
      if (!trimmed) continue;
      if (stack.length === 0) {
        return errResult(tok.line, tok.col, 'Unexpected text content outside root element');
      }
      stats.textNodes++;
      currentParent().children.push({
        id: `node-${nextId++}`,
        kind: 'text',
        name: '#text',
        value: trimmed,
        rawValue: tok.raw,
        path: `${currentParent().path}/text()`,
      });
      continue;
    }

    if (tok.type === 'openTag' || tok.type === 'selfTag') {
      if (!tok.name) {
        return errResult(tok.line, tok.col, 'Missing element tag name');
      }
      if (stack.length === 0) {
        rootCount++;
        if (rootCount > 1) {
          return errResult(tok.line, tok.col, `Extra content at the end of document (multiple root elements: <${tok.name}>)`);
        }
        stats.rootTag = tok.name;
      }

      const parent = currentParent();
      const parentCounts = stack.length ? stack[stack.length - 1].childCounts : Object.create(null);
      const count = (parentCounts[tok.name] || 0) + 1;
      parentCounts[tok.name] = count;
      const basePath = parent.path === '/' ? '' : parent.path;
      const xpath = `${basePath}/${tok.name}[${count}]`;

      const attrs = parseAttributesFromTag(tok.raw);
      for (const a of attrs) {
        stats.attributes++;
        if (a.name === 'xmlns' || a.name.startsWith('xmlns:')) {
          stats.namespaces.add(a.value);
        }
      }

      const colonIdx = tok.name.indexOf(':');
      const node = {
        id: `node-${nextId++}`,
        kind: 'element',
        name: tok.name,
        localName: colonIdx > -1 ? tok.name.slice(colonIdx + 1) : tok.name,
        prefix: colonIdx > -1 ? tok.name.slice(0, colonIdx) : null,
        path: xpath,
        line: tok.line,
        col: tok.col,
        attributes: attrs,
        children: [],
      };

      parent.children.push(node);
      stats.elements++;
      if (stack.length + 1 > stats.maxDepth) stats.maxDepth = stack.length + 1;

      if (tok.type === 'openTag') {
        stack.push({ node, childCounts: Object.create(null) });
      }
      continue;
    }

    if (tok.type === 'closeTag') {
      if (stack.length === 0) {
        return errResult(tok.line, tok.col, `Unexpected closing tag </${tok.name}>`);
      }
      const top = stack.pop();
      if (top.node.name !== tok.name) {
        return errResult(
          tok.line,
          tok.col,
          `Mismatched closing tag </${tok.name}> (expected </${top.node.name}> opened on line ${top.node.line})`
        );
      }
    }
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1].node;
    return errResult(unclosed.line, unclosed.col, `Unclosed element <${unclosed.name}>`);
  }

  if (stats.elements === 0) {
    return errResult(1, 1, 'Document does not contain a root XML element');
  }

  const finalStats = { ...stats, namespaces: Array.from(stats.namespaces) };
  return {
    status: 'valid',
    valid: true,
    error: null,
    ast: root,
    stats: finalStats,
    previewKind: detectPreviewKind(root, source),
  };
}

function parseAttributesFromTag(rawTag) {
  const attrs = [];
  const attrRegex = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  // Start scanning after tag name
  const firstSpace = rawTag.search(/\s/);
  if (firstSpace === -1) return attrs;
  const slice = rawTag.slice(firstSpace);
  let match;
  while ((match = attrRegex.exec(slice)) !== null) {
    attrs.push({ name: match[1], value: match[2] !== undefined ? match[2] : match[3] });
  }
  return attrs;
}

/**
 * Convert parsed AST into clean JSON representation.
 */
export function astToJson(ast) {
  if (!ast) return null;

  function convertElement(node) {
    const obj = {};
    if (node.attributes && node.attributes.length > 0) {
      obj['@attributes'] = {};
      for (const attr of node.attributes) {
        obj['@attributes'][attr.name] = attr.value;
      }
    }

    const elemChildren = [];
    const texts = [];
    const cdatas = [];

    for (const child of node.children || []) {
      if (child.kind === 'element') elemChildren.push(child);
      else if (child.kind === 'text') texts.push(child.value);
      else if (child.kind === 'cdata') cdatas.push(child.value);
    }

    if (elemChildren.length === 0 && (!node.attributes || node.attributes.length === 0) && cdatas.length === 0) {
      return texts.length ? texts.join(' ') : null;
    }

    if (texts.length > 0) {
      obj['#text'] = texts.join(' ');
    }
    if (cdatas.length > 0) {
      obj['#cdata'] = cdatas.length === 1 ? cdatas[0] : cdatas;
    }

    for (const child of elemChildren) {
      const converted = convertElement(child);
      if (Object.prototype.hasOwnProperty.call(obj, child.name)) {
        if (!Array.isArray(obj[child.name])) {
          obj[child.name] = [obj[child.name]];
        }
        obj[child.name].push(converted);
      } else {
        obj[child.name] = converted;
      }
    }

    return obj;
  }

  const rootEl = (ast.children || []).find((c) => c.kind === 'element');
  if (!rootEl) return {};
  return { [rootEl.name]: convertElement(rootEl) };
}

/**
 * Search/filter AST nodes by tag name, attribute name/value, text content, or XPath-like query.
 */
export function queryAstNodes(ast, query) {
  if (!ast) return new Set();
  const q = (query || '').trim();
  if (!q) return new Set();

  const matches = new Set();
  const lower = q.toLowerCase();
  const isPathQuery = q.startsWith('/');

  function visit(node) {
    if (node.kind === 'element') {
      let hit = false;
      if (isPathQuery) {
        const simpleTarget = q.replace(/^\/+/, '').toLowerCase();
        const normalizedPath = node.path.replace(/\[\d+\]/g, '').toLowerCase();
        if (
          normalizedPath === `/${simpleTarget}` ||
          normalizedPath.endsWith(`/${simpleTarget}`) ||
          node.name.toLowerCase() === simpleTarget
        ) {
          hit = true;
        }
      } else {
        if (node.name.toLowerCase().includes(lower)) hit = true;
        if (!hit && node.attributes?.some((a) => a.name.toLowerCase().includes(lower) || a.value.toLowerCase().includes(lower))) {
          hit = true;
        }
      }
      if (hit) matches.add(node.id);
    } else if (!isPathQuery && (node.kind === 'text' || node.kind === 'cdata' || node.kind === 'comment')) {
      if ((node.value || '').toLowerCase().includes(lower)) {
        matches.add(node.id);
      }
    }

    if (node.children) {
      for (const child of node.children) visit(child);
    }
  }

  visit(ast);
  return matches;
}

/**
 * Determine the best live rendered preview mode for the current XML document.
 */
export function detectPreviewKind(ast) {
  if (!ast) return 'empty';
  const rootEl = (ast.children || []).find((c) => c.kind === 'element');
  if (!rootEl) return 'document';

  const name = (rootEl.localName || rootEl.name || '').toLowerCase();
  const xmlns = (rootEl.attributes || []).find((a) => a.name === 'xmlns')?.value || '';

  if (name === 'svg' || xmlns.includes('http://www.w3.org/2000/svg')) {
    return 'svg';
  }
  if (isAndroidVectorRoot(rootEl)) {
    return 'android-vector';
  }
  if (name === 'rss' || name === 'feed') {
    return 'feed';
  }
  if (name === 'plist') {
    return 'plist';
  }
  if (name === 'html' || xmlns.includes('xhtml')) {
    return 'xhtml';
  }
  return 'document';
}

function isAndroidVectorRoot(rootEl) {
  if (!rootEl) return false;
  const name = (rootEl.localName || rootEl.name || '').toLowerCase();
  if (name !== 'vector') return false;
  const attrs = rootEl.attributes || [];
  const hasAndroidNs = attrs.some(
    (a) => a.name.startsWith('xmlns:') && a.value.includes('schemas.android.com/apk/res/android')
  );
  const hasAndroidAttr = attrs.some((a) => a.name.startsWith('android:') || a.name === 'viewportWidth');
  return hasAndroidNs || hasAndroidAttr;
}

/**
 * Convert Android #AARRGGBB / #ARGB / #RRGGBB / #RGB colors to CSS/SVG colors.
 */
export function androidColorToCss(value) {
  if (!value || typeof value !== 'string') return null;
  const v = value.trim();
  if (!v) return null;

  if (v.startsWith('@') || v.startsWith('?')) {
    return { color: '#94A3B8', isResourceRef: true, raw: v };
  }

  if (/^#[0-9a-fA-F]{6}$/.test(v) || /^#[0-9a-fA-F]{3}$/.test(v)) {
    return { color: v, isResourceRef: false, raw: v };
  }

  // #ARGB -> rgba(r, g, b, a)
  if (/^#[0-9a-fA-F]{4}$/.test(v)) {
    const a = parseInt(v[1] + v[1], 16) / 255;
    const r = parseInt(v[2] + v[2], 16);
    const g = parseInt(v[3] + v[3], 16);
    const b = parseInt(v[4] + v[4], 16);
    const color = a >= 1 ? `#${v[2]}${v[2]}${v[3]}${v[3]}${v[4]}${v[4]}` : `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
    return { color, isResourceRef: false, raw: v };
  }

  // #AARRGGBB -> rgba(r, g, b, a)
  if (/^#[0-9a-fA-F]{8}$/.test(v)) {
    const a = parseInt(v.slice(1, 3), 16) / 255;
    const r = parseInt(v.slice(3, 5), 16);
    const g = parseInt(v.slice(5, 7), 16);
    const b = parseInt(v.slice(7, 9), 16);
    const color = a >= 1 ? `#${v.slice(3, 9)}` : `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
    return { color, isResourceRef: false, raw: v };
  }

  return { color: v, isResourceRef: false, raw: v };
}

function getAndroidAttr(node, attrLocalName) {
  const attrs = node?.attributes || [];
  const exact = attrs.find((a) => a.name === `android:${attrLocalName}` || a.name === attrLocalName);
  if (exact) return exact.value;
  const suffix = `:${attrLocalName}`.toLowerCase();
  const byLocal = attrs.find((a) => a.name.toLowerCase().endsWith(suffix) || a.name.toLowerCase() === attrLocalName.toLowerCase());
  return byLocal ? byLocal.value : null;
}

function parseDimNumber(raw, fallback) {
  if (!raw) return fallback;
  const n = parseFloat(String(raw).replace(/(dp|dip|px|sp|pt|in|mm)$/i, '').trim());
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Convert an Android VectorDrawable AST into a standalone SVG string + metadata.
 */
export function androidVectorToSvg(ast) {
  const rootEl = (ast?.children || []).find((c) => c.kind === 'element');
  if (!isAndroidVectorRoot(rootEl)) return null;

  const widthRaw = getAndroidAttr(rootEl, 'width');
  const heightRaw = getAndroidAttr(rootEl, 'height');
  const vwRaw = getAndroidAttr(rootEl, 'viewportWidth');
  const vhRaw = getAndroidAttr(rootEl, 'viewportHeight');
  const rootAlpha = getAndroidAttr(rootEl, 'alpha');

  const viewportWidth = parseDimNumber(vwRaw, parseDimNumber(widthRaw, 24));
  const viewportHeight = parseDimNumber(vhRaw, parseDimNumber(heightRaw, 24));
  const widthNum = parseDimNumber(widthRaw, viewportWidth);
  const heightNum = parseDimNumber(heightRaw, viewportHeight);

  const defs = [];
  const warnings = new Set();
  let pathCount = 0;
  let clipCounter = 0;
  let gradCounter = 0;

  function resolveColorAttr(rawVal, fallback = null) {
    if (!rawVal) return fallback;
    const parsed = androidColorToCss(rawVal);
    if (!parsed) return fallback;
    if (parsed.isResourceRef) warnings.add(`Resolved resource ${parsed.raw} to neutral placeholder`);
    return parsed.color;
  }

  function buildAaptGradient(pathNode, targetAttrName) {
    const aaptAttr = (pathNode.children || []).find(
      (c) =>
        c.kind === 'element' &&
        (c.localName === 'attr' || c.name.endsWith(':attr')) &&
        (c.attributes || []).some((a) => a.name === 'name' && a.value === targetAttrName)
    );
    if (!aaptAttr) return null;

    const gradEl = (aaptAttr.children || []).find((c) => c.kind === 'element' && (c.localName === 'gradient' || c.name === 'gradient'));
    if (!gradEl) return null;

    const gradType = (getAndroidAttr(gradEl, 'type') || 'linear').toLowerCase();
    const gradId = `exml-grad-${++gradCounter}`;

    const items = (gradEl.children || []).filter((c) => c.kind === 'element' && (c.localName === 'item' || c.name === 'item'));
    const stops = [];
    if (items.length > 0) {
      for (const item of items) {
        const offset = getAndroidAttr(item, 'offset') || '0';
        const col = resolveColorAttr(getAndroidAttr(item, 'color'), '#000000');
        stops.push(`<stop offset="${escapeHtml(offset)}" stop-color="${escapeHtml(col)}" />`);
      }
    } else {
      const startColor = resolveColorAttr(getAndroidAttr(gradEl, 'startColor'));
      const centerColor = resolveColorAttr(getAndroidAttr(gradEl, 'centerColor'));
      const endColor = resolveColorAttr(getAndroidAttr(gradEl, 'endColor'));
      if (startColor) stops.push(`<stop offset="0" stop-color="${escapeHtml(startColor)}" />`);
      if (centerColor) stops.push(`<stop offset="0.5" stop-color="${escapeHtml(centerColor)}" />`);
      if (endColor) stops.push(`<stop offset="1" stop-color="${escapeHtml(endColor)}" />`);
    }

    if (gradType === 'radial') {
      const cx = getAndroidAttr(gradEl, 'centerX') || String(viewportWidth / 2);
      const cy = getAndroidAttr(gradEl, 'centerY') || String(viewportHeight / 2);
      const r = getAndroidAttr(gradEl, 'gradientRadius') || String(Math.max(viewportWidth, viewportHeight) / 2);
      defs.push(
        `<radialGradient id="${gradId}" gradientUnits="userSpaceOnUse" cx="${escapeHtml(cx)}" cy="${escapeHtml(cy)}" r="${escapeHtml(r)}">${stops.join('')}</radialGradient>`
      );
    } else {
      const x1 = getAndroidAttr(gradEl, 'startX') || '0';
      const y1 = getAndroidAttr(gradEl, 'startY') || '0';
      const x2 = getAndroidAttr(gradEl, 'endX') || String(viewportWidth);
      const y2 = getAndroidAttr(gradEl, 'endY') || String(viewportHeight);
      defs.push(
        `<linearGradient id="${gradId}" gradientUnits="userSpaceOnUse" x1="${escapeHtml(x1)}" y1="${escapeHtml(y1)}" x2="${escapeHtml(x2)}" y2="${escapeHtml(y2)}">${stops.join('')}</linearGradient>`
      );
    }
    return `url(#${gradId})`;
  }

  function renderChild(node) {
    if (node.kind !== 'element') return '';
    const tag = (node.localName || node.name || '').toLowerCase();

    if (tag === 'path') {
      pathCount++;
      const d = getAndroidAttr(node, 'pathData') || '';
      const aaptFill = buildAaptGradient(node, 'android:fillColor');
      const aaptStroke = buildAaptGradient(node, 'android:strokeColor');

      const fillColor = aaptFill || resolveColorAttr(getAndroidAttr(node, 'fillColor'), 'none');
      const strokeColor = aaptStroke || resolveColorAttr(getAndroidAttr(node, 'strokeColor'), 'none');
      const fillAlpha = getAndroidAttr(node, 'fillAlpha');
      const fillType = getAndroidAttr(node, 'fillType');
      const strokeAlpha = getAndroidAttr(node, 'strokeAlpha');
      const strokeWidth = getAndroidAttr(node, 'strokeWidth');
      const strokeCap = getAndroidAttr(node, 'strokeLineCap');
      const strokeJoin = getAndroidAttr(node, 'strokeLineJoin');
      const strokeMiter = getAndroidAttr(node, 'strokeMiterLimit');
      const name = getAndroidAttr(node, 'name');

      const attrs = [
        name ? `data-name="${escapeHtml(name)}"` : '',
        `d="${escapeHtml(d)}"`,
        `fill="${escapeHtml(fillColor)}"`,
        fillAlpha ? `fill-opacity="${escapeHtml(fillAlpha)}"` : '',
        fillType ? `fill-rule="${fillType.toLowerCase() === 'evenodd' ? 'evenodd' : 'nonzero'}"` : '',
        strokeColor !== 'none' ? `stroke="${escapeHtml(strokeColor)}"` : '',
        strokeAlpha ? `stroke-opacity="${escapeHtml(strokeAlpha)}"` : '',
        strokeWidth ? `stroke-width="${escapeHtml(strokeWidth)}"` : '',
        strokeCap ? `stroke-linecap="${escapeHtml(strokeCap)}"` : '',
        strokeJoin ? `stroke-linejoin="${escapeHtml(strokeJoin)}"` : '',
        strokeMiter ? `stroke-miterlimit="${escapeHtml(strokeMiter)}"` : '',
      ].filter(Boolean);

      return `<path ${attrs.join(' ')} />`;
    }

    if (tag === 'group') {
      const tx = parseFloat(getAndroidAttr(node, 'translateX') || '0') || 0;
      const ty = parseFloat(getAndroidAttr(node, 'translateY') || '0') || 0;
      const px = parseFloat(getAndroidAttr(node, 'pivotX') || '0') || 0;
      const py = parseFloat(getAndroidAttr(node, 'pivotY') || '0') || 0;
      const rot = parseFloat(getAndroidAttr(node, 'rotation') || '0') || 0;
      const sx = parseFloat(getAndroidAttr(node, 'scaleX') ?? '1');
      const sy = parseFloat(getAndroidAttr(node, 'scaleY') ?? '1');

      const transforms = [];
      if (tx !== 0 || ty !== 0) transforms.push(`translate(${tx}, ${ty})`);
      const hasPivot = (px !== 0 || py !== 0) && (rot !== 0 || sx !== 1 || sy !== 1);
      if (hasPivot) transforms.push(`translate(${px}, ${py})`);
      if (rot !== 0) transforms.push(`rotate(${rot})`);
      if (sx !== 1 || sy !== 1) transforms.push(`scale(${Number.isFinite(sx) ? sx : 1}, ${Number.isFinite(sy) ? sy : 1})`);
      if (hasPivot) transforms.push(`translate(${-px}, ${-py})`);

      const clipNodes = [];
      const bodyParts = [];
      for (const child of node.children || []) {
        if (child.kind !== 'element') continue;
        const cTag = (child.localName || child.name || '').toLowerCase();
        if (cTag === 'clip-path') {
          const cd = getAndroidAttr(child, 'pathData');
          if (cd) clipNodes.push(`<path d="${escapeHtml(cd)}" />`);
        } else {
          bodyParts.push(renderChild(child));
        }
      }

      let clipAttr = '';
      if (clipNodes.length > 0) {
        const clipId = `exml-clip-${++clipCounter}`;
        defs.push(`<clipPath id="${clipId}">${clipNodes.join('')}</clipPath>`);
        clipAttr = ` clip-path="url(#${clipId})"`;
      }

      const transformAttr = transforms.length > 0 ? ` transform="${transforms.join(' ')}"` : '';
      const name = getAndroidAttr(node, 'name');
      const nameAttr = name ? ` data-name="${escapeHtml(name)}"` : '';
      return `<g${nameAttr}${transformAttr}${clipAttr}>${bodyParts.join('')}</g>`;
    }

    return '';
  }

  const body = (rootEl.children || []).map(renderChild).filter(Boolean).join('\n  ');
  const defsBlock = defs.length > 0 ? `\n  <defs>${defs.join('')}</defs>` : '';
  const opacityAttr = rootAlpha && parseFloat(rootAlpha) < 1 ? ` opacity="${escapeHtml(rootAlpha)}"` : '';

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewportWidth} ${viewportHeight}" width="${widthNum}" height="${heightNum}"${opacityAttr}>${defsBlock}\n  ${body}\n</svg>`;

  return {
    svgString,
    widthLabel: widthRaw || `${widthNum}`,
    heightLabel: heightRaw || `${heightNum}`,
    viewportWidth,
    viewportHeight,
    pathCount,
    warnings: Array.from(warnings),
  };
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Compute an LCS-based line-by-line diff between two XML strings.
 * Returns { hunks: Array<{ type: 'same' | 'add' | 'del', text, oldLine, newLine }>, added, removed, unchanged }.
 */
export function computeLineDiff(baseText, nextText) {
  const a = (baseText || '').split('\n');
  const b = (nextText || '').split('\n');
  const m = a.length;
  const n = b.length;

  // Guard huge inputs by falling back to simple prefix/suffix alignment
  if (m * n > 250000) {
    const out = [];
    const maxLen = Math.max(m, n);
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (let i = 0; i < maxLen; i++) {
      if (i < m && i < n && a[i] === b[i]) {
        out.push({ type: 'same', text: a[i], oldLine: i + 1, newLine: i + 1 });
        unchanged++;
      } else {
        if (i < m) {
          out.push({ type: 'del', text: a[i], oldLine: i + 1, newLine: null });
          removed++;
        }
        if (i < n) {
          out.push({ type: 'add', text: b[i], oldLine: null, newLine: i + 1 });
          added++;
        }
      }
    }
    return { lines: out, added, removed, unchanged };
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const lines = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({ type: 'same', text: a[i], oldLine: i + 1, newLine: j + 1 });
      unchanged++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'del', text: a[i], oldLine: i + 1, newLine: null });
      removed++;
      i++;
    } else {
      lines.push({ type: 'add', text: b[j], oldLine: null, newLine: j + 1 });
      added++;
      j++;
    }
  }
  while (i < m) {
    lines.push({ type: 'del', text: a[i], oldLine: i + 1, newLine: null });
    removed++;
    i++;
  }
  while (j < n) {
    lines.push({ type: 'add', text: b[j], oldLine: null, newLine: j + 1 });
    added++;
    j++;
  }

  return { lines, added, removed, unchanged };
}

/**
 * Toggle <!-- ... --> XML comment around the current line(s) for Ctrl/Cmd+/.
 */
export function toggleXmlLineComment(source, selStart, selEnd) {
  const lineStart = source.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
  const rawEndIdx = source.indexOf('\n', selEnd);
  const lineEnd = rawEndIdx === -1 ? source.length : rawEndIdx;

  const block = source.slice(lineStart, lineEnd);
  const indentMatch = block.match(/^([ \t]*)/);
  const indent = indentMatch ? indentMatch[1] : '';
  const body = block.slice(indent.length);

  let nextBlock;
  if (body.startsWith('<!--') && body.endsWith('-->')) {
    const inner = body.slice(4, -3).replace(/^ /, '').replace(/ $/, '');
    nextBlock = indent + inner;
  } else {
    nextBlock = `${indent}<!-- ${body} -->`;
  }

  const nextSource = source.slice(0, lineStart) + nextBlock + source.slice(lineEnd);
  const nextPos = lineStart + nextBlock.length;
  return { text: nextSource, selectionStart: lineStart, selectionEnd: nextPos };
}

/**
 * Evaluate full XPath 1.0 expressions in browser environments using document.evaluate.
 */
export function evaluateBrowserXPath(xmlSource, expr) {
  if (typeof DOMParser === 'undefined' || !expr || !xmlSource.trim()) return null;
  try {
    const doc = new DOMParser().parseFromString(xmlSource, 'application/xml');
    if (doc.querySelector('parsererror')) return null;

    const nsResolver = (prefix) => {
      if (!prefix) return null;
      if (prefix === 'android') return 'http://schemas.android.com/apk/res/android';
      if (prefix === 'app') return 'http://schemas.android.com/apk/res-auto';
      if (prefix === 'tools') return 'http://schemas.android.com/tools';
      if (prefix === 'svg') return 'http://www.w3.org/2000/svg';
      return doc.documentElement?.lookupNamespaceURI(prefix) || null;
    };

    const runEval = (queryExpr) => {
      const res = doc.evaluate(queryExpr, doc, nsResolver, XPathResult.ANY_TYPE, null);
      switch (res.resultType) {
        case XPathResult.NUMBER_TYPE:
          return { kind: 'scalar', value: String(res.numberValue), count: res.numberValue };
        case XPathResult.STRING_TYPE:
          return { kind: 'scalar', value: res.stringValue, count: res.stringValue ? 1 : 0 };
        case XPathResult.BOOLEAN_TYPE:
          return { kind: 'scalar', value: String(res.booleanValue), count: res.booleanValue ? 1 : 0 };
        case XPathResult.UNORDERED_NODE_ITERATOR_TYPE:
        case XPathResult.ORDERED_NODE_ITERATOR_TYPE: {
          const items = [];
          let node;
          while ((node = res.iterateNext()) && items.length < 200) {
            items.push({
              nodeType: node.nodeType,
              name: node.nodeName,
              text: (node.textContent || '').trim().slice(0, 120),
            });
          }
          return { kind: 'nodes', items, count: items.length };
        }
        default:
          return null;
      }
    };

    const primary = runEval(expr);

    // If document uses a default xmlns="..." and unprefixed XPath returned 0, rewrite steps to local-name()
    const hasDefaultNs = Boolean(doc.documentElement?.namespaceURI && !doc.documentElement?.prefix);
    if (
      hasDefaultNs &&
      primary &&
      primary.count === 0 &&
      !expr.includes(':') &&
      !expr.includes('local-name(')
    ) {
      const rewritten = expr.replace(/(\/+)(?!@|\*|text\(|node\()([a-zA-Z_][\w.-]*)/g, "$1*[local-name()='$2']");
      if (rewritten !== expr) {
        const fallback = runEval(rewritten);
        if (fallback) return fallback;
      }
    }

    return primary;
  } catch {
    return null;
  }
}
