'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const output = path.join(root, '.delkareth', 'atlas-abnahme');
const preview = pathToFileURL(path.join(root, '.delkareth', 'preview.html')).href;
const asset = 'scripts/assets/chronikband/delkareth.svg';
const routeId = 'route-tannwacht-aurelion';
const routeSelector = '.sheet:not([hidden]) [data-route-path="' + routeId + '"]';
const connections = '.map-filters input[value="verbindung"]';

async function until(read, message) {
  const deadline = Date.now() + 6000;
  do {
    const result = await read();
    if (result) return result;
    await delay(50);
  } while (Date.now() < deadline);
  throw new Error(message);
}

async function connect(browser, profile) {
  let startupError;
  browser.once('error', (error) => { startupError = error; });
  const url = await until(async () => {
    if (startupError) throw startupError;
    if (browser.exitCode !== null) throw new Error('Browser wurde beendet (Status ' + browser.exitCode + ').');
    const portFile = path.join(profile, 'DevToolsActivePort');
    if (!existsSync(portFile)) return;
    const [port] = (await fs.readFile(portFile, 'utf8')).split(/\r?\n/);
    if (!port) return;
    const response = await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) });
    return (await response.json()).find(({ type }) => type === 'page')?.webSocketDebuggerUrl;
  }, 'Chrome DevTools ist nicht erreichbar.');

  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('DevTools-Verbindung fehlgeschlagen.')), { once: true });
  });
  const pending = new Map();
  let nextId = 0;
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    const request = pending.get(id);
    if (!request) return;
    clearTimeout(request.timeout);
    pending.delete(id);
    if (error) request.reject(new Error(error.message));
    else request.resolve(result);
  });
  socket.addEventListener('close', () => {
    for (const { reject, timeout } of pending.values()) {
      clearTimeout(timeout);
      reject(new Error('DevTools-Verbindung geschlossen.'));
    }
    pending.clear();
  });

  function send(method, params = {}) {
    assert.equal(socket.readyState, WebSocket.OPEN, 'DevTools-Verbindung fehlt.');
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error(method + ' hat nicht geantwortet.'));
      }, 8000);
      pending.set(id, { resolve, reject, timeout });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(action, ...args) {
    const expression = '(' + action.toString() + ')(...' + JSON.stringify(args) + ')';
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  async function open(url) {
    const { errorText } = await send('Page.navigate', { url });
    assert.equal(errorText, undefined);
    await until(() => evaluate((target) => location.href === target && document.readyState === 'complete', url),
      'Seite wurde nicht vollständig geladen.');
  }

  async function click(selector) {
    const point = await until(() => evaluate((selector) => {
      const node = document.querySelector(selector);
      if (!node) return;
      node.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      const box = node.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (box.width && box.height && node.contains(document.elementFromPoint(x, y))) return { x, y };
    }, selector), 'Bedienelement ist verdeckt oder fehlt: ' + selector);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  }

  return { send, evaluate, open, click, close: () => socket.close() };
}

const markerSelector = (id) => '.sheet:not([hidden]) .pin[data-place="' + id + '"]';

async function inspectMarker({ evaluate }, id, title, width, checkLabel = true) {
  await until(() => evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-current') === 'location',
    markerSelector(id)), 'Marker wurde nicht ausgewählt.');
  const marker = await evaluate((id) => {
    const pin = document.querySelector('.sheet:not([hidden]) .pin[data-place="' + id + '"]');
    const label = pin.querySelector('.pin-label');
    const style = getComputedStyle(label);
    const box = pin.getBoundingClientRect();
    const text = label.getBoundingClientRect();
    const viewport = pin.closest('.map-viewport').getBoundingClientRect();
    return {
      name: pin.getAttribute('aria-label'),
      selected: pin.getAttribute('aria-current'),
      article: document.querySelector('#atlas-register:not([hidden]) h1')?.textContent,
      label: label.textContent,
      readable: style.visibility === 'visible' && parseFloat(style.fontSize) >= 12 &&
        text.width > 0 && text.height > 0 && style.whiteSpace === 'nowrap' &&
        text.left >= viewport.left - 1 && text.right <= viewport.right + 1 &&
        text.top >= viewport.top - 1 && text.bottom <= viewport.bottom + 1,
      size: Math.min(box.width, box.height),
    };
  }, id);
  assert.equal(marker.name, title);
  assert.equal(marker.selected, 'location');
  assert.equal(marker.article, title);
  assert.equal(marker.label, title);
  if (checkLabel) assert.ok(marker.readable, 'Markerbeschriftung fehlt, ist zu klein oder wird abgeschnitten.');
  assert.ok(marker.size >= (width === 390 ? 43 : 37), 'Klickfläche des Markers ist zu klein.');
}

