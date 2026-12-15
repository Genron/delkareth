const lineEnding = /\r?\n/;
const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/;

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

function* markdownBlocks(body) {
  let lines = [];
  let code = false;
  for (const { line, kind } of markdownLines(body)) {
    if (kind === 'code-start' || kind === 'code-end' || (!code && !line.trim())) {
      if (code || lines.length) yield { lines, code };
      lines = [];
      code = kind === 'code-start';
    } else {
      lines.push(line);
    }
  }
  if (code || lines.length) yield { lines, code };
}

module.exports = { markdownBlocks, markdownLines };
