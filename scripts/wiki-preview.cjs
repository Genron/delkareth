const fs = require('node:fs');
const path = require('node:path');
const { createAtlas, designAssets, markerTypes } = require('./wiki-atlas.cjs');
const { articleBlocks, heading, listItem, markdownBlocks, quote, tableCells } = require('./wiki-markdown.cjs');
const { collectThreadTracks, renderThreads } = require('./wiki-threads.cjs');
const { wikiIcon } = require('./wiki-icons.cjs');

const escape = (value) => String(value).replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const wikiLinkAttributes = (file) => ' data-wiki-file="' + escape(file) + '"';

const imageTypes = new Map([
  ['.jpeg', 'image/jpeg'], ['.jpg', 'image/jpeg'], ['.png', 'image/png'], ['.webp', 'image/webp'],
]);
const calloutLabels = {
  note: 'Hinweis', tip: 'Tipp', important: 'Wichtig', warning: 'Warnung', caution: 'Achtung',
};

function wikiImage(root, article, destination) {
  if (!destination || /^(?:[\w+.-]+:|[\\/#])/.test(destination)) return null;
  const name = decodeURIComponent(destination.split(/[?#]/)[0].replace(/\\(.)/g, '$1'));
  const type = imageTypes.get(path.extname(name).toLowerCase());
  if (!type) return null;
  const candidate = path.resolve(root, path.dirname(article), name);
  if (!candidate.startsWith(root + path.sep) || !fs.existsSync(candidate)) return null;
  const file = fs.realpathSync(candidate);
  if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) return null;
  return 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
}

function inlineRenderer(article, { inlineToken, localTarget, sceneFragment, articleUrl, localImage, atlasRoute }) {
  const formatText = (value) => escape(value)
    .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/(?<![\p{L}\p{N}_])__([^_]+)__(?![\p{L}\p{N}_])/gu, '<strong>$1</strong>')
    .replace(/(?<![\p{L}\p{N}_])_([^_]+)_(?![\p{L}\p{N}_])/gu, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return function inline(value, plain = false) {
    let result = '';
    let cursor = 0;
    for (const match of value.matchAll(inlineToken)) {
      result += formatText(value.slice(cursor, match.index));
      const destination = match[1] ?? match[2];
      const file = destination && localTarget(article.file, destination);
      const scene = file && sceneFragment(file, destination);
      const url = file ? articleUrl(file) + (scene ? '#' + encodeURIComponent(scene) : '') :
        destination && (/^https?:\/\//i.test(destination) || atlasRoute(destination)) ? destination : null;
      const attributes = file && !scene ? wikiLinkAttributes(file) : '';
      const isImage = match[0].startsWith('![');
      const image = isImage && !url && localImage(article.file, destination);
      if (plain && destination) {
        result += formatText(match[0].slice(isImage ? 2 : 1, match[0].indexOf('](')));
      } else if (image) {
        const alt = match[0].slice(2, match[0].indexOf(']('));
        result += '<img src="' + escape(image) + '" alt="' + escape(alt) + '">';
      } else if (url && !isImage) {
        const label = match[0].slice(1, match[0].indexOf(']('));
        result += '<a href="' + escape(url) + '"' + attributes + '>' +
          formatText(label) + '</a>';
      } else if (url) {
        result += '<a href="' + escape(url) + '"' + attributes + '>' +
          escape(match[0].slice(2, match[0].indexOf('](')) || 'Bild öffnen') + '</a>';
      } else if (match[0].startsWith('`')) {
        result += '<code>' + escape(match[0].replace(/^`+|`+$/g, '')) + '</code>';
      } else if (/^\\[!-/:-@\[-`{-~]$/.test(match[0])) {
        result += escape(match[0].slice(1));
      } else {
        result += formatText(match[0]);
      }
      cursor = match.index + match[0].length;
    }
    return result + formatText(value.slice(cursor));
  };
}

function renderBody(article, helpers, lead = false) {
  const { sceneArcs, arcLink } = helpers;
  const inline = inlineRenderer(article, helpers);
  if (lead === 'summary') {
    const paragraph = [...articleBlocks(article.body)].find(({ type }) => type === 'text');
    return paragraph ? inline(paragraph.lines.join(' '), true) : '';
  }
  const body = article.body.replace(/^\s*# .*(?:\r?\n|$)/, '');
  if (lead) {
    let firstLine = body.trim().split(/\r?\n/, 1)[0];
    if (heading.test(firstLine)) {
      firstLine = [...articleBlocks(article.body)].find(({ type }) => type === 'text')?.lines[0];
    }
    return firstLine ? '<p class="register-excerpt">' + inline(firstLine) + '</p>' : '';
  }
  function renderList(lines) {
    const items = lines.map((line) => {
      const [, indent, marker, text] = listItem.exec(line);
      return { depth: indent.replace(/\t/g, '    ').length, start: parseInt(marker, 10) || 0, ordered: /^\d/.test(marker), text };
    });
    let index = 0;
    function group({ depth, ordered, start }) {
      const tag = ordered ? 'ol' : 'ul';
      let result = '<' + tag + (ordered && start !== 1 ? ' start="' + start + '"' : '') + '>';
      while (items[index]?.depth === depth && items[index].ordered === ordered) {
        const { text } = items[index++];
        const task = /^\[([ xX])\](?:\s+|$)(.*)$/.exec(text);
        result += task ? '<li class="markdown-task"><input type="checkbox" disabled aria-label="' +
          (task[1] === ' ' ? 'Offen' : 'Erledigt') + '"' + (task[1] === ' ' ? '' : ' checked') + '> ' + inline(task[2]) :
          '<li>' + inline(text);
        while (items[index]?.depth > depth) result += group(items[index]);
        result += '</li>';
      }
      return result + '</' + tag + '>';
    }
    let result = '';
    while (index < items.length) result += group(items[index]);
    return result;
  }

  function renderTable(lines) {
    const [header, separators, ...rows] = lines.map(tableCells);
    const alignments = separators.map((cell) => cell.endsWith(':') ?
      (cell.startsWith(':') ? 'center' : 'right') : '');
    const cells = (row, tag) => header.map((_, index) => '<' + tag +
      (tag === 'th' ? ' scope="col"' : '') +
      (alignments[index] ? ' class="align-' + alignments[index] + '"' : '') + '>' +
      inline(row[index] ?? '') + '</' + tag + '>').join('');
    return '<div class="markdown-table" tabindex="0" role="region" aria-label="Tabelle"><table><thead><tr>' +
      cells(header, 'th') + '</tr></thead><tbody>' +
      rows.map((row) => '<tr>' + cells(row, 'td') + '</tr>').join('') + '</tbody></table></div>';
  }

  function renderBlocks(blocks) {
    return Array.from(blocks, ({ lines, type, anchor, title, level }) => {
      if (type === 'code') return '<pre><code>' + escape(lines.join('\n')) + '</code></pre>';
      if (type === 'bookmark') return article.type === 'session' ? '<span data-bookmark="' + escape(anchor) + '"></span>' : '';
      if (type === 'divider') return '<hr>';
      if (type === 'list') return renderList(lines);
      if (type === 'table') return renderTable(lines);
      if (type === 'heading') {
        const [, markers, label] = heading.exec(lines[0]);
        const tag = 'h' + (level ?? Math.max(2, markers.length));
        const attributes = anchor && article.type === 'session' ? ' data-scene="' + escape(anchor) + '" tabindex="-1"' : '';
        const arcs = sceneArcs.get(article.file)?.get(anchor);
        return '<' + tag + attributes + '>' + inline(title ?? label.replace(/[ \t]+#+$/, '')) + '</' + tag + '>' +
          (arcs?.size ? '<p class="scene-arcs">' + (arcs.size === 1 ? 'Handlungsstrang' : 'Handlungsstränge') +
            ' · ' + [...arcs].map(arcLink).join(' · ') + '</p>' : '');
      }
      if (type === 'quote') {
        const [first, ...rest] = lines.map((line) => line.replace(quote, ''));
        const callout = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(first);
        if (callout) {
          const kind = callout[1].toLowerCase();
          return '<aside class="markdown-callout callout-' + kind + '" aria-label="' + calloutLabels[kind] +
            '"><p class="callout-label">' + calloutLabels[kind] + '</p>' +
            renderBlocks(markdownBlocks(rest.join('\n'))) + '</aside>';
        }
        return '<blockquote>' + renderBlocks(markdownBlocks([first, ...rest].join('\n'))) + '</blockquote>';
      }
      return '<p>' + lines.map((line) => inline(line.trimEnd())).join('<br>') + '</p>';
    }).join('\n');
  }
  return renderBlocks(articleBlocks(article.body));
}

const captions = {
  gebiet: 'Reich', ort: 'Schauplatz', person: 'Person', organisation: 'Organisation',
  ereignis: 'Ereignis', handlungsstrang: 'Handlungsstrang', gegenstand: 'Gegenstand', kreatur: 'Kreatur',
  uebersicht: 'Übersicht', karte: 'Karte', artikel: 'Wiki', recap: 'Recap',
};
const subtypeCaptions = { dorf: 'Dorf', wald: 'Wald', kontinent: 'Kontinent', spielercharakter: 'Spielercharakter' };
const dateFormat = new Intl.DateTimeFormat('de-CH', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const chapterLabel = (article) => 'Session ' + article.session + ' · ' + article.title;

function indexReferences(articles, ids, links, suggestions) {
  const backlinks = new Map();
  const relations = new Map();
  const pending = new Map();
  function add(map, file, item) {
    if (!map.has(file)) map.set(file, []);
    map.get(file).push(item);
  }
  for (const [file, targets] of links) {
    for (const target of new Set(targets)) add(backlinks, target, articles.get(file));
  }
  for (const source of ids.values()) {
    const parent = ids.get(source.meta.uebergeordnet);
    if (parent) {
      add(relations, source.file, { label: 'Übergeordnet', target: parent });
      add(relations, parent.file, { label: 'Enthält', target: source });
    }
    for (const relation of source.meta.beziehungen ?? []) {
      const target = ids.get(relation.ziel);
      const evidence = ids.get(relation.quelle);
      add(relations, source.file, { label: relation.bezeichnung, target, evidence });
      if (relation.umgekehrt) {
        add(relations, target.file, { label: relation.umgekehrt, target: source, evidence });
      }
    }
  }
  for (const item of suggestions) {
    add(pending, item.file, { ...item, targets: item.targets.map((id) => ids.get(id)) });
  }
  return { backlinks, relations, pending };
}

function preparePreview(articles, ids, links, suggestions, isReferenceEntry, arcStages, sceneArcs, threadMoments) {
  const { backlinks, relations, pending } = indexReferences(articles, ids, links, suggestions);
  const atlas = createAtlas(ids, relations, escape);
  const sessions = [...articles.values()].filter(({ session }) => session !== null)
    .sort((a, b) => a.session - b.session);
  const sessionIndices = new Map(sessions.map(({ file }, index) => [file, index]));
  const register = [...ids.values()].filter((article) => article.type !== 'session' && isReferenceEntry(article))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  const arcs = register.filter(({ type }) => type === 'handlungsstrang');
  const stageMemberships = new Map();
  const sessionArcs = new Map();
  const sourceSessions = (article) => (article.meta.quellen ?? [])
    .map(({ ziel }) => ids.get(ziel))
    .map((source) => source?.type === 'recap' ? ids.get(source.meta.hauptartikel) : source)
    .filter((source) => source?.type === 'session');
  for (const arc of arcs) {
    const stages = arcStages.get(arc.file).map((file) => articles.get(file));
    for (const [index, stage] of stages.entries()) {
      if (!stageMemberships.has(stage.file)) stageMemberships.set(stage.file, []);
      stageMemberships.get(stage.file).push({ arc, previous: stages[index - 1], next: stages[index + 1] });
    }
    for (const session of new Set([...sourceSessions(arc), ...stages.flatMap(sourceSessions)])) {
      if (!sessionArcs.has(session.file)) sessionArcs.set(session.file, []);
      sessionArcs.get(session.file).push(arc);
    }
  }
  const chapterPlaces = {};
  for (const session of sessions) {
    for (const id of session.meta.schauplaetze ?? []) {
      const { file, title } = ids.get(id);
      const href = atlas?.entryTargets.get(file);
      if (href) {
        chapterPlaces[session.file] = { title, href };
        break;
      }
    }
  }
  const pages = [...articles.values()].map((article) => {
    const { file, meta, type, id } = article;
    const { untertyp, spieldatum, hauptartikel, recap, schauplaetze = [], quellen = [] } = meta;
    const incoming = backlinks.get(file) ?? [];
    const chapterArcs = new Set(sessionArcs.get(file));
    for (const events of threadMoments.get(file) ?? []) {
      for (const { strands } of events) for (const id of strands) chapterArcs.add(ids.get(id));
    }
    for (const arcs of sceneArcs.get(file)?.values() ?? []) {
      for (const arc of arcs) chapterArcs.add(arc);
    }
    const index = sessionIndices.get(file);
    const chapter = index === undefined ? null : { previous: sessions[index - 1], next: sessions[index + 1] };
    const parent = ids.get(meta.uebergeordnet)?.title;
    const typeCaption = Object.hasOwn(subtypeCaptions, untertyp) ? subtypeCaptions[untertyp] : captions[type];
    return {
      article, chapter,
      caption: chapter ? 'Session ' + article.session : [typeCaption, parent].filter(Boolean).join(' · '),
      date: spieldatum && dateFormat.format(new Date(spieldatum + 'T00:00:00Z')),
      places: schauplaetze.map((id) => ids.get(id).title),
      place: chapterPlaces[file],
      people: chapter ? [...new Set(links.get(file))].map((target) => articles.get(target))
        .filter((target) => target?.type === 'person') : [],
      mainArticle: ids.get(hauptartikel),
      recap: ids.get(recap),
      sources: quellen.map(({ ziel, text }) => ({ target: ids.get(ziel), text })),
      stages: (arcStages.get(file) ?? []).map((target) => articles.get(target)),
      stageMemberships: stageMemberships.get(file) ?? [],
      sessionArcs: [...chapterArcs].sort((a, b) =>
        (a.meta.erstellt_am ?? '9999-99-99').localeCompare(b.meta.erstellt_am ?? '9999-99-99') ||
        a.title.localeCompare(b.title, 'de')),
      chapterLinks: incoming.filter(({ session }) => session !== null).sort((a, b) => a.session - b.session),
      otherLinks: incoming.filter((source) => source.session === null && !chapterArcs.has(source)),
      pending: pending.get(file) ?? [],
      relations: relations.get(file) ?? [],
      drill: atlas?.drillTargets[id],
      atlasTarget: atlas?.entryTargets.get(file),
      canEditPosition: Boolean(atlas && markerTypes.has(type)),
    };
  });

  const fallback = sessions[0]?.file ?? ids.get('wiki-index')?.file ?? articles.keys().next().value;
  const clientModel = {
    home: atlas ? atlas.initialHref.slice(1) : fallback, fallback,
    routes: atlas?.routes ?? {}, levels: atlas?.levels ?? [], drill: atlas?.drillTargets ?? {},
    atlasTargets: atlas ? Object.fromEntries(atlas.entryTargets) : {},
    chapterPlaces,
  };
  return { atlas, sessions, register, pages, clientModel };
}

function renderSection(title, items, chapterOnly = false, list = 'ul') {
  if (!items.length) return '';
  return '<section class="register-block' + (chapterOnly ? ' chapter-only' : '') +
    '"><h2 class="small-title">' + title + '</h2><' + list + '>' +
    items.map((item) => '<li>' + item + '</li>').join('') + '</' + list + '></section>';
}

function renderDirectory({ folders, files }, link) {
  const groups = [['Ordner', folders], ['Dateien', files]];
  const sections = groups.filter(([, items]) => items.length).map(([heading, items]) =>
    '<section class="directory-group"><h2>' + heading + '</h2><ul>' +
    items.map(({ name, title, target }) => {
      const entry = target ? link({ file: target }, title ?? name) : escape(name);
      const filename = title && title !== name ? '<small>' + escape(name) + '</small>' : '';
      return '<li>' + entry + filename + '</li>';
    }).join('') + '</ul></section>');
  return sections.join('') || '<p>Dieser Ordner ist leer.</p>';
}

function renderArticle(page, { articleUrl, editorial, bodyHelpers, link, readingLink, articleDestinations }) {
  const {
    article, chapter, caption, date, places, place, people, mainArticle, recap, sources,
    stages, stageMemberships,
    chapterLinks, otherLinks, pending, relations, drill, atlasTarget, canEditPosition,
  } = page;
  const { tags = [], portraet, karte } = article.meta;
  const portrait = portraet && bodyHelpers.localImage(article.file, portraet);
  const placeLink = place ? '<a class="paper-link" href="' + escape(place.href) + '">' +
    escape(place.title) + ' im Atlas ↗</a>' : '';
  const details = !(portrait || tags.length || date || mainArticle || recap || places.length || people.length) ? '' :
    '<section class="chapter-only article-details" aria-label="Eintragsinfos">' +
    (chapter ? '<h2 class="entry-details-title">Zur Session</h2>' : '') +
    (portrait ? '<img src="' + escape(portrait) + '" alt="' + escape('Porträt von ' + article.title) + '">' : '') +
    (tags.length ? '<div class="entry-fact"><h3 class="small-title">Tags</h3><p>' +
      tags.map(escape).join(' · ') + '</p></div>' : '') +
    (date ? '<div class="entry-fact"><h3 class="small-title">Spieldatum</h3><p>' + escape(date) + '</p></div>' : '') +
    (recap ? '<div class="article-actions">' + link(recap, 'Recap lesen') + '</div>' : '') +
    (mainArticle ? '<div class="entry-fact"><h3 class="small-title">Hauptartikel</h3><p>' + link(mainArticle) + '</p></div>' : '') +
    (places.length ? '<div class="entry-fact"><h3 class="small-title">' +
      (places.length === 1 ? 'Schauplatz' : 'Schauplätze') + '</h3><p>' + escape(places.join(' · ')) + '</p></div>' : '') +
    (placeLink ? '<div class="article-actions chapter-place">' + placeLink + '</div>' : '') +
    renderSection('Personen', people.map((person) => link(person))) + '</section>';
  const pager = !chapter ? '' : '<nav class="chapter-nav" aria-label="Kapitel wechseln">' +
    (chapter.previous ? readingLink(chapter.previous, '← Voriges Kapitel') : '<button type="button" disabled>← Voriges Kapitel</button>') +
    (chapter.next ? readingLink(chapter.next, 'Nächstes Kapitel →') : '<button type="button" disabled>Nächstes Kapitel →</button>') + '</nav>';
  const coordinates = karte ? { id: karte.id, x: karte.x, y: karte.y } : null;
  const position = editorial && canEditPosition
    ? '<button type="button" class="paper-link" data-edit-position="' + escape(article.id) +
      '" data-position="' + escape(JSON.stringify(coordinates)) +
      '" aria-controls="position-editor" aria-expanded="false">Kartenposition wählen</button>' : '';
  const registerZoom = drill ? '<div class="article-actions register-zoom">' +
    '<a class="paper-link" href="' + escape(drill) + '">Hineinzoomen</a></div>' : '';
  const destination = articleDestinations.get(article.file);
  const readLabel = destination ? (article.type === 'ereignis' ? 'Szene lesen' : 'Zur Zeitachse') : 'Ganzer Artikel';
  const registerActions = (atlasTarget || article.type === 'handlungsstrang' ? '<a class="paper-link" href="' +
    escape(destination ?? articleUrl(article.file)) + '">' + readLabel + '</a>' : '') + position;
  const registerLead = '<div class="register-only">' + renderBody(article, bodyHelpers, true) +
    (registerActions ? '<div class="article-actions">' + registerActions + '</div>' : '') +
    renderSection('Etappen', stages.map((stage) => link(stage)), false, 'ol') + '</div>';
  const atlasAction = atlasTarget ? '<div class="chapter-only article-actions">' +
    '<a class="paper-link" href="' + escape(atlasTarget) + '">' +
    escape(article.title) + ' im Atlas</a></div>' : '';
  const suggestionItems = pending.map((item) =>
    '<strong>' + escape(item.label) + '</strong> · ' + escape(item.status === 'rueckfrage' ? 'Rückfrage' : item.confirmation) +
    ' · ' + item.targets.map((target) => link(target)).join(', ') + '<br><small>' + escape(item.context) + '</small>');
  const relationItems = relations.map(({ label, target, evidence }) =>
    escape(label) + ' · ' + link(target) + (evidence ? ' · ' + link(evidence, 'Quelle') : ''));
  const arcItems = stageMemberships.map(({ arc, previous, next }) => link(arc) +
    (previous ? '<br>' + link(previous, '← ' + previous.title) : '') +
    (next ? '<br>' + link(next, next.title + ' →') : ''));
  const body = article.directory ? renderDirectory(article.directory, link) : renderBody(article, bodyHelpers);
  return '<article id="' + escape(article.file) + '" hidden><div class="reading-main"><div class="small-title">' + escape(caption) +
    '</div><h1 tabindex="-1">' + escape(article.title) + '</h1>' +
    registerZoom + registerLead + '<div class="prose">' + body + '</div>' + pager +
    '</div><div class="entry-details">' + details + atlasAction +
    renderSection('Teil von', arcItems) +
    renderSection('Quellen', sources.map(({ target, text }) => target ? link(target, text) : escape(text)), true) +
    renderSection('Linkprüfung', suggestionItems) +
    renderSection('Beziehungen', relationItems) +
    renderSection('Erwähnt in der Chronik', chapterLinks.map((source) =>
      readingLink(source, chapterLabel(source) + ' · In der Chronik'))) +
    renderSection('Weitere Rückverweise', otherLinks.map((source) => link(source)), true) + '</div></article>';
}

function renderDocument({ atlas, sessions, register, pages, clientModel }, articlesHtml, graph, { articleUrl, editorial, link, arcLink }) {
  const { fallback } = clientModel;
  const model = JSON.stringify(clientModel).replaceAll('<', '\\u003c');
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const contents = sessions.map((article) => '<li><a data-toc-file="' + escape(article.file) +
    '" data-session="' + article.session +
    '" data-chapter-label="' + escape(chapterLabel(article)) +
    '" href="' + escape(articleUrl(article.file)) + '"><span class="roman" aria-hidden="true">' +
    (romans[article.session - 1] ?? article.session) + '</span>' + escape(article.title) + '</a></li>').join('');
  const sessionThreads = pages.filter(({ chapter, sessionArcs }) => chapter && sessionArcs.length)
    .map(({ article, sessionArcs }) => '<div class="chapter-strands" data-chapter-strands="' + escape(article.file) + '" hidden>' +
      renderSection('Handlungsstränge', sessionArcs.map(arcLink)) + '</div>').join('');
  const stylesheet = fs.readFileSync(path.join(designAssets, 'chronikband.css'), 'utf8');
  const client = fs.readFileSync(path.join(__dirname, 'wiki-preview-client.js'), 'utf8');
  return `<!doctype html>
<html lang="de-CH">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Delkareth · Chronikband</title>
<style>${stylesheet}</style>
<div id="delkareth-chronikband">
  <header class="mast">
    <nav class="trail" aria-label="Kartenpfad" hidden><ol></ol></nav>
    <div id="chronicle-search" class="search" role="search" aria-label="Chronik" hidden>
      <input id="chapter-search" type="search" aria-label="Chronik durchsuchen" placeholder="Kapitel suchen …" autocomplete="off" aria-controls="chapter-search-results">
      <span id="chapter-search-status" class="search-status" role="status"></span>
      <div id="chapter-search-results" class="search-results search-popover" hidden>
        <p hidden>Keine Kapitel gefunden</p>
        <ul aria-label="Gefundene Kapitel"></ul>
      </div>
    </div>
    ${graph ? `<div id="thread-search" class="search" role="search" aria-label="Handlungsstränge" hidden>
      <input type="search" aria-label="Zeitachse durchsuchen" placeholder="Suchen …" autocomplete="off" aria-controls="thread-search-results">
      <span class="search-status" role="status"></span>
      <div id="thread-search-results" class="search-results search-popover" hidden>
        <p hidden>Keine Treffer gefunden.</p>
        <ul aria-label="Suchergebnisse"></ul>
      </div>
    </div>` : ''}
    <nav class="app-nav" aria-label="Hauptnavigation">
      ${atlas ? `<a id="nav-atlas" href="#atlas" title="Atlas">${wikiIcon('atlas')}<span class="control-label">Atlas</span></a>` : ''}
      <a id="nav-chronik" href="${graph ? '#zeitachse' : escape(articleUrl(fallback))}" title="Chronik">${wikiIcon('chronik')}<span class="control-label">Chronik</span></a>
    </nav>
  </header>
  <main>
    ${atlas?.definitions ?? ''}
    ${atlas?.fallback ?? ''}
    <section class="atlas" id="atlas" aria-label="Atlas" hidden>
      ${atlas?.map ?? ''}
      <aside class="register" id="atlas-register" aria-label="Atlasregister" hidden>
        <div class="search"><input id="search" type="search" aria-label="Atlasregister durchsuchen" placeholder="Suchen …" autocomplete="off">
          <ul class="search-results" aria-label="Suchergebnisse" hidden>${register.map((article) =>
            '<li data-search="' + escape([article.title, ...(article.meta.aliase ?? [])].join(' ').toLocaleLowerCase('de')) + '">' +
            link(article, article.title, ' class="paper-link"') + '</li>').join('')}</ul>
        </div>
        ${editorial ? `<section id="position-editor" aria-labelledby="position-heading" hidden>
          <h2 id="position-heading" tabindex="-1">Kartenposition</h2>
          <p id="position-sheet"></p>
          <p>Wähle einen Punkt auf der Karte oder gib die Koordinaten ein.</p>
          <div class="position-coordinates">
            <label>X <input type="number" id="position-x" min="0" max="100" step="any"></label>
            <label>Y <input type="number" id="position-y" min="0" max="100" step="any"></label>
          </div>
          <label for="position-command">Befehl zum Speichern im Projektordner</label>
          <input id="position-command" type="text" readonly>
          <button type="button" id="copy-position" class="paper-link" disabled>Befehl kopieren</button>
          <button type="button" id="cancel-position" class="paper-link">Schliessen</button>
          <p id="position-status" role="status"></p>
        </section>` : ''}
        <div class="entry-copy"></div>
      </aside>
    </section>
    <section class="chronicle" id="chapter" aria-label="Chronik" hidden>
      <div class="chronicle-layout">
        <nav class="contents" aria-label="Inhaltsverzeichnis">
          <h2 class="entry-details-title">Kapitel</h2>
          <button type="button" class="toc-toggle" aria-expanded="false" aria-controls="chapter-list">Inhaltsverzeichnis ${wikiIcon('chevron-down')}</button>
          <ol id="chapter-list">${graph ? '<li><a id="chapter-timeline" href="#zeitachse">Zeitachse</a></li>' : ''}${contents}</ol>
          <div class="chapter-map" hidden><a href="${escape(atlas?.levels[0].href ?? '#index.md')}">Im Atlas öffnen</a></div>
          ${sessionThreads}
          ${graph ? '<div class="wiki-contents-link" id="chapter-threads" hidden><a class="paper-link" href="#zeitachse">Session in der Zeitachse</a></div>' : ''}
          <a class="paper-link wiki-contents-link" href="${escape(articleUrl('index.md'))}">Wiki-Übersicht</a>
        </nav>
        <div class="chapter"><div class="chapter-copy">${graph}</div></div>
      </div>
    </section>
    <div id="pages" hidden>${articlesHtml}</div>
  </main>
</div>
<script type="application/json" id="preview-model">${model}</script>
<script>${client}</script>
</html>`;
}

function renderPreview(articles, ids, links, helpers, suggestions = []) {
  const { articleUrl, isReferenceEntry, editorial = true, arcStages, sceneArcs, threadMoments, linkFragment } = helpers;
  const wikiRoot = fs.realpathSync(helpers.wikiRoot);
  const preview = preparePreview(articles, ids, links, suggestions, isReferenceEntry, arcStages, sceneArcs, threadMoments);
  const tracks = collectThreadTracks(threadMoments, ids);
  const tones = new Map(tracks.map(({ id, tone }) => [id, tone]));
  const articleDestinations = new Map();
  const eventScenes = new Map();
  for (const [file, moments] of threadMoments) {
    for (const { article, scene, strands } of moments.flat()) {
      for (const id of strands) articleDestinations.set(ids.get(id).file, '#zeitachse/quest/' + encodeURIComponent(id));
      if (!article || !scene) continue;
      if (!eventScenes.has(article.file)) eventScenes.set(article.file, new Set());
      eventScenes.get(article.file).add(articleUrl(file) + '#' + encodeURIComponent(scene));
    }
  }
  for (const [file, scenes] of eventScenes) {
    if (scenes.size === 1) articleDestinations.set(file, scenes.values().next().value);
  }
  const readingLink = ({ file, title }, label = title, attributes = '') =>
    '<a href="' + escape(articleDestinations.get(file) ?? articleUrl(file)) +
    '"' + attributes + '>' + escape(label) + '</a>';
  const link = (article, label, attributes = '') =>
    readingLink(article, label, attributes + wikiLinkAttributes(article.file));
  const arcLink = (arc) => link(arc, arc.title, tones.has(arc.id) ? ' data-thread-tone="' + tones.get(arc.id) + '"' : '');
  const bodyHelpers = { ...helpers, arcLink,
    localImage: (file, destination) => wikiImage(wikiRoot, file, destination),
    atlasRoute: (destination) => destination.startsWith('#atlas/') &&
      preview.atlas && Object.hasOwn(preview.atlas.routes, destination.slice(7)),
    sceneFragment: (file, destination) => articles.get(file)?.type === 'session' && linkFragment(destination),
  };
  const renderOptions = { articleUrl, editorial, bodyHelpers, link, readingLink, articleDestinations, arcLink };
  const pages = preview.pages.map((page) => renderArticle(page, renderOptions)).join('\n');
  const threads = renderThreads(preview.sessions, threadMoments, tracks, {
    articleUrl, escape, renderLead: (article) => renderBody(article, bodyHelpers, 'summary'),
    renderSceneTitle: (session, title) => inlineRenderer(session, bodyHelpers)(title, true),
  });
  preview.clientModel.articleDestinations = Object.fromEntries(articleDestinations);
  return renderDocument(preview, pages, threads, renderOptions);
}

module.exports = { renderPreview };