async function runWidth(page, width, height, results) {
  const { send, evaluate, open, click } = page;
  async function step(slug, title, run) {
    const label = width + ' CSS-Pixel · ' + title;
    try {
      await run();
      console.log('OK ' + label);
      return true;
    } catch (error) {
      results.failed = true;
      console.error('FEHLER ' + label + '\n' + error.message);
      try {
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        const file = path.join(output, width + '-' + slug + '.png');
        await fs.writeFile(file, Buffer.from(data, 'base64'));
        console.error('Screenshot ' + file);
      } catch (screenshotError) {
        console.error('Screenshot fehlgeschlagen: ' + screenshotError.message);
      }
      return false;
    }
  }

  const world = await step('weltkarte', 'Weltkarte und Valryndor-Marker', async () => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await open(preview + '?breite=' + width + '#atlas/delkareth');
    assert.equal(await evaluate(() => innerWidth), width);
    assert.equal(await evaluate(() => document.querySelector('.sheet:not([hidden]) .map-geography').getAttribute('viewBox')),
      '0 0 2500 1900');
    assert.ok(await evaluate((selector) => document.querySelector(selector).disabled, connections),
      'Ohne verbundene Marker sollte der Verbindungsfilter deaktiviert sein.');
    await click(markerSelector('valryndor'));
    await until(() => evaluate(() => location.hash === '#atlas/valryndor/eintrag'), 'Valryndor wurde nicht ausgewählt.');
    await inspectMarker(page, 'valryndor', 'Valryndor', width);
  });

  const region = world && await step('valryndor', 'Wechsel nach Valryndor', async () => {
    await click('#zoom-in');
    await until(() => evaluate(() => document.querySelector('#atlas-map').dataset.level === '1'), 'Valryndor wurde nicht geöffnet.');
    assert.equal(await evaluate(() => location.hash), '#atlas/valryndor');
    assert.equal(await evaluate(() => document.querySelector('.sheet:not([hidden]) .map-geography').getAttribute('viewBox')),
      '895 875 610 660');
  });

  if (region) {
    for (const [id, title] of [['tannwacht', 'Tannwacht'], ['aurelion', 'Aurelion']]) {
      // On narrow maps crowded labels may yield to other markers. The marker stays operable.
      const checkLabel = width !== 390 || id !== 'tannwacht';
      await step(id, title + ' auswählen' + (checkLabel ? ' und Beschriftung prüfen' : ''), async () => {
        await click(markerSelector(id));
        await until(() => evaluate((id) => location.hash === '#atlas/' + id, id), 'Ortsartikel wurde nicht geöffnet.');
        await inspectMarker(page, id, title, width, checkLabel);
      });
    }

    await step('reiseweg', 'Verbindungsfilter und exakter SVG-Reiseweg', async () => {
      const routeState = () => evaluate((selector, routeId, filter) => {
        const route = document.querySelector(selector);
        const input = document.querySelector(filter);
        const visibilityOptions = { visibilityProperty: true, opacityProperty: true };
        const visible = route.checkVisibility(visibilityOptions);
        const highlight = route.querySelector(':scope > path');
        const outline = route.querySelector('.route-outline path');
        const painted = [highlight, outline].every((path) => {
          const style = getComputedStyle(path);
          return path.checkVisibility(visibilityOptions) && style.stroke !== 'none' &&
            parseFloat(style.strokeWidth) > 0 && path.getTotalLength() > 0;
        });
        return {
          enabled: !input.disabled,
          checked: input.checked,
          visible,
          endpoints: route.dataset.endpoints,
          type: route.dataset.connectionType,
          viewBox: route.getAttribute('viewBox'),
          mapViewBox: route.parentElement.querySelector('.map-geography').getAttribute('viewBox'),
          exact: document.getElementById(routeId).getAttribute('d'),
          highlight: highlight.getAttribute('d'),
          outline: outline.getAttribute('d'),
          painted,
        };
      }, routeSelector, routeId, connections);
      const initial = await routeState();
      assert.ok(initial.enabled && initial.checked && initial.visible && initial.painted);
      assert.equal(initial.endpoints, 'aurelion tannwacht');
      assert.equal(initial.type, 'reise');
      assert.equal(initial.viewBox, initial.mapViewBox);
      assert.ok(initial.exact);
      assert.equal(initial.highlight, initial.exact);
      assert.equal(initial.outline, initial.exact);
      await click('.map-filters label[title="Verbindungen"]');
      const hidden = await routeState();
      assert.ok(hidden.enabled && !hidden.checked && !hidden.visible && !hidden.painted);
      await click('.map-filters label[title="Verbindungen"]');
      const restored = await routeState();
      assert.ok(restored.checked && restored.visible && restored.painted);
    });
  }

  await step('wiki-svg', 'Direkter SVG-Link im Wiki', async () => {
    await open(preview + '?breite=' + width + '#Karten%2Fdelkareth.md');
    const link = await evaluate(() => {
      const article = document.getElementById('Karten/delkareth.md');
      const link = [...article.querySelectorAll('.prose a')].find((node) => node.textContent === 'Weltkarte als SVG öffnen');
      return link?.checkVisibility() ? link.href : null;
    });
    assert.equal(link, 'https://github.com/Genron/delkareth/blob/main/' + asset);
    const svg = await fs.readFile(path.join(root, asset), 'utf8');
    assert.ok(svg.includes('id="' + routeId + '"'), 'Die verlinkte, versionierte SVG fehlt oder enthält den Reiseweg nicht.');
  });

  await step('ohne-javascript', 'Statische Weltkarte ohne JavaScript bis zum unteren Rand', async () => {
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    try {
      await open(preview + '?ohne-javascript=' + width);
      const fallback = await evaluate(() => {
        const map = document.querySelector('.map-fallback svg');
        const scale = document.querySelector('.map-fallback .scale');
        scale.scrollIntoView({ block: 'end', behavior: 'instant' });
        const box = map.getBoundingClientRect();
        const bottom = document.elementFromPoint(box.left + box.width / 2, box.bottom - 2);
        return {
          svg: map.getAttribute('viewBox'),
          geometry: map.querySelector('use').getBBox().height,
          initialized: document.querySelector('#atlas-map').hasAttribute('data-level'),
          bottomReachable: map.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
            map.contains(bottom) && box.bottom <= innerHeight + 1 &&
            scale.getBoundingClientRect().bottom <= innerHeight + 1,
        };
      });
      assert.equal(fallback.initialized, false);
      assert.equal(fallback.svg, '0 0 2500 1900');
      assert.ok(fallback.geometry > 0 && fallback.bottomReachable);
    } finally {
      await send('Emulation.setScriptExecutionDisabled', { value: false });
    }
  });
}

