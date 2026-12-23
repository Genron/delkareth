const fs = require('node:fs');
const path = require('node:path');
const { wikiIcon } = require('./wiki-icons.cjs');

const designAssets = path.join(__dirname, 'assets', 'chronikband');
// The world map source shows 200 miles over 400 SVG units.
const milesPerWorldUnit = 200 / 400;
const mapSheets = [
  { id: 'delkareth', visibility: 'welt', title: 'Delkareth' },
  { id: 'valryndor', visibility: 'land', title: 'Valryndor', parent: 0, asset: 'delkareth', crop: '895 875 610 660' },
  { id: 'fichtenwall', visibility: 'detail', title: 'Fichtenwall', parent: 1 },
  { id: 'tannwacht', visibility: 'detail', title: 'Tannwacht', parent: 1 },
  { id: 'zur-harzigen-kiefer', visibility: 'detail', title: 'Zur harzigen Kiefer', parent: 3, interior: true },
  { id: 'maeruns-huette', visibility: 'detail', title: 'Maeruns Hütte', parent: 3, interior: true },
  { id: 'ruvens-huette', visibility: 'detail', title: 'Ruvens Hütte', parent: 3, interior: true },
  { id: 'torvens-huette', visibility: 'detail', title: 'Torvens Hütte', parent: 3, interior: true },
];
const mapLevels = new Map(mapSheets.map((level) => [level.id, level]));
const markerTypes = new Set(['gebiet', 'ort', 'person', 'ereignis']);
const layerLabels = { ort: 'Orte', person: 'Personen', ereignis: 'Ereignisse', verbindung: 'Verbindungen' };
const coordinate = (value) => Number.isFinite(value) && value >= 0 && value <= 100;

function readMapSvg(level) {
  const file = path.join(designAssets, (level.asset ?? level.id) + '.svg');
  const source = fs.readFileSync(file, 'utf8');
  const [, viewBox, contents] = source.match(/<svg\b[^>]*\bviewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/) ?? [];
  if (!viewBox) throw new Error('SVG-Karte ohne viewBox: ' + file);
  const paths = new Map();
  for (const [tag] of contents.matchAll(/<path\s[^>]*>/g)) {
    const id = tag.match(/\sid="([^"]+)"/)?.[1];
    const geometry = tag.match(/\sd="([^"]+)"/)?.[1];
    if (id && geometry) paths.set(id, geometry);
  }
  return { viewBox, contents, paths };
}

function renderConnections(visible, base, escape) {
  const pairs = new Map();
  for (const article of visible.values()) {
    for (const { ziel, typ, pfad } of article.meta.verbindungen ?? []) {
      if (!visible.has(ziel)) continue;
      const key = [article.id, ziel].sort().join(' ');
      if (!pairs.has(key)) pairs.set(key, new Map());
      const types = pairs.get(key);
      if (pfad || !types.has(typ)) types.set(typ, pfad);
    }
  }
  return [...pairs].flatMap(([key, types]) => {
    const [from, to] = key.split(' ').map((id) => visible.get(id));
    const { x: x1, y: y1 } = from.meta.karte;
    const { x: x2, y: y2 } = to.meta.karte;
    const distance = Math.hypot(x2 - x1, y2 - y1) || 1;
    return [...types.keys()].sort().map((type, index) => {
      const offset = -7 + (index - (types.size - 1) / 2) * 5;
      const cx = (x1 + x2) / 2 - (y2 - y1) / distance * offset;
      const cy = (y1 + y2) / 2 + (x2 - x1) / distance * offset;
      const label = escape(type + ' · ' + from.title + ' – ' + to.title);
      const mapPath = types.get(type);
      const geometry = base.paths?.get(mapPath);
      const shape = '<path d="' + (geometry ? escape(geometry) :
        'M ' + x1 + ' ' + y1 + ' Q ' + cx + ' ' + cy + ' ' + x2 + ' ' + y2) + '"/>';
      const pathAttribute = geometry ? ' data-route-path="' + escape(mapPath) + '"' : '';
      return '<svg class="route" data-map-layer="verbindung" data-endpoints="' + key +
        '" data-connection-type="' + type + '"' + pathAttribute + ' viewBox="' + (geometry ? base.viewBox : '0 0 100 100') +
        '" preserveAspectRatio="none" role="img" aria-label="' + label + '">' +
        '<g class="route-outline" aria-hidden="true">' + shape + '</g>' + shape + '</svg>';
    });
  }).join('');
}

