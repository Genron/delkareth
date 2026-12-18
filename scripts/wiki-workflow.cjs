const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { parseArgs } = require('node:util');
const yaml = require('js-yaml');
const { designAssets, readMapSvg, mapLevels, markerTypes, coordinate } = require('./wiki-atlas.cjs');
const { articleBlocks, heading, listItem, markdownLines } = require('./wiki-markdown.cjs');

const folders = {
  gebiet: 'Geographie/Länder',
  ort: 'Geographie/Schauplätze',
  person: 'Charaktere/NPCs',
  organisation: 'Organisationen',
  kreatur: 'Bestiary',
  gegenstand: 'Gegenstände',
  ereignis: 'Kampagne/Ereignisse',
  handlungsstrang: 'Kampagne/Handlungsstränge',
  session: 'Kampagne/Session',
  recap: 'Kampagne/Session/Recap',
  uebersicht: '',
  karte: 'Karten',
  artikel: '',
};
const isReferenceEntry = ({ type }) => !['uebersicht', 'karte', 'artikel', 'recap'].includes(type);
const validId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const eol = /\r?\n/;
const slug = (value) => value.toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe')
  .replaceAll('ü', 'ue').replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const normalize = (value) => value.normalize('NFC').toLocaleLowerCase('de');
const encodePath = (value) => value.split('/').map(encodeURIComponent).join('/');
const plainObject = (value) => value && Object.getPrototypeOf(value) === Object.prototype;
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const articleUrl = (file) => '#' + encodeURIComponent(file);