async function main() {
  const executable = process.argv[2];
  if (!executable || process.argv.length !== 3) {
    throw new Error('Aufruf: node scripts/atlas-abnahme.cjs <Pfad zu Chrome, Chromium oder Edge>');
  }
  execFileSync(process.execPath, [path.join(__dirname, 'wiki-workflow.cjs'), 'preview'], { cwd: root, stdio: 'inherit' });
  await fs.mkdir(output, { recursive: true });
  const profile = await fs.mkdtemp(path.join(output, 'profil-'));
  const browser = spawn(executable, [
    '--headless', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    '--user-data-dir=' + profile, '--disable-background-networking', '--no-first-run',
    '--no-default-browser-check', '--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND',
    'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  let page;
  try {
    page = await connect(browser, profile);
    const results = { failed: false };
    await runWidth(page, 1280, 800, results);
    await runWidth(page, 390, 844, results);
    if (results.failed) process.exitCode = 1;
  } finally {
    if (page) {
      await page.send('Browser.close').catch(() => {});
      page.close();
    }
    if (browser.exitCode === null && browser.signalCode === null) {
      await Promise.race([new Promise((resolve) => browser.once('exit', resolve)), delay(1500)]);
    }
    if (browser.exitCode === null && browser.signalCode === null) browser.kill();
    // Only remove the temporary directory created inside this checkout.
    assert.equal(path.dirname(profile), output);
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