function entryHref(id) {
  return '#atlas/' + id + (id === 'delkareth' || id === 'valryndor' ? '/eintrag' : '');
}

function cropFrame(x, y, width, height) {
  const unit = Math.min(width, height) / 1900;
  const borders = [[9, 6], [19, 2]].map(([inset, stroke]) => {
    const padding = inset * unit;
    return '<rect x="' + (x + padding) + '" y="' + (y + padding) + '" width="' + (width - 2 * padding) +
      '" height="' + (height - 2 * padding) + '" stroke-width="' + stroke * unit + '"/>';
  });
  return '<g class="crop-frame" fill="none" stroke="#544029">' + borders.join('') + '</g>';
}

function createAtlas(ids, relations, escape) {
  if (!ids.has('delkareth') || !ids.has('valryndor') || !ids.has('tannwacht')) return null;
  const availableSheets = mapSheets.filter((sheet) => !sheet.interior || ids.has(sheet.id));
  const levelIndices = new Map(availableSheets.map(({ id }, index) => [id, index]));
  const levels = availableSheets.map((sheet, index) => {
    const article = ids.get(sheet.id);
    const level = { ...sheet, title: article?.title ?? sheet.title };
    if (index === 0) return level;
    for (let id = article?.meta.uebergeordnet; id; id = ids.get(id)?.meta.uebergeordnet) {
      if (levelIndices.has(id)) return { ...level, parent: levelIndices.get(id) };
    }
    return { ...level, parent: levelIndices.get(article?.meta.karte?.id) ?? sheet.parent };
  });
  for (const [index, level] of levels.entries()) {
    const seen = new Set([index]);
    for (let parent = level.parent; parent !== undefined; parent = levels[parent].parent) {
      if (seen.has(parent)) {
        level.parent = 0;
        break;
      }
      seen.add(parent);
    }
  }
  const levelHref = (index) => '#atlas/' + levels[index].id + (index > 1 ? '/karte' : '');
  const world = readMapSvg(levels[0]);
  const worldWidth = Number(world.viewBox.trim().split(/\s+/)[2]);
  const worldUse = '<use href="#atlas-world-geometry"/>';
  const entryTargets = new Map();
  const drillTargets = Object.create(null);
  const routes = {};
  for (const [index, { id }] of levels.entries()) {
    routes[levelHref(index).slice(7)] = { level: index, file: ids.get(id)?.file, overview: true };
  }
  const worldFile = ids.get('delkareth').file;
  entryTargets.set(worldFile, '#atlas/delkareth/eintrag');
  routes['delkareth/eintrag'] = { level: 0, file: worldFile };
  let initialHref = levelHref(0);
  const sheets = levels.map((level, index) => {
    const visible = new Map([...ids].filter(([, { meta }]) => meta.karte?.id === level.id &&
      (meta.karte.sichtbar_auf ?? [level.visibility]).includes(level.visibility)));
    if (index === 0 && visible.size) {
      const [initial] = [...visible.values()].map(({ id, file }) => ({
        id, connections: new Set(relations.get(file)?.map(({ target }) => target.file)).size,
      })).sort((a, b) => b.connections - a.connections || a.id.localeCompare(b.id));
      initialHref = entryHref(initial.id);
    }
    const areas = [];
    const pins = [...visible.values()].map(({ id, file, title, type, meta }) => {
      const { x, y, flaeche, beschriftung_mobil: mobileLabel, kurzlabel = title } = meta.karte;
      const mobileOffset = Number.isInteger(mobileLabel) ? ';--mobile-label-offset:' + mobileLabel + 'px' : '';
      const layer = type === 'person' || type === 'ereignis' ? type : 'ort';
      const drill = levels.findIndex((candidate) => candidate.id === id && candidate.parent === index);
      if (flaeche) {
        const { x, y, breite, hoehe } = flaeche;
        areas.push('<div class="map-area forest-area" data-map-layer="' + layer +
          '" style="left:' + x + '%;top:' + y + '%;width:' + breite + '%;height:' + hoehe + '%" aria-hidden="true"></div>');
      }
      const href = entryHref(id);
      if (drill >= 0) {
        drillTargets[id] = levelHref(drill);
        levels[drill].parentHref = href;
      }
      entryTargets.set(file, href);
      routes[href.slice(7)] = { level: index, file, selected: id };
      return '<a class="pin" data-place="' + id + '" data-map-layer="' + layer + '" href="' + href + '"' +
        (typeof mobileLabel === 'string' ? ' data-mobile-label="' + escape(mobileLabel) + '"' : '') +
        (mobileOffset ? ' data-mobile-label-offset' : '') +
        (id === 'tannwacht' ? ' id="atlas-marker"' : '') +
        (drill >= 0 ? ' data-drill="' + levelHref(drill) + '" aria-describedby="map-detail-hint"' : '') +
        ' aria-label="' + escape(title) + '" style="--x:' + x + '%;--y:' + y + '%' + mobileOffset + '">' +
        wikiIcon(layer) + '<span class="pin-label" aria-hidden="true">' + escape(kurzlabel) + '</span></a>';
    });
    const base = level.visibility === 'detail'
      ? readMapSvg(level)
      : { viewBox: level.crop ?? world.viewBox, contents: worldUse, paths: world.paths };
    const [x, y, width, height] = base.viewBox.trim().split(/\s+/).map(Number);
    const frame = level.crop ? cropFrame(x, y, width, height) : '';
    const geography = '<svg class="map-geography" viewBox="' + base.viewBox + '" aria-hidden="true">' + base.contents + frame + '</svg>';
    const mapWidthMiles = level.visibility === 'detail' ? '' : ' data-width-miles="' + width * milesPerWorldUnit + '"';
    return '<div class="sheet" data-sheet="' + index + '"' + mapWidthMiles + ' style="--sheet-ratio:' + (width / height) + '" hidden>' +
      geography + '<div class="gridlines" aria-hidden="true"></div>' + areas.join('') + renderConnections(visible, base, escape) + pins.join('') + '</div>';
  });

  return {
    entryTargets, routes, drillTargets,
    levels: levels.map((level, index) => ({
      ...level,
      href: levelHref(index),
      parentHref: level.parentHref ?? (level.parent === undefined ? undefined : levelHref(level.parent)),
    })),
    initialHref,
    definitions: `<svg class="map-definitions" width="0" height="0" aria-hidden="true"><defs>
      <g id="atlas-world-geometry">${world.contents}</g>
    </defs></svg>`,
    fallback: `<noscript><section class="map-fallback">
      <h1>Karte von Delkareth</h1>
      <p>Für den interaktiven Atlas ist JavaScript erforderlich.</p>
      <svg viewBox="${world.viewBox}" role="img" aria-label="Weltkarte von Delkareth">${worldUse}</svg>
      <div class="scale" style="--scale-width:${100 * 200 / (worldWidth * milesPerWorldUnit)}%"><span aria-hidden="true"></span><span>200 Meilen</span></div>
    </section></noscript>`,
    map: `<div class="map" id="atlas-map" role="group" aria-label="Karte von Delkareth">
      <span id="map-detail-hint" hidden>Detailkarte verfügbar</span>
      <div class="map-viewport">${sheets.join('')}</div>
      <div class="frame" aria-hidden="true"></div>
      <div class="compass" aria-hidden="true">N<span>✧</span></div>
      <button type="button" id="toggle-register" aria-controls="atlas-register" aria-expanded="false" title="Register">
        ${wikiIcon('register')}<span class="control-label">Register</span>
      </button>
      <div class="map-filters" role="group" aria-label="Kartenfilter">
        ${Object.entries(layerLabels).map(([layer, label]) =>
          '<label title="' + label + '"><input type="checkbox" value="' + layer + '" checked>' +
          wikiIcon(layer) + '<span class="control-label">' + label + '</span></label>').join('')}
      </div>
      <div class="map-tools">
        <div class="zoom-buttons" aria-label="Kartenebene">
          <button type="button" id="zoom-out" aria-label="Herauszoomen">−</button>
          <button type="button" id="zoom-in" aria-label="Hineinzoomen">+</button>
        </div>
        <div class="scale" id="map-scale"><span aria-hidden="true" hidden></span><span></span></div>
      </div>
    </div>`,
  };
}

module.exports = { createAtlas, designAssets, readMapSvg, mapLevels, markerTypes, coordinate };
