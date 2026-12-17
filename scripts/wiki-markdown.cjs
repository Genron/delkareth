const lineEnding = /\r?\n/;
const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const heading = /^ {0,3}(#{1,6})[ \t]+(.+?)\s*$/;
const bookmark = /^ {0,3}<!-- anker: ([\p{L}\p{M}\p{N}_-]+) -->\s*$/u;
const divider = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const quote = /^ {0,3}>[ \t]?/;
const listItem = /^([ \t]*)([-+*]|\d{1,9}[.)])[ \t]+(.*)$/;

function* markdownLines(body) {
  let openingFence;
  let inComment = false;
  let offset = 0;
  for (const [index, line] of body.split(lineEnding).entries()) {
    const marker = fence.exec(line);
    let kind = 'text';
    if (openingFence) {
      if (marker && marker[1][0] === openingFence[0] &&
          marker[1].length >= openingFence.length && !marker[2].trim()) {
        openingFence = undefined;
        kind = 'code-end';
      } else {
        kind = 'code';
      }
    } else if (inComment || line.includes('<!--')) {
      inComment = !line.includes('-->');
      kind = 'comment';
    } else if (marker) {
      openingFence = marker[1];
      kind = 'code-start';
    }
    yield { line, kind, offset, number: index + 1 };
    offset += line.length + (body[offset + line.length] === '\r' ? 2 : 1);
  }
}

function blockType(line) {
  if (heading.test(line)) return 'heading';
  if (divider.test(line)) return 'divider';
  if (quote.test(line)) return 'quote';
  if (listItem.test(line)) return 'list';
  return 'text';
}

function tableCells(line) {
  const cells = line.trim().split(/(?<!\\)\|/);
  if (cells[0] === '') cells.shift();
  if (cells.at(-1) === '') cells.pop();
  return cells.map((cell) => cell.trim());
}

function* markdownBlocks(body) {
  const source = [...markdownLines(body)];
  let lines = [];
  let type = 'text';
  for (const [index, { line, kind }] of source.entries()) {
    if (type === 'code' && kind === 'code') {
      lines.push(line);
      continue;
    }
    if (kind === 'code-start' || kind === 'code-end' || !line.trim()) {
      if (type === 'code' || lines.length) yield { lines, type };
      lines = [];
      type = kind === 'code-start' ? 'code' : 'text';
      continue;
    }
    const anchor = kind === 'comment' && bookmark.exec(line)?.[1];
    if (anchor) {
      if (lines.length) yield { lines, type };
      yield { type: 'bookmark', anchor };
      lines = [];
      type = 'text';
      continue;
    }
    const next = source[index + 1];
    let nextType = blockType(line);
    if (nextType === 'text' && line.includes('|')) {
      const separators = next?.kind === 'text' ? tableCells(next.line) : [];
      if (type === 'table' || (separators.length && separators.length === tableCells(line).length &&
          separators.every((cell) => /^:?-+:?$/.test(cell)))) nextType = 'table';
    }
    if (nextType !== type || nextType === 'heading' || nextType === 'divider') {
      if (lines.length) yield { lines, type };
      lines = [];
      type = nextType;
    }
    lines.push(line);
  }
  if (type === 'code' || lines.length) yield { lines, type };
}

function* articleBlocks(body) {
  const used = new Set();
  for (const block of markdownBlocks(body.replace(/^\s*# .*(?:\r?\n|$)/, ''))) {
    if (block.type !== 'heading') {
      yield block;
      continue;
    }
    const [, markers, label] = heading.exec(block.lines[0]);
    const title = label.replace(/[ \t]+#+$/, '');
    const base = title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_\s-]/gu, '').replace(/\s/g, '-');
    let anchor = base;
    for (let suffix = 1; used.has(anchor); suffix++) anchor = base + '-' + suffix;
    used.add(anchor);
    yield { ...block, title, anchor, level: Math.max(2, markers.length) };
  }
}

module.exports = { articleBlocks, heading, listItem, markdownBlocks, markdownLines, quote, tableCells };