function walk(root) {
  const files = [];
  const directories = new Map();
  function visit(current) {
    directories.set(current, []);
    const entries = fs.readdirSync(path.join(root, current), { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    for (const entry of entries) {
      const file = path.posix.join(current, entry.name);
      if (entry.isDirectory()) visit(file);
      if (!entry.isFile()) continue;
      directories.get(current).push(entry.name);
      if (file.endsWith('.md')) files.push(file);
    }
  }
  visit('');
  return { files, directories };
}

function readArticle(raw, file) {
  const input = raw.replace(/^\uFEFF/, '');
  const header = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(input);
  const front = header?.index === 0 ? header : null;
  if (!front && /^---[ \t]*(?:\r?\n|$)/.test(input)) {
    throw new Error(file + ' hat kein schliessendes Frontmatter-Trennzeichen.');
  }
  let meta = {};
  if (front) {
    try {
      meta = yaml.safeLoad(front[1], { schema: yaml.JSON_SCHEMA });
    } catch (error) {
      throw new Error(file + ' hat ungültiges YAML. ' + error.message);
    }
    if (!plainObject(meta)) throw new Error(file + ' braucht YAML-Metadaten als Mapping.');
  }
  const body = front ? input.slice(front[0].length) : input;
  const title = /^#\s+([^\r\n]+)/m.exec(body)?.[1]?.trim();
  if (!title) throw new Error(file + ' braucht eine Hauptüberschrift.');
  return {
    file, raw, start: raw.length - body.length, body, title, meta,
    id: meta.id, type: meta.typ,
    session: meta.typ === 'session' ? meta.sessionnummer : null,
  };
}

function load(root) {
  const { files, directories } = walk(root);
  const articles = new Map(files.map((file) => [
    file, readArticle(fs.readFileSync(path.join(root, file), 'utf8'), file),
  ]));
  return { articles, directories };
}

function addDirectoryIndexes(articles, directories) {
  const indexes = new Map([...directories.keys()].map((folder) => [folder, { folders: [], files: [] }]));
  const articleNames = new Map();
  for (const file of articles.keys()) {
    const parent = path.posix.dirname(file);
    if (!articleNames.has(parent)) articleNames.set(parent, []);
    articleNames.get(parent).push(path.posix.basename(file));
    for (let folder = path.posix.dirname(file); folder !== '.'; folder = path.posix.dirname(folder)) {
      if (!indexes.has(folder)) indexes.set(folder, { folders: [], files: [] });
    }
  }
  for (const [folder, entries] of indexes) {
    if (folder) {
      const parent = path.posix.dirname(folder);
      indexes.get(parent === '.' ? '' : parent).folders.push({
        name: path.posix.basename(folder), target: path.posix.join(folder, 'index.md'),
      });
    }
    const names = new Set([...(directories.get(folder) ?? []), ...(articleNames.get(folder || '.') ?? [])]);
    for (const name of names) {
      if (name === 'index.md') continue;
      const file = path.posix.join(folder, name);
      const article = articles.get(file);
      entries.files.push({ name, title: article?.title, target: article?.file });
    }
  }

  const result = new Map(articles);
  const usedIds = new Set([...articles.values()].map(({ id }) => id));
  for (const [folder, entries] of indexes) {
    const file = path.posix.join(folder, 'index.md');
    const existing = articles.get(file);
    const title = existing?.title ?? (folder ? path.posix.basename(folder) : 'Delkareth');
    const base = folder ? 'index-' + (slug(folder) || 'ordner') : 'wiki-index';
    let id = base;
    for (let suffix = 2; usedIds.has(id); suffix++) id = base + '-' + suffix;
    id = existing?.id ?? id;
    usedIds.add(id);
    const groups = [['Ordner', entries.folders], ['Dateien', entries.files]];
    const sections = groups.map(([heading, items]) => {
      items.sort((a, b) => a.name.localeCompare(b.name, 'de'));
      return ['## ' + heading, '', ...items.map(({ name, target }) => {
        const label = name.replace(/[\\[\]]/g, '\\$&');
        const relative = target && path.posix.relative(folder, target);
        return '- ' + (target ? '[' + label + '](<' + encodePath(relative) + '>)' : label);
      })].join('\n');
    });
    const raw = '---\nid: ' + id + '\ntyp: uebersicht\n---\n# ' + title + '\n\n' + sections.join('\n\n') + '\n';
    result.set(file, { ...readArticle(raw, file), directory: entries });
  }
  return result;
}

function buildIndex(articles) {
  const ids = new Map();
  const errors = [];
  for (const article of articles.values()) {
    if (typeof article.type !== 'string' || !Object.hasOwn(folders, article.type)) {
      errors.push(article.file + ' braucht einen gültigen typ im YAML.');
    }
    if (typeof article.id !== 'string' || !validId.test(article.id)) {
      errors.push(article.file + ' braucht eine gültige id im YAML.');
      continue;
    }
    if (ids.has(article.id)) {
      errors.push('Doppelte ID ' + article.id + ' in ' + ids.get(article.id).file + ' und ' + article.file);
      continue;
    }
    ids.set(article.id, article);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return ids;
}

// Supported wiki markup uses inline Markdown links. Keep other Markdown syntax opaque
// when suggesting replacements, including reference definitions, code and HTML.
const inlineToken = /!?\[(?:[^\[\]\\\n]|\\.)*\]\(\s*(?:<([^>\r\n]+)>|((?:[^()\s\\]|\\.)+))(?:(?:[ \t]+)(?:"[^"\r\n]*"|'[^'\r\n]*'|\([^()\r\n]*\)))?\s*\)|`+[^`\r\n]*`+|!?\[[^\]\r\n]+\](?:\[[^\]\r\n]*\])?|<[^>\r\n]+>|(?:https?:\/\/|mailto:)[^\s<>]+|\\[^\r\n]/gu;
const opaqueLine = /^ {0,3}(?:\[[^\]]+\]:|<!--|<\/?[A-Za-z])|^(?: {4}|\t)|^\s*\|\s*[-:]/;

function scan(article, callback) {
  let inStages = false;
  for (const { line, kind, offset, number } of markdownLines(article.body)) {
    if (kind !== 'text' || opaqueLine.test(line)) continue;
    if (article.type === 'handlungsstrang') {
      const section = heading.exec(line);
      if (section && section[1].length <= 2) {
        inStages = section[1] === '##' && ['Etappen', 'Lesespur durch die Chronik'].includes(section[2].replace(/[ \t]+#+$/, ''));
      }
    }
    const item = inStages && listItem.exec(line);
    const stageLabel = item && !item[1] && /^\d/.test(item[2]) ? item[3] : null;
    callback(line, offset, number, [...line.matchAll(inlineToken)], stageLabel);
  }
}

const isStageLink = (label, token) => label !== null && label.startsWith(token[0]) && token[0].startsWith('[');

function localTarget(file, destination) {
  if (!destination || /^(?:[\w+.-]+:|\/\/|#)/.test(destination)) return null;
  const decoded = decodeURIComponent(destination.split(/[?#]/)[0].replace(/\\(.)/g, '$1'));
  if (!decoded.toLowerCase().endsWith('.md')) return null;
  return path.posix.normalize(path.posix.join(path.posix.dirname(file), decoded));
}

const linkFragment = (destination) => decodeURIComponent(destination.match(/#(.*)$/)?.[1] ?? '');

function removeRepeatedLinks(articles, selectedFiles) {
  let removed = 0;
  for (const file of selectedFiles) {
    const article = articles.get(file);
    const seen = new Map();
    const edits = [];
    scan(article, (_line, offset, _number, tokens, stageLabel) => {
      for (const token of tokens) {
        const destination = token[1] ?? token[2];
        if (!destination || token[0].startsWith('!')) continue;
        const local = localTarget(file, destination);
        const key = local ? local + (destination.match(/#.*$/)?.[0] ?? '') : destination;
        const current = { start: article.start + offset + token.index, markup: token[0] };
        const previous = seen.get(key);
        if (previous && !(token === tokens[0] && isStageLink(stageLabel, token))) {
          edits.push(current);
        } else {
          if (previous) edits.push(previous);
          seen.set(key, current);
        }
      }
    });
    if (!edits.length) continue;
    const raw = edits.sort((a, b) => b.start - a.start).reduce((result, { start, markup }) =>
      result.slice(0, start) + markup.slice(1, markup.indexOf('](')) + result.slice(start + markup.length), article.raw);
    articles.set(file, readArticle(raw, file));
    removed += edits.length;
  }
  return removed;
}

function preserveLinkedLines(draft, previous) {
  if (!previous) return draft.body;
  function layout(line, tokens) {
    const ranges = [];
    let plain = '';
    let cursor = 0;
    for (const token of tokens) {
      if (token[0].startsWith('!') || !localTarget(previous.file, token[1] ?? token[2])) continue;
      plain += line.slice(cursor, token.index);
      const start = plain.length;
      plain += token[0].slice(1, token[0].indexOf(']('));
      ranges.push({ start, end: plain.length, markup: token[0] });
      cursor = token.index + token[0].length;
    }
    return { plain: plain + line.slice(cursor), ranges };
  }
  const linked = new Map();
  scan(previous, (line, _offset, _line, tokens) => {
    const { plain, ranges } = layout(line, tokens);
    if (ranges.length) linked.set(plain, linked.has(plain) ? null : ranges);
  });
  const lines = draft.body.split(eol);
  scan(draft, (line, _offset, number, tokens) => {
    const { plain, ranges } = layout(line, tokens);
    const oldRanges = linked.get(plain);
    if (!oldRanges) return;
    const inherited = oldRanges.filter((old) => ranges.every((item) => item.start >= old.end || item.end <= old.start));
    lines[number - 1] = [...ranges, ...inherited].sort((a, b) => b.start - a.start)
      .reduce((result, { start, end, markup }) => result.slice(0, start) + markup + result.slice(end), plain);
  });
  return lines.join('\n');
}

function validateMap(article, ids, error) {
  const { karte, verbindungen } = article.meta;
  if (karte !== undefined) {
    const level = mapLevels.get(karte?.id);
    if (!markerTypes.has(article.type) || !plainObject(karte) || !level ||
        !coordinate(karte.x) || !coordinate(karte.y)) {
      error('karte braucht einen Karteneintrag, eine bekannte Karten-ID und x/y zwischen 0 und 100.');
    } else {
      const { sichtbar_auf: visibility, flaeche: area, beschriftung_mobil: mobileLabel } = karte;
      if (visibility !== undefined && (!Array.isArray(visibility) ||
          visibility.length > 1 || visibility.some((item) => item !== level.visibility))) {
        error('karte.sichtbar_auf braucht eine leere Liste oder [' + level.visibility + '] für ' + level.id + '.');
      }
      if (area !== undefined && (!plainObject(area) || !coordinate(area.x) || !coordinate(area.y) ||
          !coordinate(area.breite) || !coordinate(area.hoehe) || area.breite <= 0 || area.hoehe <= 0 ||
          area.x + area.breite > 100 || area.y + area.hoehe > 100)) {
        error('karte.flaeche braucht x/y/breite/hoehe innerhalb des Kartenblatts.');
      }
      if (mobileLabel !== undefined && !['oben', 'unten'].includes(mobileLabel) && !Number.isInteger(mobileLabel)) {
        error('karte.beschriftung_mobil braucht oben, unten oder eine ganze Pixelzahl.');
      }
      if (karte.kurzlabel !== undefined && (!text(karte.kurzlabel) || /[\r\n]/u.test(karte.kurzlabel))) {
        error('karte.kurzlabel braucht einen nicht leeren, einzeiligen Text.');
      }
    }
  }
  if (verbindungen === undefined) return;
  if (!markerTypes.has(article.type) || !Array.isArray(verbindungen)) {
    error('verbindungen braucht bei einem Karteneintrag eine Liste aus ziel und typ.');
    return;
  }
  const seen = new Set();
  for (const connection of verbindungen) {
    if (!plainObject(connection) || typeof connection.typ !== 'string' || !validId.test(connection.typ) ||
        !markerTypes.has(ids.get(connection.ziel)?.type) || connection.ziel === article.id) {
      error('Eine Kartenverbindung braucht eine andere gültige Ziel-ID und einen Typ im ID-Format.');
      continue;
    }
    const key = connection.ziel + ' ' + connection.typ;
    if (seen.has(key)) error('Doppelte Kartenverbindung (' + key + ').');
    seen.add(key);
    if (connection.pfad !== undefined) {
      const level = mapLevels.get(karte?.id);
      const sameSheet = karte?.id === ids.get(connection.ziel).meta.karte?.id;
      if (typeof connection.pfad !== 'string' || !validId.test(connection.pfad) ||
          !sameSheet || level?.visibility !== 'detail' ||
          !readMapSvg(path.join(designAssets, level.id + '.svg')).paths.has(connection.pfad)) {
        error('verbindungen.pfad braucht die ID eines SVG-Pfads auf der gemeinsamen Detailkarte.');
      }
    }
  }
}

function compileThreadMoments(articles, ids, arcStages, sceneArcs, sessionAnchors) {
  const result = new Map();
  const eventStrands = new Map();
  const closed = new Set();
  for (const [file, stages] of arcStages) {
    for (const stage of stages) {
      if (!eventStrands.has(stage)) eventStrands.set(stage, []);
      eventStrands.get(stage).push(articles.get(file).id);
    }
  }
  const sessions = [...articles.values()].filter(({ type }) => type === 'session').sort((a, b) => a.session - b.session);
  for (const { file, meta } of sessions) {
    if (meta.momente === undefined) continue;
    const error = (message) => { throw new Error(file + ' · ' + message); };
    if (!Array.isArray(meta.momente)) error('momente braucht eine Liste.');
    const moments = meta.momente.map((moment, index) => {
      const field = 'momente[' + (index + 1) + ']';
      if (!plainObject(moment) || !Array.isArray(moment.ereignisse) || !moment.ereignisse.length) {
        error(field + ' braucht eine Liste mit mindestens einem Ereignis.');
      }
      const endings = new Set();
      const events = moment.ereignisse.map((entry, eventIndex) => {
        const item = field + '.ereignisse[' + (eventIndex + 1) + ']';
        if (!plainObject(entry)) error(item + ' braucht ein Mapping.');
        const { artikel, titel, szene, zusammenfassung, straenge = [], abschluesse = [] } = entry;
        const article = ids.get(artikel);
        const sceneTitle = sessionAnchors.get(file).scenes.get(szene);
        if (artikel !== undefined && article?.type !== 'ereignis') error(item + '.artikel muss auf ein Ereignis verweisen.');
        if (szene !== undefined && !sceneTitle) error(item + '.szene verweist auf eine unbekannte Kapitelüberschrift.');
        if (titel !== undefined && !text(titel)) error(item + '.titel braucht einen nicht leeren Text.');
        if (zusammenfassung !== undefined && !text(zusammenfassung)) error(item + '.zusammenfassung braucht einen nicht leeren Text.');
        const title = titel ?? article?.title ?? sceneTitle;
        if (!title) error(item + ' braucht artikel, szene oder titel.');
        for (const [name, values] of [['straenge', straenge], ['abschluesse', abschluesse]]) {
          if (!Array.isArray(values) || !values.every((id) => ids.get(id)?.type === 'handlungsstrang')) {
            error(item + '.' + name + ' braucht eine Liste mit gültigen Handlungsstrang-IDs.');
          }
        }
        const strands = [...new Set([...(eventStrands.get(article?.file) ?? []),
          ...[...(sceneArcs.get(file)?.get(szene) ?? [])].map(({ id }) => id), ...straenge])];
        if (!strands.length) error(item + ' braucht eine Etappe, einen Szenenlink aus einem Handlungsstrang oder straenge.');
        for (const id of strands) {
          if (closed.has(id)) error(item + ' folgt auf den Abschluss des Handlungsstrangs «' + id + '».');
        }
        for (const id of abschluesse) {
          if (!strands.includes(id)) error(item + ' kann nur einen zugehörigen Handlungsstrang abschliessen («' + id + '»).');
          if (endings.has(id)) error(field + ' schliesst «' + id + '» mehrfach ab.');
          endings.add(id);
        }
        return { title, article, scene: szene, sceneTitle, summary: zusammenfassung, strands, endings: abschluesse };
      });
      for (const id of endings) closed.add(id);
      return events;
    });
    result.set(file, moments);
  }
  return result;
}

function validate(articles, ids) {
  const errors = [];
  const links = new Map();
  const arcStages = new Map();
  const sceneArcs = new Map();
  const sessionAnchors = new Map([...articles.values()].filter(({ type }) => type === 'session')
    .map(({ file, body }) => {
      const blocks = [...articleBlocks(body)];
      return [file, {
        scenes: new Map(blocks.filter(({ type }) => type === 'heading').map(({ anchor, title }) => [anchor, title])),
        bookmarks: new Set(blocks.filter(({ type }) => type === 'bookmark').map(({ anchor }) => anchor)),
      }];
    }));
  const sessions = new Set();
  for (const article of articles.values()) {
    const { file, meta, type, session } = article;
    const error = (message) => errors.push(file + ' · ' + message);
    const ref = (value, field, types) => {
      const target = ids.get(value);
      if (!target) error(field + ' verweist auf eine unbekannte ID (' + String(value) + ').');
      else if (types && !types.includes(target.type)) error(field + ' hat einen unpassenden Zieltyp (' + value + ').');
      return target;
    };
    if (type === 'session') {
      if (!Number.isSafeInteger(session) || session < 1) error('sessionnummer braucht eine positive ganze Zahl.');
      else if (sessions.has(session)) error('Doppelte Sessionnummer (' + session + ').');
      else sessions.add(session);
    } else if (meta.sessionnummer !== undefined) {
      error('sessionnummer ist für typ: session vorgesehen.');
    }
    if (type !== 'session' && meta.momente !== undefined) error('momente ist für typ: session vorgesehen.');
    if (meta.portraet !== undefined && !text(meta.portraet)) error('portraet braucht einen relativen Bildpfad.');
    if (meta.tags !== undefined && (!Array.isArray(meta.tags) || !meta.tags.every(text))) {
      error('tags braucht eine Liste mit Stichwörtern als Text.');
    }
    for (const [field, expectedType, label] of [
      ['spieldatum', 'session', 'Sessiondatum'],
      ['erstellt_am', 'handlungsstrang', 'Erstelldatum eines Handlungsstrangs'],
    ]) {
      const value = meta[field];
      if (value === undefined) continue;
      const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(value + 'T00:00:00Z') : new Date(NaN);
      if (type !== expectedType || date.toJSON()?.slice(0, 10) !== value) {
        error(field + ' braucht ein gültiges ' + label + ' im Format YYYY-MM-DD.');
      }
    }
    if (meta.aliase !== undefined && (!Array.isArray(meta.aliase) || !meta.aliase.every(text))) error('aliase braucht eine Liste mit Namen.');
    if (meta.uebergeordnet !== undefined) {
      ref(meta.uebergeordnet, 'uebergeordnet', ['gebiet', 'ort']);
      const seen = new Set([article.id]);
      for (let parent = ids.get(meta.uebergeordnet); parent; parent = ids.get(parent.meta.uebergeordnet)) {
        if (seen.has(parent.id)) { error('Zyklus bei uebergeordnet.'); break; }
        seen.add(parent.id);
      }
    }
    for (const field of ['ortsbezuege', 'schauplaetze', 'betroffene_laender', 'nahe']) {
      if (meta[field] === undefined) continue;
      if (!Array.isArray(meta[field])) error(field + ' braucht eine Liste.');
      else meta[field].forEach((id) => ref(id, field, field === 'betroffene_laender' ? ['gebiet'] : ['ort', 'gebiet']));
    }
    if (meta.beziehungen !== undefined && !Array.isArray(meta.beziehungen)) error('beziehungen braucht eine Liste.');
    for (const relation of Array.isArray(meta.beziehungen) ? meta.beziehungen : []) {
      if (!plainObject(relation) || !text(relation.bezeichnung) ||
          (relation.umgekehrt !== undefined && !text(relation.umgekehrt))) {
        error('Eine Beziehung braucht ziel und bezeichnung.');
      } else {
        ref(relation.ziel, 'beziehungen.ziel');
        if (relation.quelle !== undefined) ref(relation.quelle, 'beziehungen.quelle', ['session', 'recap']);
      }
    }
    validateMap(article, ids, error);
    const outgoing = [];
    const stages = new Set();
    let hasStageScene = false;
    if (article.directory) {
      for (const { target } of [...article.directory.folders, ...article.directory.files]) {
        if (target) outgoing.push(target);
      }
    } else scan(article, (_line, _offset, lineNumber, tokens, stageLabel) => {
      const stage = tokens[0] && isStageLink(stageLabel, tokens[0]) && (tokens[0][1] ?? tokens[0][2]);
      if (stageLabel !== null && !stage) error('Zeile ' + lineNumber + ' · Eine Etappe beginnt mit einem Link zu einem Ereignis oder einer Szene.');
      for (const token of tokens) {
        if (token[0].startsWith('!')) continue;
        try {
          const destination = token[1] ?? token[2];
          const target = localTarget(file, destination);
          if (!target) {
            if (stage && token === tokens[0]) error('Zeile ' + lineNumber + ' · Eine Etappe braucht einen relativen Wiki-Link.');
            continue;
          }
          if (!articles.has(target)) error('Zeile ' + lineNumber + ' · fehlendes Linkziel ' + target);
          else outgoing.push(target);
          const targets = sessionAnchors.get(target);
          const anchor = targets && linkFragment(destination);
          const isScene = anchor && targets.scenes.has(anchor);
          if (anchor && !isScene && !targets.bookmarks.has(anchor)) {
            error('Zeile ' + lineNumber + ' · fehlende Kapitelüberschrift ' + target + '#' + anchor);
          } else if (isScene && type === 'handlungsstrang') {
            if (!sceneArcs.has(target)) sceneArcs.set(target, new Map());
            const scenes = sceneArcs.get(target);
            if (!scenes.has(anchor)) scenes.set(anchor, new Set());
            scenes.get(anchor).add(article);
          }
          if (stage && token === tokens[0] && articles.has(target)) {
            if (isScene) hasStageScene = true;
            else if (articles.get(target).type !== 'ereignis') error('Zeile ' + lineNumber + ' · Eine Etappe muss auf ein Ereignis oder eine Szene verweisen.');
            else if (stages.has(target)) error('Zeile ' + lineNumber + ' · Doppelte Etappe (' + target + ').');
            else stages.add(target);
          }
        } catch {
          error('Zeile ' + lineNumber + ' · ungültige Pfadkodierung.');
        }
      }
    });
    if (type === 'handlungsstrang') {
      if (!stages.size && !hasStageScene) error('Ein Handlungsstrang braucht unter «## Etappen» oder «## Lesespur durch die Chronik» eine nummerierte Liste mit Ereignis- oder Szenenlinks.');
      arcStages.set(file, [...stages]);
    }
    if (meta.recap !== undefined) {
      if (type !== 'session') error('recap ist für typ: session vorgesehen.');
      const target = ref(meta.recap, 'recap', ['recap']);
      if (target) outgoing.push(target.file);
    }
    if (meta.hauptartikel !== undefined) {
      if (type !== 'session' && type !== 'recap') error('hauptartikel ist für typ: session und typ: recap vorgesehen.');
      const target = ref(meta.hauptartikel, 'hauptartikel', type === 'recap' ? ['session'] : undefined);
      if (target) outgoing.push(target.file);
    }
    if (meta.quellen !== undefined && !Array.isArray(meta.quellen)) error('quellen braucht eine Liste.');
    for (const source of Array.isArray(meta.quellen) ? meta.quellen : []) {
      if (!plainObject(source) || (source.ziel === undefined && source.text === undefined) ||
          (source.text !== undefined && !text(source.text))) {
        error('Ein Eintrag unter quellen braucht eine ziel-ID oder einen nicht leeren text.');
      } else if (source.ziel !== undefined) {
        const target = ref(source.ziel, 'quellen.ziel');
        if (target) outgoing.push(target.file);
      }
    }
    links.set(file, outgoing);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  const threadMoments = compileThreadMoments(articles, ids, arcStages, sceneArcs, sessionAnchors);
  for (const [file, moments] of threadMoments) {
    for (const { scene, strands } of moments.flat()) {
      if (!scene) continue;
      if (!sceneArcs.has(file)) sceneArcs.set(file, new Map());
      const scenes = sceneArcs.get(file);
      if (!scenes.has(scene)) scenes.set(scene, new Set());
      const arcs = scenes.get(scene);
      for (const id of strands) arcs.add(ids.get(id));
    }
  }
  return { links, arcStages, sceneArcs, threadMoments };
}

function prepare(before, draftPaths) {
  const articles = new Map(before);
  const oldIds = buildIndex(before);
  const drafts = new Set();
  for (const source of draftPaths) {
    const draft = readArticle(fs.readFileSync(source, 'utf8'), source);
    const { meta } = draft;
    if (typeof meta.typ !== 'string' || !Object.hasOwn(folders, meta.typ)) throw new Error(source + ' braucht Frontmatter mit gültigem typ.');
    const session = meta.typ === 'session' && [...oldIds.values()].find((article) => article.session === meta.sessionnummer);
    const id = meta.id ?? (meta.typ === 'session' ? session?.id ?? 'session-' + meta.sessionnummer : slug(draft.title));
    if (typeof id !== 'string' || !validId.test(id) ||
        (meta.typ === 'session' && (!Number.isSafeInteger(meta.sessionnummer) || meta.sessionnummer < 1))) {
      throw new Error(source + ' braucht eine gültige ID oder Sessionnummer.');
    }
    const previous = oldIds.get(id);
    const folder = meta.typ === 'person' && meta.untertyp === 'spielercharakter'
      ? 'Charaktere/Spielercharaktere' : folders[meta.typ];
    const file = previous?.file ?? path.posix.join(folder, (meta.typ === 'session' ? 'session-' + meta.sessionnummer : id) + '.md');
    if (drafts.has(file) || (!previous && articles.has(file))) throw new Error('Datei ist bereits belegt · ' + file);
    if (previous && previous.type !== meta.typ) throw new Error('Der Typ der vorhandenen ID ' + id + ' weicht ab.');
    if (!previous && [...articles.values()].some((article) => article.id && article.type === meta.typ &&
        normalize(article.title) === normalize(draft.title))) {
      throw new Error(source + ' hat denselben Namen wie ein vorhandener Eintrag. Verwende dessen ID.');
    }
    const header = yaml.safeDump({ ...previous?.meta, ...meta, id }, {
      schema: yaml.JSON_SCHEMA, lineWidth: -1, noRefs: true,
    });
    const newline = (previous?.raw ?? draft.raw).includes('\r\n') ? '\r\n' : '\n';
    const body = preserveLinkedLines(draft, previous).replaceAll('\r\n', '\n');
    const raw = ('---\n' + header + '---\n' + body).replaceAll('\n', newline);
    articles.set(file, readArticle(raw, file));
    drafts.add(file);
  }
  return { articles, drafts };
}

function suggestions(articles, ids, selectedFiles) {
  const names = new Map();
  for (const article of ids.values()) {
    if (!isReferenceEntry(article)) continue;
    const { title, id, meta } = article;
    for (const name of [title, ...(meta.aliase ?? [])]) {
      const normalized = normalize(name);
      if (!names.has(normalized)) names.set(normalized, new Set());
      names.get(normalized).add(id);
    }
  }
  const result = [];
  const terms = [...names.keys()].sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return result;
  const candidate = new RegExp('(?<![\\p{L}\\p{N}_])(?:' + terms.join('|') + ')(?![\\p{L}\\p{N}_])', 'giu');
  for (const file of selectedFiles) {
    const article = articles.get(file);
    if (!article) throw new Error('Unbekannte Wiki-Datei · ' + file);
    const linked = new Set();
    scan(article, (_line, _offset, _number, tokens) => {
      for (const token of tokens) {
        const target = !token[0].startsWith('!') && articles.get(localTarget(file, token[1] ?? token[2]));
        if (target?.id) linked.add(target.id);
      }
    });
    scan(article, (line, offset, lineNumber, tokens) => {
      if (/^ {0,3}#{1,6}\s/.test(line)) return;
      for (const match of line.matchAll(candidate)) {
        const end = match.index + match[0].length;
        if (tokens.some((token) => token.index < end && token.index + token[0].length > match.index)) continue;
        const targets = [...(names.get(normalize(match[0])) ?? [])].sort();
        if (targets.every((id) => id === article.id)) continue;
        if (targets.length === 1) {
          if (linked.has(targets[0])) continue;
          linked.add(targets[0]);
        }
        const start = offset + article.start + match.index;
        const confirmation = createHash('sha256').update(JSON.stringify([file, start, line, targets])).digest('hex').slice(0, 16);
        result.push({ confirmation, file, start, label: match[0], line: lineNumber, context: line.trim(),
          status: targets.length === 1 ? 'eindeutig' : 'rueckfrage', targets });
      }
    });
  }
  return result;
}

function applyLinks(articles, ids, accepted) {
  const byFile = new Map();
  for (const suggestion of accepted) {
    if (!byFile.has(suggestion.file)) byFile.set(suggestion.file, []);
    byFile.get(suggestion.file).push(suggestion);
  }
  for (const [file, edits] of byFile) {
    let raw = articles.get(file).raw;
    for (const { start, label, targets } of edits.sort((a, b) => b.start - a.start)) {
      const destination = encodePath(path.posix.relative(path.posix.dirname(file), ids.get(targets[0]).file));
      raw = raw.slice(0, start) + '[' + label + '](' + destination + ')' + raw.slice(start + label.length);
    }
    articles.set(file, readArticle(raw, file));
  }
}

function atomicWrite(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = path.join(path.dirname(file), '.delkareth-' + randomUUID() + '.tmp');
  try {
    fs.writeFileSync(temporary, content, { flag: 'wx' });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function saveChanges(root, before, articles) {
  const changed = [...articles.values()].filter(({ file, raw }) => before.get(file)?.raw !== raw)
    .sort((a, b) => Number(before.has(a.file)) - Number(before.has(b.file)));
  const written = [];
  for (const { file } of changed) {
    const destination = path.join(root, file);
    const current = fs.existsSync(destination) ? fs.readFileSync(destination, 'utf8') : undefined;
    if (current !== before.get(file)?.raw) throw new Error(file + ' wurde inzwischen geändert. Bitte neu prüfen.');
  }
  try {
    for (const { file, raw } of changed) {
      atomicWrite(path.join(root, file), raw);
      written.push(file);
    }
  } catch (error) {
    for (const file of written.reverse()) {
      if (before.has(file)) atomicWrite(path.join(root, file), before.get(file).raw);
      else fs.unlinkSync(path.join(root, file));
    }
    throw error;
  }
  return written;
}

function saveMapPosition(root, articles, options) {
  const ids = buildIndex(articles);
  const article = ids.get(options.id);
  const level = mapLevels.get(options.karte);
  if (!markerTypes.has(article?.type) || !level || !text(options.x) || !text(options.y)) {
    throw new Error('Aufruf: node scripts/wiki-workflow.cjs position --id EINTRAG --karte KARTE --x X --y Y');
  }
  const current = article.meta.karte;
  if (current?.flaeche && current.id !== level.id) {
    throw new Error('Eine Fläche beim Kartenwechsel im YAML an das neue Kartenblatt anpassen.');
  }
  const karte = {
    ...current, id: level.id, x: Number(options.x), y: Number(options.y),
    sichtbar_auf: [level.visibility],
  };
  const meta = { id: article.id, typ: article.type, ...article.meta, karte };
  const header = yaml.safeDump(meta, { schema: yaml.JSON_SCHEMA, lineWidth: -1, noRefs: true });
  const newline = article.raw.includes('\r\n') ? '\r\n' : '\n';
  const raw = (article.raw.startsWith('\uFEFF') ? '\uFEFF' : '') +
    ('---\n' + header + '---\n').replaceAll('\n', newline) + article.body;
  const updated = new Map(articles);
  updated.set(article.file, readArticle(raw, article.file));
  validate(updated, buildIndex(updated));
  return { geschrieben: saveChanges(root, articles, updated) };
}

function parseCommand([command, ...args]) {
  if (!['check', 'plan', 'apply', 'preview', 'export', 'position'].includes(command)) {
    throw new Error('Aufruf: node scripts/wiki-workflow.cjs check|plan|apply|preview|export|position');
  }
  const { values } = parseArgs({ args, options: {
    wiki: { type: 'string', default: 'wiki' },
    output: { type: 'string' },
    draft: { type: 'string', multiple: true, default: [] },
    link: { type: 'string', multiple: true, default: [] },
    accept: { type: 'string', multiple: true, default: [] },
    'accept-all': { type: 'boolean' },
    id: { type: 'string' },
    karte: { type: 'string' },
    x: { type: 'string' },
    y: { type: 'string' },
  } });
  if (command !== 'position' && ['id', 'karte', 'x', 'y'].some((key) => values[key] !== undefined)) {
    throw new Error('Kartenpositionen werden mit position bearbeitet.');
  }
  if (command !== 'apply' && (values.accept.length || values['accept-all'])) throw new Error('Bestätigungen sind nur bei apply zulässig.');
  if (!['plan', 'preview', 'apply'].includes(command) && (values.draft.length || values.link.length)) {
    throw new Error('Entwürfe und Linkprüfung benötigen plan, preview oder apply.');
  }
  return { command, values };
}

function inspectWiki(sourceArticles, directories) {
  const articles = addDirectoryIndexes(sourceArticles, directories);
  const ids = buildIndex(articles);
  return { articles, ids, ...validate(articles, ids) };
}

function reviewDrafts(before, directories, { draft, link }) {
  const { articles, drafts } = draft.length ? prepare(before, draft) :
    { articles: new Map(before), drafts: new Set() };
  const wiki = inspectWiki(articles, directories);
  const files = new Set([...drafts, ...link.map((file) => file.replaceAll('\\', '/'))]);
  return { ...wiki, sourceArticles: articles, drafts, files, candidates: suggestions(articles, wiki.ids, files) };
}

function writePreview(root, { articles, ids, links, arcStages, sceneArcs, threadMoments, candidates }, outputPath, editorial) {
  const defaultOutput = editorial ? '.delkareth/preview.html' : '.delkareth/pages/index.html';
  const output = path.resolve(outputPath ?? defaultOutput);
  const relativeOutput = path.relative(root, output);
  const outsideWiki = path.isAbsolute(relativeOutput) || relativeOutput.startsWith('..' + path.sep);
  if (path.extname(output) !== '.html' || !outsideWiki) {
    throw new Error('Die HTML-Ausgabe gehört ausserhalb des Wikis.');
  }
  const { renderPreview } = require('./wiki-preview.cjs');
  atomicWrite(output, renderPreview(articles, ids, links,
    { inlineToken, localTarget, linkFragment, articleUrl, isReferenceEntry, wikiRoot: root, editorial,
      arcStages, sceneArcs, threadMoments }, candidates));
  return output;
}

function applyReview(root, before, directories, { sourceArticles: articles, ids, files, candidates }, values) {
  const accepted = candidates.filter((item) => item.status === 'eindeutig' &&
    (values['accept-all'] || values.accept.includes(item.confirmation)));
  if (values.accept.some((confirmation) => !accepted.some((item) => item.confirmation === confirmation))) {
    throw new Error('Mindestens eine Bestätigung ist veraltet oder mehrdeutig. Bitte plan erneut ausführen.');
  }
  applyLinks(articles, ids, accepted);
  const repeatsRemoved = removeRepeatedLinks(articles, files);
  inspectWiki(articles, directories);
  const written = saveChanges(root, before, articles);
  return {
    geschrieben: written, linksAngelegt: accepted.length, wiederholteLinksEntfernt: repeatsRemoved,
    offen: candidates.filter((item) => !accepted.includes(item)),
  };
}

function runCommand(command, root, values) {
  const { articles: before, directories } = load(root);
  if (command === 'position') return saveMapPosition(root, before, values);
  if (command === 'check') {
    const { articles, ids, links } = inspectWiki(before, directories);
    return {
      dateien: articles.size, eintraege: ids.size,
      links: [...links.values()].reduce((sum, outgoing) => sum + outgoing.length, 0),
    };
  }
  if (command === 'export') return writePreview(root, inspectWiki(before, directories), values.output, false);

  const review = reviewDrafts(before, directories, values);
  if (command === 'preview') return writePreview(root, review, values.output, true);
  if (command === 'plan') {
    return {
      entwürfe: [...review.drafts].map((file) => ({ file, neu: !before.has(file) })),
      vorschläge: review.candidates,
    };
  }
  return applyReview(root, before, directories, review, values);
}

function main() {
  const { command, values } = parseCommand(process.argv.slice(2));
  const root = path.resolve(values.wiki);
  const lock = path.join(root, '.delkareth.lock');
  const writesWiki = command === 'apply' || command === 'position';
  if (writesWiki) fs.mkdirSync(lock);
  try {
    const result = runCommand(command, root, values);
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
  } finally {
    if (writesWiki) fs.rmdirSync(lock);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
