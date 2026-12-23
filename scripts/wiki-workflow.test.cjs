const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const repo = path.resolve(__dirname, '..');
const cli = path.join(__dirname, 'wiki-workflow.cjs');
const recapFile = 'Kampagne/Session/Recap/session-4.md';
const bowFile = 'Gegenstände/bogen-der-aeltesten.md';
const jasperFile = 'Charaktere/NPCs/jasper.md';
const aurinFile = 'Charaktere/Spielercharaktere/vyranrakis-aurin.md';

function sandbox(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'delkareth-workflow-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const wiki = path.join(directory, 'wiki');
  fs.mkdirSync(wiki);
  return {
    directory,
    wiki,
    run: (...args) => execFileSync(process.execPath, [cli, ...args, '--wiki', wiki], { cwd: directory, encoding: 'utf8' }),
    fail: (...args) => spawnSync(process.execPath, [cli, ...args, '--wiki', wiki], { cwd: directory, encoding: 'utf8' }),
    read: (file) => fs.readFileSync(path.join(wiki, file), 'utf8'),
    draft(name, metadata, body) {
      const file = path.join(directory, name + '.md');
      fs.writeFileSync(file, '---\n' + metadata.join('\n') + '\n---\n' + body);
      return ['--draft', file];
    },
  };
}

test('Das Chronikband rendert Markdown-Blöcke und Sprachzeilen auch ohne trennende Leerzeilen', (t) => {
  const fixture = sandbox(t);
  fs.writeFileSync(path.join(fixture.wiki, 'stimmen.md'), [
    '---', 'id: stimmen', 'typ: session', 'sessionnummer: 3', '---', '# Im Wald',
    '## Stimmen im Dunkeln', 'Die Gruppe hörte _leise_ Stimmen.',
    '> „Es ist dunkel …“', '> **Saint:** „Ich höre dich.“',
    '---', '3. Näher treten', '   - [x] Umsehen', '   - [ ] Antworten', '4. Lauschen',
    '',
    '| Spuren | Anzahl |', '| --- | ---: |', '| Hufe \\| Pfoten | 2 |',
    '',
    '> [!NOTE]', '> **Die Stimmen** verstummten.', '>',
    '> Der Wind blieb.', 'Die Gruppe ging ~~weiter~~ zurück.',
    '```markdown', '> [!WARNING]', '---', '```',
  ].join('\n'));
  const output = path.join(fixture.directory, 'preview.html');
  fixture.run('preview', '--output', output);
  const { window } = new JSDOM(fs.readFileSync(output, 'utf8'));
  t.after(() => window.close());
  const prose = window.document.querySelector('[id="stimmen.md"] .prose');
  assert.deepEqual([...prose.children].map((child) => child.localName),
    ['h2', 'p', 'blockquote', 'hr', 'ol', 'div', 'aside', 'p', 'pre']);
  assert.equal(prose.querySelector('p em').textContent, 'leise');
  assert.equal(prose.querySelector('blockquote strong').textContent, 'Saint:');
  assert.equal(prose.querySelectorAll('blockquote br').length, 1);
  assert.equal(prose.querySelector('ol').start, 3);
  assert.deepEqual([...prose.querySelectorAll('ol ul input')].map(({ checked, disabled }) => [checked, disabled]),
    [[true, true], [false, true]]);
  assert.equal(prose.querySelector('.markdown-table tbody td').textContent, 'Hufe | Pfoten');
  assert.equal(prose.querySelector('.align-right').textContent, 'Anzahl');
  assert.deepEqual([...prose.querySelectorAll('.callout-note p')].map((p) => p.textContent),
    ['Hinweis', 'Die Stimmen verstummten.', 'Der Wind blieb.']);
  assert.equal(prose.querySelector('del').textContent, 'weiter');
  assert.equal(prose.querySelector('pre code').textContent, '> [!WARNING]\n---');
});

test('YAML bestimmt Eintragstyp, Kapitelreihenfolge und Infospalte unabhängig vom Dateinamen', (t) => {
  const fixture = sandbox(t);
  fs.mkdirSync(path.join(fixture.wiki, 'Kampagne', 'Session', 'Recap'), { recursive: true });
  fs.writeFileSync(path.join(fixture.wiki, 'Kampagne/Session/Recap/session-1.md'),
    '---\nid: text\ntyp: recap\ntags: [Erstes Stichwort, Zweites Stichwort]\n---\n# Ein Recap\n');
  fs.writeFileSync(path.join(fixture.wiki, 'a.md'),
    '---\nid: spaeter\ntyp: session\nsessionnummer: 8\n---\n# Später\n\n*1. Januar 2000*\n');
  fs.writeFileSync(path.join(fixture.wiki, 'z.md'),
    '---\nid: frueher\ntyp: session\nsessionnummer: 3\n---\n# Früher\n');
  const output = path.join(fixture.directory, 'preview.html');
  fixture.run('preview', '--output', output);
  const { window } = new JSDOM(fs.readFileSync(output, 'utf8'));
  t.after(() => window.close());
  const document = window.document;
  assert.deepEqual([...document.querySelectorAll('[data-toc-file]')].map((link) => link.dataset.tocFile), ['z.md', 'a.md']);
  assert.equal(document.getElementById('a.md').querySelector('.prose em').textContent, '1. Januar 2000');
  const article = document.getElementById('Kampagne/Session/Recap/session-1.md');
  assert.equal(article.querySelector('.article-details h3').textContent, 'Tags');
  assert.equal(article.querySelector('.article-details p').textContent, 'Erstes Stichwort · Zweites Stichwort');
  assert.doesNotMatch(article.querySelector('.prose').textContent, /Stichwort/);
  assert.equal(article.querySelector('.chapter-nav'), null);

  fs.writeFileSync(path.join(fixture.wiki, 'mit-ungueltigen-tags.md'),
    '---\nid: ungueltige-tags\ntyp: artikel\ntags: [60]\n---\n# Ungültige Tags\n');
  assert.match(fixture.fail('check').stderr.toString(), /tags braucht eine Liste mit Stichwörtern als Text/);

  fs.writeFileSync(path.join(fixture.wiki, 'ohne-yaml.md'), '# Fehlende Angaben\n');
  fs.writeFileSync(path.join(fixture.wiki, 'ohne-typ.md'), '---\nid: ohne-typ\n---\n# Ohne Typ\n');
  const result = fixture.fail('check');
  assert.equal(result.status, 1);
  assert.match(result.stderr.toString(), /ohne-yaml\.md braucht eine gültige id im YAML/);
  assert.match(result.stderr.toString(), /ohne-typ\.md braucht einen gültigen typ im YAML/);
});

test('Hauptartikel und Quellen im YAML erzeugen Links und Rückverweise', (t) => {
  const fixture = sandbox(t);
  const write = (file, markdown) => fs.writeFileSync(path.join(fixture.wiki, file), markdown);
  write('kapitel.md', '---\nid: session-1\ntyp: session\nsessionnummer: 1\n' +
    'hauptartikel: haupt\n---\n# Der Abend\n');
  write('haupt.md', '---\nid: haupt\ntyp: artikel\n---\n# Ausführlicher Bericht\n');
  write('eintrag.md', '---\nid: eintrag\ntyp: ort\nquellen:\n' +
    '  - { ziel: session-1, text: Fundstelle am Abend }\n' +
    '  - { text: Überlieferung ohne Artikel }\n---\n# Am Fluss\n\n## [Der Abend](kapitel.md)\n\nDie Gruppe schlug ein Lager auf.\n');

  const output = path.join(fixture.directory, 'preview.html');
  assert.equal(JSON.parse(fixture.run('check')).links, 6);
  fixture.run('preview', '--output', output);
  const { window } = new JSDOM(fs.readFileSync(output, 'utf8'));
  t.after(() => window.close());
  const document = window.document;
  const chapter = document.getElementById('kapitel.md');
  assert.equal(chapter.querySelector('.article-details a[href="#haupt.md"]').textContent, 'Ausführlicher Bericht');
  assert.equal(chapter.querySelectorAll('.entry-details a[href="#eintrag.md"]').length, 1);
  assert.equal(document.getElementById('eintrag.md').querySelector('.prose h2 a').textContent, 'Der Abend');
  assert.equal(document.getElementById('eintrag.md').querySelector('.register-excerpt').textContent,
    'Die Gruppe schlug ein Lager auf.');
  const sourceList = document.getElementById('eintrag.md').querySelector('.entry-details ul');
  assert.equal(sourceList.querySelector('a[href="#kapitel.md"]').textContent, 'Fundstelle am Abend');
  assert.equal(sourceList.lastElementChild.textContent, 'Überlieferung ohne Artikel');
  assert.equal(sourceList.lastElementChild.querySelector('a'), null);
  assert.ok(document.getElementById('haupt.md').querySelector('.entry-details a[href="#kapitel.md"]'));

  write('eintrag.md', '---\nid: eintrag\ntyp: ort\nquellen: [{ ziel: fehlt }]\n---\n# Am Fluss\n');
  assert.match(fixture.fail('check').stderr.toString(), /quellen\.ziel verweist auf eine unbekannte ID \(fehlt\)/);
});

test('Handlungsstränge nutzen die Reihenfolge im Wiki und erlauben gemeinsame Etappen', (t) => {
  const fixture = sandbox(t);
  const write = (id, type, body, extra = '') => fs.writeFileSync(path.join(fixture.wiki, id + '.md'),
    '---\nid: ' + id + '\ntyp: ' + type + '\n' + extra + '---\n' + body + '\n');
  write('session-1', 'session', '# Kapitel', 'sessionnummer: 1\n');
  write('recap-1', 'recap', '# Zusammenfassung', 'hauptartikel: session-1\n');
  write('beginn', 'ereignis', '# Beginn', 'quellen: [{ziel: recap-1}]\n');
  write('ende', 'ereignis', '# Ende');
  write('bogen-a', 'handlungsstrang', '# Erster Bogen\n\n[Beginn](beginn.md)\n\n## Etappen\n\n1. [Ende](ende.md)\n2. [Beginn](beginn.md)');
  write('bogen-b', 'handlungsstrang', '# Zweiter Bogen\n\n## Etappen\n\n1. [Beginn](beginn.md)');

  fixture.run('apply', '--link', 'bogen-a.md');
  assert.match(fixture.read('bogen-a.md'), /2\. \[Beginn\]\(beginn\.md\)/);
  const output = path.join(fixture.directory, 'arc.html');
  fixture.run('export', '--output', output);
  const dom = new JSDOM(fs.readFileSync(output, 'utf8'));
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.deepEqual([...doc.querySelectorAll('#bogen-a\\.md .prose ol a')].map((link) => link.textContent), ['Ende', 'Beginn']);
  const referenceLinks = (id) => [...doc.getElementById(id).querySelector('.entry-details .register-block').querySelectorAll('a')]
    .map((link) => link.textContent);
  assert.deepEqual(referenceLinks('beginn.md'), ['Erster Bogen', '← Ende', 'Zweiter Bogen']);
  assert.deepEqual([...doc.querySelectorAll('.contents [data-chapter-strands="session-1.md"] a')].map((link) => link.textContent),
    ['Erster Bogen', 'Zweiter Bogen']);

  write('bogen-b', 'handlungsstrang', '# Zweiter Bogen\n\n## Etappen\n\n1. [Kapitel](session-1.md)');
  assert.match(fixture.fail('check').stderr, /Eine Etappe muss auf ein Ereignis oder eine Szene verweisen/);
});

test('Die Lesespur springt zum verlinkten Kapitelabschnitt und zeigt dort den Handlungsstrang', async (t) => {
  const fixture = sandbox(t);
  const write = (id, type, body, extra = '') => fs.writeFileSync(path.join(fixture.wiki, id + '.md'),
    '---\nid: ' + id + '\ntyp: ' + type + '\n' + extra + '---\n' + body + '\n');
  write('session-1', 'session', '# Kapitel\n\n### Rückkehr\n\nEine Szene.', 'sessionnummer: 1\n');
  write('ereignis', 'ereignis', '# Ereignis');
  const arc = '# Handlungsstrang\n\n## Lesespur durch die Chronik\n\n1. [Ereignis](ereignis.md)\n';
  write('bogen', 'handlungsstrang', arc + '2. [Zur Szene](session-1.md#rückkehr)');
  const output = path.join(fixture.directory, 'scene.html');
  fixture.run('preview', '--output', output);
  const scrolled = [];
  const dom = new JSDOM(fs.readFileSync(output, 'utf8'), {
    url: 'https://delkareth.test/#bogen.md', runScripts: 'dangerously',
    beforeParse(browser) {
      browser.HTMLElement.prototype.scrollIntoView = function () { scrolled.push(this.dataset.scene); };
    },
  });
  t.after(() => dom.window.close());
  const { document } = dom.window;
  const sceneLink = document.querySelector('#chapter article .prose a[href*="session-1.md#"]');
  const changed = new Promise((resolve) => dom.window.addEventListener('hashchange', resolve, { once: true }));
  sceneLink.click();
  await changed;
  assert.equal(document.activeElement.textContent, 'Rückkehr');
  assert.deepEqual(scrolled, ['rückkehr']);
  assert.equal(document.activeElement.nextElementSibling.querySelector('a').hash, '#bogen.md');

  write('bogen', 'handlungsstrang', arc + '2. [Zur Szene](session-1.md#falsch)');
  assert.match(fixture.fail('check').stderr, /fehlende Kapitelüberschrift/);
});

test('Die Zeitachse erhält alte Sessionlinks und findet Stränge und Szenen', async (t) => {
  const fixture = sandbox(t);
  const write = (id, type, body, extra = '') => fs.writeFileSync(path.join(fixture.wiki, id + '.md'),
    '---\nid: ' + id + '\ntyp: ' + type + '\n' + extra + '---\n' + body + '\n');
  write('session-1', 'session', '# Erstes Kapitel', [
    'sessionnummer: 1', 'momente:', '  - ereignisse:',
    '      - titel: Das Holz fault', '        straenge: [verderbnis-fichtenwall]', '',
  ].join('\n'));
  const session4 = [
    'sessionnummer: 4', 'momente:', '  - ereignisse:', '      - artikel: zeugenbericht',
    '      - szene: am-dorfplatz', '        titel: Begegnung auf dem Platz',
    '        zusammenfassung: Die Gruppe befragte einen Zeugen.', '        straenge: [zeugen]',
    '  - ereignisse:', '      - artikel: befreiung-der-aeltesten', '        abschluesse: [verderbnis-fichtenwall]',
    '  - ereignisse:', '      - artikel: buergermeisterwahl-tannwacht', '',
  ].join('\n');
  write('session-4', 'session', '# Kapitel\n\n### Am *Dorfplatz*\n\nZusammenhängende Prosa.\n\n<!-- anker: am-dorfplatz -->', session4);
  write('befreiung-der-aeltesten', 'ereignis', '# Befreiung\n\nDer Wald wurde frei.\nDie Gruppe kehrte zurück.');
  write('buergermeisterwahl-tannwacht', 'ereignis', '# Wahl');
  write('zeugenbericht', 'ereignis', '# Zeugenbericht');
  write('verderbnis-fichtenwall', 'handlungsstrang', '# Verderbnis im Fichtenwall\n\n## Etappen\n\n1. [Zeugenbericht](zeugenbericht.md)\n2. [Befreiung](befreiung-der-aeltesten.md)', 'erstellt_am: "2026-12-15"\n');
  write('handlungsstrang-buergermeisterwahl-tannwacht', 'handlungsstrang', '# Bürgermeisterwahl in Tannwacht\n\n## Etappen\n\n1. [Wahl](buergermeisterwahl-tannwacht.md)', 'erstellt_am: "2026-12-16"\n');
  write('zeugen', 'handlungsstrang', '# Zeugen\n\n## Etappen\n\n1. [Zeugenbericht](zeugenbericht.md)');
  const output = path.join(fixture.directory, 'threads.html');
  fixture.run('preview', '--output', output);
  const dom = new JSDOM(fs.readFileSync(output, 'utf8'), {
    url: 'https://delkareth.test/#handlungsstraenge/4', runScripts: 'dangerously',
    beforeParse(browser) {
      browser.Element.prototype.getBoundingClientRect = function () {
        if (this.classList.contains('thread-graph')) return { top: 0, width: 160, height: 1000 };
        const elements = [...browser.document.querySelectorAll('.thread-session h2, .thread-event')];
        return { top: elements.indexOf(this) * 60 + 12, width: 200, height: 40 };
      };
    },
  });
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.equal(doc.querySelector('#threads').hidden, false);
  assert.equal(doc.activeElement.id, 'thread-session-4');
  assert.equal(doc.querySelector('#chapter-timeline').getAttribute('aria-current'), 'page');
  assert.equal(doc.querySelector('[data-thread-session="1"]').hidden, false);
  assert.match(doc.querySelector('#thread-summary').textContent, /3 Handlungsstränge/);
  assert.match(doc.querySelector('.thread-statuses').textContent, /FichtenwallAbgeschlossen · Session 4/);
  assert.match(doc.querySelector('.thread-statuses').textContent, /Bürgermeisterwahl in TannwachtOffen/);
  assert.doesNotMatch(doc.querySelector('.thread-key').textContent, /\bMain\b/);
  const ending = doc.querySelector('[data-thread-endings="verderbnis-fichtenwall"]').closest('.thread-moment');
  assert.match(ending.querySelector('.thread-event').textContent, /Fichtenwall · AbschlussBefreiung/);
  const graph = doc.querySelector('.thread-graph');
  const branch = (id) => graph.querySelector('[data-graph-branch="' + id + '"]');
  const fichtenwallPath = branch('verderbnis-fichtenwall').getAttribute('d');
  const junction = graph.querySelector('circle[data-graph-node="shared"]');
  const endpoint = graph.querySelector('rect[data-graph-node="end"]');
  assert.match(fichtenwallPath, /^M 9 .* C /);
  assert.ok(fichtenwallPath.endsWith(' ' + (Number(endpoint.getAttribute('x')) + 4.5) + ' ' + (Number(endpoint.getAttribute('y')) + 4.5)));
  assert.equal(Number(endpoint.getAttribute('x')) + 4.5, 9);
  assert.ok(branch('zeugen').getAttribute('d').startsWith(
    'M ' + junction.getAttribute('cx') + ' ' + junction.getAttribute('cy') + ' C '));
  const election = 'handlungsstrang-buergermeisterwahl-tannwacht';
  assert.match(branch(election).getAttribute('d'), /^M 9 .* C /);
  assert.equal(graph.querySelectorAll('[data-graph-branch]').length, 3);
  assert.notEqual(branch('zeugen').dataset.graphLane, branch('verderbnis-fichtenwall').dataset.graphLane);
  assert.equal(branch(election).dataset.graphLane, branch('verderbnis-fichtenwall').dataset.graphLane);
  assert.match(doc.getElementById('session-4.md').querySelector('.prose').textContent, /Zusammenhängende Prosa/);
  const parallel = doc.querySelector('[data-thread-session="4"] .thread-moment');
  assert.equal(parallel.querySelector('.thread-context').textContent, 'Parallel');
  assert.deepEqual([...parallel.querySelectorAll('.thread-event-title')].map((link) => link.textContent), ['Zeugenbericht', 'Am Dorfplatz']);
  assert.equal(parallel.querySelector('.thread-event-title em').textContent, 'Dorfplatz');
  assert.equal(parallel.querySelector('.thread-event-summary').textContent, 'Die Gruppe befragte einen Zeugen.');
  assert.equal(ending.querySelector('.thread-event-summary').textContent, 'Der Wald wurde frei. Die Gruppe kehrte zurück.');
  assert.equal(parallel.querySelector('.thread-event').querySelectorAll('.thread-tag').length, 2);

  assert.equal(doc.querySelector('#threads select'), null);
  const threadSearch = doc.querySelector('.mast > #thread-search');
  const chronicleSearch = doc.querySelector('#chronicle-search');
  assert.equal(threadSearch.hidden, false);
  assert.equal(chronicleSearch.hidden, true);
  const search = threadSearch.querySelector('input');
  const results = doc.querySelector('#thread-search-results');
  const query = (value) => {
    search.value = value;
    search.dispatchEvent(new dom.window.Event('input'));
    return [...results.querySelectorAll('a')];
  };
  assert.equal(results.hidden, true);
  assert.deepEqual(query('  ZEUGEN  ').map((link) => [link.textContent, link.hash]), [
    ['ZeugenHandlungsstrang', '#zeitachse/quest/zeugen'],
    ['ZeugenberichtEreignis · Session 4', '#session-4.md'],
  ]);
  assert.equal(query('Holz')[0].hash, '#session-1.md');
  assert.equal(doc.querySelector('[data-thread-session="1"]').hidden, false);
  assert.equal(query('unbekannt').length, 0);
  assert.equal(results.querySelector('p').hidden, false);
  assert.match(query('Begegnung auf dem Platz')[0].textContent, /Am Dorfplatz/);
  const sceneResult = query('am   dorfplatz')[0];
  assert.match(sceneResult.textContent, /Am Dorfplatz/);
  assert.equal(sceneResult.hash, '#session-4.md#am-dorfplatz');
  sceneResult.focus();
  sceneResult.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(doc.activeElement, search);
  assert.equal(results.hidden, true);
  const sceneOpen = new Promise((resolve) => dom.window.addEventListener('hashchange', resolve, { once: true }));
  query('dorfplatz')[0].click();
  await sceneOpen;
  assert.equal(doc.activeElement.dataset.scene, 'am-dorfplatz');
  assert.equal(results.hidden, true);
  assert.equal(threadSearch.hidden, true);
  assert.equal(chronicleSearch.hidden, false);
  const threadsOpen = new Promise((resolve) => dom.window.addEventListener('hashchange', resolve, { once: true }));
  dom.window.location.hash = 'handlungsstraenge/4';
  await threadsOpen;
  assert.equal(threadSearch.hidden, false);
  assert.equal(chronicleSearch.hidden, true);
  assert.equal(search.value, '');

  const navigate = async (file) => {
    const changed = new Promise((resolve) => dom.window.addEventListener('hashchange', resolve, { once: true }));
    dom.window.location.hash = file;
    await changed;
    return [...doc.querySelectorAll('.contents [data-chapter-strands]:not([hidden]) a')].map((link) => link.textContent);
  };
  assert.deepEqual(await navigate('session-1.md'), ['Verderbnis im Fichtenwall']);
  assert.deepEqual(await navigate('session-4.md'), ['Verderbnis im Fichtenwall', 'Bürgermeisterwahl in Tannwacht', 'Zeugen']);
  fixture.run('export', '--output', output);
  const published = fs.readFileSync(output, 'utf8');
  assert.match(published, /id="chapter-timeline"/);
  assert.match(published, /Abgeschlossen · Session 4/);
  assert.match(published, /data-thread-members="verderbnis-fichtenwall zeugen"/);
  write('session-4', 'session', '# Kapitel\n\n### Am Dorfplatz', session4 +
    '  - ereignisse:\n      - titel: Zu spät\n        straenge: [verderbnis-fichtenwall]\n');
  assert.match(fixture.fail('check').stderr, /folgt auf den Abschluss/);
});

test('Der öffentliche Export enthält alle Wiki-Artikel und prüft ihre Links', (t) => {
  const fixture = sandbox(t);
  const write = (file, content) => fs.writeFileSync(path.join(fixture.wiki, file), content);
  const article = '---\nid: fluss\ntyp: ort\n---\n# Am Fluss\n';
  write('fluss.md', article + '\n[Die alte Brücke](bruecke.md)\n');
  write('bruecke.md', '---\nid: bruecke\ntyp: ort\n---\n# Die Brücke\n');
  fixture.run('export');
  const output = path.join(fixture.directory, '.delkareth', 'pages', 'index.html');
  const published = fs.readFileSync(output, 'utf8');
  const { window } = new JSDOM(published);
  t.after(() => window.close());
  const { document } = window;
  assert.deepEqual([...document.querySelectorAll('#pages article')].map(({ id }) => id), ['bruecke.md', 'fluss.md', 'index.md']);
  assert.equal(document.getElementById('fluss.md').querySelector('.prose a[href="#bruecke.md"]').textContent,
    'Die alte Brücke');
  assert.equal(document.getElementById('position-editor'), null);

  write('fluss.md', article + '\n[Die alte Brücke](fehlt.md)\n');
  const result = fixture.fail('export');
  assert.equal(result.status, 1);
  assert.match(result.stderr.toString(), /fluss\.md[^\n]*fehlt\.md/);
  assert.equal(fs.readFileSync(output, 'utf8'), published);
});

test('Wiki-Übersichten verlinken Unterordner und Artikel und listen sonstige Dateien', async (t) => {
  const fixture = sandbox(t);
  const nested = 'Karten & Bilder/Äussere Karte';
  fs.mkdirSync(path.join(fixture.wiki, nested, 'Leer'), { recursive: true });
  fs.writeFileSync(path.join(fixture.wiki, nested, 'karte [alt].md'),
    '---\nid: alte-karte\ntyp: karte\n---\n# Alte Karte\n\n[Übersicht](index.md)\n');
  fs.writeFileSync(path.join(fixture.wiki, nested, 'karte.png'), '');
  const draft = fixture.draft('abend', ['typ: session', 'sessionnummer: 3'], '# Ein neuer Abend\n');
  const output = path.join(fixture.directory, 'preview.html');
  fixture.run('check');
  fixture.run('preview', ...draft, '--output', output);
  const { window } = new JSDOM(fs.readFileSync(output, 'utf8'), {
    url: 'file:///preview.html', runScripts: 'dangerously',
  });
  t.after(() => window.close());
  const document = window.document;
  async function follow(link, file) {
    const navigated = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
    link.click();
    await navigated;
    assert.equal(document.querySelector('.chapter-copy article:not([hidden])').id, file);
  }
  assert.equal(document.querySelector('.chapter-copy article').id, 'Kampagne/Session/session-3.md');
  await follow(document.querySelector('.wiki-contents-link'), 'index.md');
  const folder = 'Karten & Bilder/index.md';
  await follow(document.getElementById('index.md').querySelector('[data-wiki-file="' + folder + '"]'), folder);
  const overview = nested + '/index.md';
  await follow(document.getElementById(folder).querySelector('[data-wiki-file="' + overview + '"]'), overview);
  const [folders, files] = document.getElementById(overview).querySelectorAll('.directory-group');
  assert.equal(folders.querySelector('h2').textContent, 'Ordner');
  assert.equal(files.querySelector('h2').textContent, 'Dateien');
  assert.equal(files.querySelector('a').textContent, 'Alte Karte');
  assert.equal(files.querySelector('small').textContent, 'karte [alt].md');
  assert.match(files.textContent, /karte\.png/);
  assert.match(document.getElementById(nested + '/Leer/index.md').textContent, /Dieser Ordner ist leer/);
  assert.ok(document.getElementById('Kampagne/Session/index.md').querySelector('[data-wiki-file="Kampagne/Session/session-3.md"]'));
  assert.equal(fs.existsSync(path.join(fixture.wiki, 'index.md')), false);
});

test('Der Recap zu Session 4 erzeugt Einträge und Links und kann erneut verarbeitet werden', (t) => {
  const fixture = sandbox(t);
  fs.cpSync(path.join(repo, 'wiki'), fixture.wiki, { recursive: true });
  const original = (file) => fs.readFileSync(path.join(repo, 'wiki', file), 'utf8')
    .replaceAll('\r\n', '\n').replace(/^---\n[\s\S]*?\n---\n/, '');
  for (const file of [recapFile, bowFile, jasperFile]) fs.unlinkSync(path.join(fixture.wiki, file));

  const intake = original(recapFile)
    .replace('*[Bogen der Ältesten](../../../Gegenst%C3%A4nde/bogen-der-aeltesten.md)*', '*Bogen der Ältesten*')
    .replace('[Jasper](../../../Charaktere/NPCs/jasper.md)', 'Jasper')
    .replace('[Aurin](../../../Charaktere/Spielercharaktere/vyranrakis-aurin.md)', 'Aurin');
  assert.notEqual(intake, original(recapFile));
  const sessionSource = 'quellen: [{ziel: session-4, text: Session 4 – Die Narbe der Ältesten}]';
  const drafts = [
    ...fixture.draft('session-4', ['id: session-4', 'typ: recap', 'hauptartikel: die-narbe-der-aeltesten'], intake),
    ...fixture.draft('bogen', ['typ: gegenstand', sessionSource], original(bowFile)),
    ...fixture.draft('jasper', ['typ: person', 'untertyp: npc', 'ortsbezuege: [tannwacht]', sessionSource], original(jasperFile)),
    ...fixture.draft('aurin', ['id: vyranrakis-aurin', 'typ: person', 'untertyp: spielercharakter', 'aliase: [Aurin]'], original(aurinFile)),
  ];
  const plan = JSON.parse(fixture.run('plan', ...drafts));
  assert.deepEqual(plan['entwürfe'].filter(({ neu }) => neu).map(({ file }) => file).sort(),
    [recapFile, bowFile, jasperFile].sort());
  assert.equal(fs.existsSync(path.join(fixture.wiki, bowFile)), false);
  for (const [label, id] of [['Bogen der Ältesten', 'bogen-der-aeltesten'], ['Jasper', 'jasper'], ['Aurin', 'vyranrakis-aurin']]) {
    assert.ok(plan['vorschläge'].some((item) => item.file === recapFile && item.label === label &&
      item.status === 'eindeutig' && item.targets[0] === id), label);
  }
  const staged = path.join(fixture.directory, 'plan.html');
  fixture.run('preview', ...drafts, '--output', staged);
  assert.match(fs.readFileSync(staged, 'utf8'), /Linkprüfung/);

  const applied = JSON.parse(fixture.run('apply', ...drafts, '--accept-all'));
  assert.equal(applied.geschrieben.length, 4);
  assert.ok(applied.linksAngelegt >= 3);
  assert.ok(fixture.read(recapFile).includes('[Bogen der Ältesten](../../../Gegenst%C3%A4nde/bogen-der-aeltesten.md)'));
  assert.ok(fixture.read(recapFile).includes('[Jasper](../../../Charaktere/NPCs/jasper.md)'));
  assert.ok(fixture.read(recapFile).includes('[Aurin](../../../Charaktere/Spielercharaktere/vyranrakis-aurin.md)'));
  const after = fixture.read(recapFile);
  assert.deepEqual(JSON.parse(fixture.run('apply', ...drafts, '--accept-all')).geschrieben, []);
  assert.deepEqual(JSON.parse(fixture.run('apply', ...drafts)).geschrieben, []);
  assert.equal(fixture.read(recapFile), after);
  const check = JSON.parse(fixture.run('check'));
  const baseline = JSON.parse(execFileSync(process.execPath, [cli, 'check'], { cwd: repo, encoding: 'utf8' }));
  assert.equal(check.dateien, baseline.dateien);
  assert.ok(check.links >= baseline.links);

  const preview = path.join(fixture.directory, 'preview.html');
  fixture.run('preview', '--output', preview);
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on('jsdomError', (error) => errors.push(error));
  const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'file:///preview.html#' + encodeURIComponent(bowFile),
    runScripts: 'dangerously', virtualConsole,
  });
  t.after(() => window.close());
  assert.deepEqual(errors, []);
  assert.equal(window.document.querySelector('article:not([hidden]) h1').textContent, 'Bogen der Ältesten');
  assert.match(window.document.querySelector('article:not([hidden])').textContent, /Weitere Rückverweise.*Die Narbe der Ältesten/s);
  assert.equal(window.document.querySelectorAll('#chapter-list [data-toc-file]').length, 4);
  assert.ok(window.document.querySelector('#chapter-timeline'));
  assert.match(window.document.getElementById('Geographie/Städte & Dörfer/tannwacht.md').textContent, /ehemalige Bürgermeisterin.*Hesta Rell/s);
});

test('Mehrdeutige Aliasse bleiben offen, und vorhandene Links und Code bleiben erhalten', (t) => {
  const fixture = sandbox(t);
  const drafts = [
    ...fixture.draft('a', ['typ: person', 'aliase: [Wache]'], '# Alva\n'),
    ...fixture.draft('b', ['typ: person', 'aliase: [Wache]'], '# Bela\n'),
    ...fixture.draft('scene', ['typ: ort'], '# Turm\n\nWache traf Alva. Alva blieb. `Alva` und [Bela](../../Charaktere/NPCs/bela.md). [Bela](../../Charaktere/NPCs/./bela.md) ging.\n'),
  ];
  const { vorschläge: proposed } = JSON.parse(fixture.run('plan', ...drafts));
  assert.equal(proposed.length, 2);
  const ambiguous = proposed.find(({ label }) => label === 'Wache');
  assert.equal(ambiguous.status, 'rueckfrage');
  assert.deepEqual(ambiguous.targets, ['alva', 'bela']);
  assert.equal(fixture.fail('apply', ...drafts, '--accept', ambiguous.confirmation).status, 1);
  assert.equal(fs.existsSync(path.join(fixture.wiki, 'Geographie/Schauplätze/turm.md')), false);
  const accepted = proposed.find(({ label }) => label === 'Alva').confirmation;
  const result = JSON.parse(fixture.run('apply', ...drafts, '--accept', accepted));
  assert.equal(result.linksAngelegt, 1);
  assert.equal(result.wiederholteLinksEntfernt, 1);
  assert.equal(result.offen[0].label, 'Wache');
  assert.match(fixture.read('Geographie/Schauplätze/turm.md'),
    /Wache traf \[Alva\]\(\.\.\/\.\.\/Charaktere\/NPCs\/alva\.md\)\. Alva blieb\. `Alva` und \[Bela\]\(\.\.\/\.\.\/Charaktere\/NPCs\/bela\.md\)\. Bela ging\./);
});

test('Codeblöcke behalten Leerzeilen und bleiben von der Linkprüfung ausgenommen', (t) => {
  const fixture = sandbox(t);
  const code = ['', 'Alva <b>', '', '~~~', '[Fehlt](fehlt.md)', '<!-- nur ein Beispiel'];
  const guide = 'leitfaden.md';
  fs.writeFileSync(path.join(fixture.wiki, 'alva.md'), '---\nid: alva\ntyp: person\n---\n# Alva\n');
  fs.writeFileSync(path.join(fixture.wiki, guide), [
    '---', 'id: leitfaden', 'typ: artikel', '---', '# Leitfaden', '',
    '  ~~~~markdown', ...code, '  ~~~~~', '', 'Hier erschien Alva.', '',
  ].join('\r\n'));

  assert.equal(JSON.parse(fixture.run('check')).links, 2);
  const { vorschläge: proposed } = JSON.parse(fixture.run('plan', '--link', guide));
  assert.equal(proposed.length, 1);
  assert.equal(proposed[0].context, 'Hier erschien Alva.');
  fixture.run('apply', '--link', guide, '--accept', proposed[0].confirmation);
  assert.match(fixture.read(guide), /Hier erschien \[Alva\]\(alva\.md\)\./);

  const output = path.join(fixture.directory, 'code.html');
  fixture.run('preview', '--output', output);
  const { window } = new JSDOM(fs.readFileSync(output, 'utf8'));
  t.after(() => window.close());
  const prose = window.document.getElementById(guide).querySelector('.prose');
  assert.equal(prose.querySelectorAll('pre').length, 1);
  assert.equal(prose.querySelector('pre code').textContent, code.join('\n'));
  assert.equal(prose.querySelector('pre code').children.length, 0);
  assert.equal(prose.querySelector('p a').textContent, 'Alva');
});

test('Die Chroniksuche findet Kapiteltitel und lesbare Fundstellen und öffnet Kapitel', { timeout: 15000 }, async (t) => {
  const fixture = sandbox(t);
  const preview = path.join(fixture.directory, 'suche.html');
  execFileSync(process.execPath, [cli, 'preview', '--output', preview], { cwd: repo });
  const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'file:///suche.html#atlas/delkareth',
    runScripts: 'dangerously',
  });
  t.after(() => window.close());
  const { document } = window;
  const chronicleSearch = document.querySelector('#chronicle-search');
  const input = document.querySelector('#chapter-search');
  const panel = document.querySelector('#chapter-search-results');
  const results = () => [...panel.querySelectorAll('a')];
  const search = (query) => {
    input.value = query;
    input.dispatchEvent(new window.Event('input'));
  };
  const navigate = async (link) => {
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
    link.click();
    await changed;
  };

  assert.equal(chronicleSearch.hidden, true);
  assert.equal(document.querySelector('.trail').hidden, false);
  await navigate(document.querySelector('#nav-chronik'));
  assert.equal(document.querySelector('#threads').hidden, false);
  await navigate(document.querySelector('#chapter-list [data-toc-file]'));
  assert.equal(chronicleSearch.hidden, false);
  assert.equal(document.querySelector('.trail').hidden, true);
  assert.equal(panel.hidden, true);

  search('  MAerun  ');
  assert.equal(panel.hidden, false);
  assert.deepEqual(results().map((link) => link.querySelector('strong').textContent), [
    'Session 1 · Schatten der Vergangenheit',
    'Session 2 · Schwarze Fäden',
    'Session 3 · Der Gesang des Hirsches',
    'Session 4 · Die Narbe der Ältesten',
  ]);
  assert.ok(results().every((link) => /Maerun/.test(link.querySelector('span').textContent)));
  search('session 2 · schwarze   FÄDEN');
  assert.deepEqual(results().map((link) => link.hash), ['#' + encodeURIComponent('Kampagne/Session/session-2.md')]);
  search('www.worldanvil.com');
  assert.equal(panel.querySelector('p').textContent, 'Keine Kapitel gefunden');
  assert.equal(panel.querySelector('p').hidden, false);
  assert.deepEqual(results(), []);
  search('  ');
  assert.equal(panel.hidden, true);

  search('Maerun');
  results()[0].focus();
  results()[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(panel.hidden, true);
  assert.equal(document.activeElement, input);
  search('Maerun');
  const target = results()[1];
  await navigate(target);
  assert.equal(document.querySelector('#nav-chronik').getAttribute('aria-current'), 'page');
  assert.equal(document.querySelector('#chapter').hidden, false);
  assert.equal(panel.hidden, true);
  assert.equal(input.value, '');
  assert.equal(document.activeElement.textContent, 'Schwarze Fäden');

  search('Session 2 · Schwarze Fäden');
  results()[0].click();
  assert.equal(panel.hidden, true);
  assert.equal(document.activeElement.textContent, 'Schwarze Fäden');
});

test('Session 1 verlinkt Tannwacht in beiden Ansichten und führt über den Kapitelverweis zurück', { timeout: 15000 }, async (t) => {
  const fixture = sandbox(t);
  const preview = path.join(fixture.directory, 'pilot.html');
  execFileSync(process.execPath, [cli, 'preview', '--output', preview], { cwd: repo });
  const chapter = 'Kampagne/Session/session-1.md';
  const tannwacht = 'Geographie/Städte & Dörfer/tannwacht.md';
  const diagnostics = new VirtualConsole();
  const errors = [];
  const scrollTargets = [];
  diagnostics.on('jsdomError', (error) => errors.push(error));
  const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'https://delkareth.test/pilot.html#' + encodeURIComponent(chapter),
    runScripts: 'dangerously',
    virtualConsole: diagnostics,
    beforeParse(browser) {
      browser.localStorage.setItem('delkareth-reading-position', 'Kampagne/Session/session-2.md');
      browser.matchMedia = (query) => ({ matches: query === '(max-width: 620px)' });
      browser.HTMLElement.prototype.scrollIntoView = function () { scrollTargets.push(this.id); };
    },
  });
  t.after(() => window.close());
  const { document } = window;
  const article = () => document.querySelector('article:not([hidden])');
  const linkNamed = (root, label) => [...root.querySelectorAll('a')].find((anchor) => anchor.textContent.trim() === label);
  const visibleLink = (root, label) => {
    const link = linkNamed(root, label);
    return link?.closest('[hidden]') ? undefined : link;
  };
  const changed = () => new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
  const click = async (anchor) => {
    assert.ok(anchor, 'Der erwartete Link fehlt.');
    const navigated = changed();
    anchor.click();
    await navigated;
  };
  const back = async () => {
    const navigated = changed();
    window.history.back();
    await navigated;
  };
  const direct = async (hash) => {
    if (window.location.hash === hash) return;
    const navigated = changed();
    window.location.hash = hash;
    await navigated;
  };

  assert.equal(article().id, chapter);
  assert.equal(linkNamed(article().querySelector('.prose'), 'Recap lesen'), undefined);
  await click(visibleLink(article().querySelector('.article-details'), 'Recap lesen'));
  assert.equal(article().id, 'Kampagne/Session/Recap/session-1.md');
  assert.equal(article().querySelector('.chapter-nav'), null);
  await click(linkNamed(article(), 'Session 1 · Schatten der Vergangenheit · In der Chronik'));
  assert.equal(article().id, chapter);
  assert.equal(window.localStorage.getItem('delkareth-reading-position'), chapter);
  assert.equal(document.getElementById('atlas').hidden, true);
  document.getElementById('chapter').scrollTop = 200;
  await click(linkNamed(article().querySelector('.prose'), 'Tannwacht'));
  assert.equal(article().id, tannwacht);
  assert.equal(document.getElementById('atlas').hidden, true);
  assert.equal(document.getElementById('chapter').scrollTop, 0);
  await click(visibleLink(article(), 'Tannwacht im Atlas'));

  assert.equal(document.getElementById('atlas').hidden, false);
  assert.equal(article().id, tannwacht);
  assert.equal(document.getElementById('atlas-register').hidden, false);
  assert.equal(document.getElementById('toggle-register').getAttribute('aria-expanded'), 'true');
  assert.equal(scrollTargets.at(-1), 'atlas-register');
  scrollTargets.length = 0;
  document.querySelector('#atlas-marker').click();
  assert.deepEqual(scrollTargets, ['atlas-register']);
  assert.equal(document.querySelector('#atlas-marker').getAttribute('aria-current'), 'location');
  assert.equal(document.getElementById('atlas-map').dataset.level, '1');
  const maps = [...document.querySelectorAll('.sheet .map-geography')];
  assert.equal(maps.length, 8);
  assert.equal(document.querySelectorAll('.sheet img, .sheet image').length, 0);
  assert.ok(document.querySelector('#atlas-world-geometry #valryndor'));
  assert.deepEqual(maps.slice(0, 2).map((map) => map.querySelector('use').getAttribute('href')),
    ['#atlas-world-geometry', '#atlas-world-geometry']);
  assert.deepEqual(maps.slice(0, 2).map((map) => map.getAttribute('viewBox')),
    ['0 0 2500 1900', '895 875 610 660']);
  assert.deepEqual(maps.map((map) => map.parentElement.dataset.widthMiles),
    ['1250', '305', ...Array(6).fill(undefined)]);
  assert.equal(document.querySelector('#atlas-world-geometry #delkareth-scale'), null);
  assert.equal(document.querySelector('#atlas-world-geometry g[stroke="#544029"]').querySelectorAll('rect').length, 2);
  assert.equal(maps[1].querySelectorAll('.crop-frame > rect').length, 2);
  assert.equal(document.querySelector('.zoom-buttons').nextElementSibling.id, 'map-scale');
  assert.ok(maps.slice(2).every((map) => map.querySelectorAll('g[stroke="#544029"] > rect').length === 2));
  for (const place of ['hirschruh', 'weidenfurt', 'sonnenfurt', 'bruchfeld', 'lyskilde']) {
    const pin = maps[1].parentElement.querySelector('.pin[data-place="' + place + '"]');
    assert.equal(pin.hash, '#atlas/' + place);
    assert.ok(!document.querySelector('#atlas-world-geometry').textContent.includes(pin.getAttribute('aria-label')));
  }
  const route = document.querySelector('.sheet[data-sheet="1"] [data-route-path="route-tannwacht-aurelion"]');
  assert.equal(route.getAttribute('viewBox'), maps[1].getAttribute('viewBox'));
  assert.equal(route.querySelector('path').getAttribute('d'),
    document.querySelector('#atlas-world-geometry #route-tannwacht-aurelion').getAttribute('d'));
  assert.ok(document.querySelector('.sheet[data-sheet="3"] [data-route-path="tannwacht-weg-dorfplatz-taverne"]'));
  const mapLinks = document.getElementById('Karten/delkareth.md').querySelectorAll('.prose a');
  assert.equal(mapLinks[0].getAttribute('href'), '#atlas/delkareth');
  assert.match(mapLinks[1].getAttribute('href'), /\/scripts\/assets\/chronikband\/delkareth\.svg$/);
  assert.equal(document.getElementById('Geographie/Länder/valryndor.md')
    .querySelector('.prose a[href="#atlas/valryndor"]').textContent, 'Regionalkarte von Valryndor im Atlas öffnen');
  assert.ok(maps[2].querySelector('#fichtenwall-trees'));
  assert.ok(maps[3].querySelector('#tannwacht-trees'));
  assert.ok(maps[4].querySelector('#tavern-floor'));
  assert.equal(document.querySelector('#atlas-marker').getAttribute('aria-label'), 'Tannwacht');
  assert.match(article().textContent, /ehemalige Bürgermeisterin\s+·\s+Hesta Rell/);
  await click(linkNamed(article(), 'Hesta Rell'));
  assert.equal(article().querySelector('h1').textContent, 'Hesta Rell');
  assert.equal(document.getElementById('atlas').hidden, false);
  assert.equal(document.getElementById('atlas-map').dataset.level, '1');
  await back();
  assert.equal(article().id, tannwacht);
  assert.equal(window.localStorage.getItem('delkareth-reading-position'), tannwacht);
  await click(linkNamed(article(), 'Session 1 · Schatten der Vergangenheit · In der Chronik'));
  await back();
  await click(visibleLink(article(), 'Ganzer Artikel'));
  assert.equal(document.getElementById('chapter').hidden, false);
  assert.equal(article().id, tannwacht);
  assert.equal(window.localStorage.getItem('delkareth-reading-position'), tannwacht);
  await back();
  await click(document.getElementById('nav-chronik'));
  assert.equal(article().id, tannwacht);
  assert.equal(document.getElementById('chapter').hidden, false);
  await back();
  assert.equal(document.getElementById('atlas').hidden, false);
  assert.equal(article().id, tannwacht);
  await click(linkNamed(article(), 'Session 1 · Schatten der Vergangenheit · In der Chronik'));
  assert.equal(article().id, chapter);
  assert.equal(document.getElementById('atlas').hidden, true);
  assert.equal(document.getElementById('nav-chronik').getAttribute('aria-current'), 'page');
  assert.equal(document.querySelector('.contents [aria-current="page"]').textContent, 'ISchatten der Vergangenheit');
  const contents = document.querySelector('.toc-toggle');
  contents.click();
  assert.equal(contents.getAttribute('aria-expanded'), 'true');

  await click(linkNamed(document.querySelector('.chapter-map'), 'Tannwacht im Atlas ↗'));
  await click(linkNamed(document.querySelector('.trail'), 'Delkareth'));
  await direct('#atlas/valryndor');
  const marker = document.getElementById('atlas-marker');
  assert.equal(marker.hasAttribute('hidden'), false);
  await click(marker);
  assert.equal(article().id, tannwacht);
  const zoom = document.getElementById('zoom-in');
  assert.equal(zoom.disabled, false);
  const zoomed = changed();
  zoom.click();
  await zoomed;
  assert.equal(document.getElementById('atlas-map').dataset.level, '3');
  assert.equal(document.getElementById('atlas-register').hidden, false);
  assert.equal(article().querySelector('h1').textContent, 'Tannwacht');
  assert.equal(visibleLink(article(), 'Hineinzoomen'), undefined);
  assert.equal(zoom.disabled, true);

  const search = document.getElementById('search');
  search.value = 'bogen der ältesten';
  search.dispatchEvent(new window.Event('input'));
  await click(document.querySelector('.search-results li:not([hidden]) a'));
  assert.equal(article().id, bowFile);
  assert.equal(document.getElementById('atlas-map').dataset.level, '3');
  assert.equal(document.querySelector('.pin[aria-current]'), null);

  const targets = [...document.querySelectorAll('.pin')].map((pin) => [
    pin.getAttribute('href'), pin.dataset.place, pin.closest('.sheet').dataset.sheet,
  ]);
  targets.push(['#atlas/delkareth/eintrag', null, '0']);
  for (const [atlasHref, markerId, level] of targets) {
    await direct(atlasHref);
    const file = article().id;
    const heading = article().querySelector('h1').textContent;
    const articleHref = '#' + encodeURIComponent(file);
    const sceneHref = JSON.parse(document.getElementById('preview-model').textContent).articleDestinations[file];
    assert.equal(document.getElementById('atlas-map').dataset.level, level);
    assert.equal(document.getElementById('atlas-register').hidden, false);
    assert.equal(document.querySelector('.pin[aria-current]')?.dataset.place ?? null, markerId);
    assert.equal(visibleLink(article(), heading + ' im Atlas'), undefined);
    assert.equal(visibleLink(article(), sceneHref ? 'Szene lesen' : 'Ganzer Artikel')?.getAttribute('href'), sceneHref ?? articleHref);
    await direct(articleHref);
    assert.equal(document.getElementById('chapter').hidden, false);
    if (sceneHref) {
      const [sceneFile, scene] = sceneHref.slice(1).split('#').map(decodeURIComponent);
      assert.equal(article().id, sceneFile);
      assert.equal(document.activeElement.dataset.scene, scene);
      continue;
    }
    assert.equal(article().id, file);
    assert.equal(visibleLink(article(), heading + ' im Atlas')?.getAttribute('href'), atlasHref);
    assert.equal(visibleLink(article(), 'Ganzer Artikel'), undefined);
    assert.equal(visibleLink(article(), 'Hineinzoomen'), undefined);
  }
  assert.deepEqual(errors, []);
});

test('Der Atlas startet mit dem am besten verknüpften Weltkartenmarker und wählt auf freier Karte den Kartenort', async (t) => {
  const fixture = sandbox(t);
  function write(file, content) {
    const destination = path.join(fixture.wiki, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, content);
  }
  write('Geographie/delkareth.md', '---\nid: delkareth\ntyp: gebiet\n---\n# Delkareth');
  write('Geographie/Länder/valryndor.md', '---\nid: valryndor\ntyp: gebiet\n' +
    'karte: {id: delkareth, x: 53, y: 47}\n---\n# Valryndor');
  write('Geographie/Länder/eldarion.md', '---\nid: eldarion\ntyp: gebiet\n' +
    'karte: {id: delkareth, x: 30, y: 40}\n---\n# Eldarion');
  write('Geographie/Schauplätze/aurelion.md', '---\nid: aurelion\ntyp: ort\n---\n# Aurelion');
  write('Geographie/Schauplätze/tannwacht.md', '---\nid: tannwacht\ntyp: ort\n' +
    'uebergeordnet: valryndor\nkarte: {id: valryndor, x: 35, y: 47}\n---\n# Tannwacht');
  write('Geographie/Schauplätze/steintor.md', '---\nid: steintor\ntyp: ort\n---\n# Steintor');
  const chapter = 'Kampagne/Session/session-1.md';
  write(chapter, '---\nid: session-1\ntyp: session\nsessionnummer: 1\nschauplaetze: [tannwacht]\n---\n' +
    '# Ankunft in Tannwacht\n\n[Tannwacht](../../Geographie/Schaupl%C3%A4tze/tannwacht.md) in ' +
    '[Valryndor](../../Geographie/L%C3%A4nder/valryndor.md)');
  const preview = path.join(fixture.directory, 'auswahl.html');
  fixture.run('preview', '--output', preview);
  const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'https://delkareth.example/auswahl.html', runScripts: 'dangerously',
  });
  t.after(() => window.close());
  const { document } = window;
  const register = document.getElementById('atlas-register');
  const toggle = document.getElementById('toggle-register');
  assert.equal(toggle.parentElement, document.getElementById('atlas-map'));
  assert.equal(toggle.getAttribute('aria-controls'), register.id);
  const selected = () => document.querySelector('.pin[aria-current]')?.dataset.place;
  const registerHeading = () => register.querySelector('h1')?.textContent;
  async function navigate(action) {
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
    action();
    await changed;
  }

  assert.equal(selected(), 'valryndor');
  assert.equal(registerHeading(), 'Valryndor');
  const valryndorPin = document.querySelector('.pin[data-place="valryndor"]');
  const eldarionPin = document.querySelector('.pin[data-place="eldarion"]');
  assert.equal(valryndorPin.querySelector('.wiki-icon').innerHTML, eldarionPin.querySelector('.wiki-icon').innerHTML);
  assert.equal(valryndorPin.dataset.drill, '#atlas/valryndor');
  assert.equal(eldarionPin.hasAttribute('data-drill'), false);
  const detailHint = document.getElementById(valryndorPin.getAttribute('aria-describedby'));
  assert.equal(detailHint?.textContent, 'Detailkarte verfügbar');
  assert.equal(eldarionPin.hasAttribute('aria-describedby'), false);
  await navigate(() => eldarionPin.click());
  assert.equal(selected(), 'eldarion');
  assert.equal(registerHeading(), 'Eldarion');
  document.querySelector('.map-viewport').click();
  assert.equal(window.location.hash, '#atlas/delkareth');
  assert.equal(selected(), undefined);
  assert.equal(registerHeading(), 'Delkareth');
  await navigate(() => window.history.back());
  assert.equal(selected(), 'eldarion');
  await navigate(() => valryndorPin.click());
  assert.equal(selected(), 'valryndor');
  const registerZoom = register.querySelector('h1 + .register-zoom a');
  assert.equal(registerZoom?.textContent, 'Hineinzoomen');
  await navigate(() => registerZoom.click());
  assert.equal(selected(), undefined);
  assert.equal(registerHeading(), 'Valryndor');

  await navigate(() => { window.location.hash = '#' + encodeURIComponent(chapter); });
  await navigate(() => document.querySelector('.chapter-map a').click());
  assert.equal(selected(), 'tannwacht', 'Das ausdrückliche Atlasziel hat Vorrang');
  assert.equal(registerHeading(), 'Tannwacht');
  const explicitTarget = window.location.hash;
  toggle.click();
  assert.equal(register.hidden, true);
  assert.equal(window.location.hash, explicitTarget);
  assert.equal(selected(), 'tannwacht');
  document.getElementById('atlas-marker').click();
  assert.equal(registerHeading(), 'Tannwacht', 'Erneute Markerauswahl öffnet das Register');
  toggle.click();
  document.querySelector('.map-viewport').click();
  assert.equal(register.hidden, true);
  assert.equal(selected(), undefined);
  assert.equal(document.getElementById('zoom-in').disabled, true);
  toggle.click();
  assert.equal(registerHeading(), 'Valryndor');

  await navigate(() => { window.location.hash = '#atlas/tannwacht/karte'; });
  assert.equal(selected(), undefined);
  assert.equal(registerHeading(), 'Tannwacht', 'Der Kartenort braucht keinen Marker auf seiner Karte');
  await navigate(() => { window.location.hash = '#atlas/fichtenwall/karte'; });
  assert.equal(selected(), undefined);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(register.hidden, true);
  await navigate(() => document.getElementById('zoom-out').click());
  assert.equal(window.location.hash, '#atlas/valryndor');
  assert.equal(selected(), undefined);
  assert.equal(registerHeading(), 'Valryndor');
});

test('Die Zeitachse filtert einzelne und abgeschlossene Quests unter Beibehaltung gemeinsamer Knoten', async (t) => {
  const fixture = sandbox(t);
  fs.cpSync(path.join(repo, 'wiki'), fixture.wiki, { recursive: true });
  const sessionFile = 'Kampagne/Session/session-4.md';
  const preview = path.join(fixture.directory, 'zeitachse.html');
  fixture.run('preview', '--output', preview);
  const html = fs.readFileSync(preview, 'utf8');
  const browserErrors = [];
  const bookmarks = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => browserErrors.push(error));
  const { window } = new JSDOM(html, {
    url: 'https://delkareth.test/zeitachse.html#zeitachse', runScripts: 'dangerously', virtualConsole,
    beforeParse(browser) {
      browser.HTMLElement.prototype.scrollIntoView = function () {
        if (this.dataset.bookmark) bookmarks.push(this.dataset.bookmark);
      };
      browser.Element.prototype.getBoundingClientRect = function () {
        if (this.matches('.thread-graph')) return { left: 0, top: 0, width: 200, height: 1000 };
        if (this.matches('.thread-session h2, .thread-event')) {
          const index = [...this.closest('#threads').querySelectorAll('.thread-session h2, .thread-event')].indexOf(this);
          return { top: 30 + index * 70, height: 44 };
        }
        return { left: 0, top: 0, width: 0, height: 0 };
      };
    },
  });
  t.after(() => window.close());
  const find = (selector) => window.document.querySelector(selector);
  const navigate = (action) => new Promise((resolve) => {
    window.addEventListener('hashchange', resolve, { once: true });
    action();
  });
  const cardNamed = (name) => [...window.document.querySelectorAll('.thread-event-title')]
    .find((link) => link.textContent === name).closest('.thread-event');
  const nodes = () => find('.thread-graph').querySelectorAll('[aria-label="Die Befreiung der Ältesten"]');
  const wahl = find('[data-quest-filter="handlungsstrang-buergermeisterwahl-tannwacht"]');
  const forest = find('[data-quest-filter="verderbnis-fichtenwall"]');
  const artefacts = find('[data-quest-filter="handlungsstrang-schwarze-artefakte"]');
  const artefactPath = () => find('[data-graph-branch="handlungsstrang-schwarze-artefakte"]').getAttribute('d');
  const completed = find('#thread-show-completed');
  const liberation = cardNamed('Die Befreiung der Ältesten');
  const ritual = cardNamed('Das Blutritual in Tannwacht');

  assert.equal(find('#chapter').hidden, false);
  assert.equal(find('#chapter-timeline').getAttribute('aria-current'), 'page');
  assert.equal(find('#chapter-list li:first-child a'), find('#chapter-timeline'));
  assert.equal(find('#nav-threads'), null);
  assert.equal(find('#questlog-page'), null);
  assert.equal(find('.chapter-copy #threads').hidden, false);
  assert.ok(find('#threads > aside.entry-details > svg.thread-graph'));
  assert.equal(find('#threads > .reading-main .thread-graph'), null);
  assert.ok(find('#threads > .reading-main .thread-timeline'));
  assert.equal(find('#thread-from'), null);
  assert.equal(find('#thread-to'), null);
  const filters = find('.thread-quest-filters');
  assert.equal(filters.open, false);
  assert.equal(find('#thread-quest-count').textContent, '3 von 3 sichtbar');
  filters.querySelector('summary').click();
  assert.equal(filters.open, true);
  assert.equal(liberation.querySelectorAll('.thread-tag:not([hidden])').length, 2);
  const eventLinks = [...find('#threads').querySelectorAll('.thread-event-title')];
  const eventHeadings = new Set();
  assert.ok(eventLinks.length > 0);
  for (const link of eventLinks) {
    const [file, scene] = link.hash.slice(1).split('#').map(decodeURIComponent);
    assert.ok(scene, link.textContent);
    const heading = [...window.document.getElementById(file).querySelectorAll('[data-scene]')]
      .find((element) => element.dataset.scene === scene);
    assert.equal(link.textContent, heading.textContent);
    assert.equal(heading.tagName, 'H2');
    eventHeadings.add(heading);
  }
  const sessionHeadings = [...window.document.querySelectorAll('article[id^="Kampagne/Session/session-"] .prose :is(h2,h3,h4,h5,h6)')];
  assert.deepEqual(new Set(sessionHeadings), eventHeadings);
  assert.equal(nodes().length, 1);
  assert.equal(nodes()[0].getAttribute('href'), liberation.querySelector('a').getAttribute('href'));
  const junction = find('[aria-label="Die Spur des schwarzen Auges"] [data-graph-node="shared"]');
  assert.ok(artefactPath().startsWith(
    'M ' + junction.getAttribute('cx') + ' ' + junction.getAttribute('cy') + ' C '));

  forest.click();
  assert.equal(find('#thread-quest-count').textContent, '2 von 3 sichtbar');
  assert.equal(ritual.hidden, true);
  assert.equal(liberation.hidden, false);
  assert.equal(liberation.querySelectorAll('.thread-tag:not([hidden])').length, 1);
  assert.equal(nodes().length, 1);
  assert.equal(find('[data-graph-branch="verderbnis-fichtenwall"]'), null);
  assert.match(artefactPath(), /^M 9 /);
  wahl.click();
  assert.equal(find('#thread-quest-count').textContent, '1 von 3 sichtbar');
  assert.equal(liberation.hidden, false);
  assert.equal(nodes().length, 1);
  artefacts.click();
  assert.equal(find('#thread-quest-count').textContent, '0 von 3 sichtbar');
  assert.equal(liberation.hidden, true);
  assert.equal(nodes().length, 0);

  completed.click();
  assert.equal(forest.closest('li').hidden, true);
  completed.click();
  assert.equal(forest.closest('li').hidden, false);
  assert.equal(forest.checked, false);
  forest.click();
  completed.click();
  assert.equal(ritual.hidden, true);
  completed.click();
  assert.equal(ritual.hidden, false);
  assert.equal(wahl.checked, false);

  completed.click();
  const filterKey = 'delkareth-timeline-quest-filters';
  const saved = window.localStorage.getItem(filterKey);
  const restored = new JSDOM(html, {
    url: 'https://delkareth.test/zeitachse.html#zeitachse', runScripts: 'dangerously',
    beforeParse(browser) { browser.localStorage.setItem(filterKey, saved); },
  });
  t.after(() => restored.window.close());
  assert.equal(restored.window.document.getElementById('thread-show-completed').checked, false);
  assert.equal(restored.window.document.querySelector('.thread-quest-filters').open, false);
  filters.querySelector('summary').click();
  assert.equal(filters.open, false);

  await navigate(() => { window.location.hash = encodeURIComponent('Kampagne/Ereignisse/verderbnis-fichtenwall.md'); });
  assert.equal(find('#threads').hidden, false);
  assert.equal(forest.checked, true);
  assert.equal(ritual.hidden, false);
  assert.equal(window.document.activeElement, cardNamed('Hesta Rell berichtet vom Waldfluch').querySelector('a'));
  await navigate(() => liberation.querySelector('a').click());
  assert.equal(window.document.activeElement.dataset.scene, 'die-befreiung-der-ältesten');
  assert.match(find('.chapter-copy > article').textContent, /Gaben des Waldes/);
  const questTones = (elements) => new Map([...elements].map((element) => [
    element.hash ?? '#zeitachse/quest/' + element.dataset.threadId, element.dataset.threadTone,
  ]));
  const sceneTags = liberation.querySelectorAll('.thread-tag');
  const electionTags = cardNamed('Bürgermeisterwahl in Tannwacht').querySelectorAll('.thread-tag');
  const sceneLinks = window.document.activeElement.nextElementSibling.querySelectorAll('a');
  const chapterLinks = find('.chapter-strands:not([hidden])').querySelectorAll('a');
  assert.deepEqual(questTones(sceneLinks), questTones(sceneTags));
  assert.deepEqual(questTones(chapterLinks), questTones([...sceneTags, ...electionTags]));
  await navigate(() => window.history.back());
  assert.equal(find('#threads').hidden, false);
  await navigate(() => { window.location.hash = encodeURIComponent(sessionFile) + '#die-angekündigte-bürgermeisterwahl'; });
  assert.equal(find('.chapter-copy > article').id, sessionFile);
  await navigate(() => { window.location.hash = encodeURIComponent(sessionFile) + '#die-gaben-des-waldes'; });
  assert.equal(find('.chapter-copy > article').id, sessionFile);
  await navigate(() => { window.location.hash = encodeURIComponent('Kampagne/Session/session-1.md') + '#hesta-rells-erklärung'; });
  assert.equal(find('.chapter-copy > article').id, 'Kampagne/Session/session-1.md');
  await navigate(() => { window.location.hash = encodeURIComponent('Kampagne/Session/session-3.md') + '#tiefer-in-den-fichtenwall'; });
  assert.equal(find('.chapter-copy > article').id, 'Kampagne/Session/session-3.md');
  assert.deepEqual(bookmarks, ['die-angekündigte-bürgermeisterwahl', 'die-gaben-des-waldes', 'hesta-rells-erklärung', 'tiefer-in-den-fichtenwall']);
  assert.deepEqual(browserErrors, []);
});

test('Wiki-Koordinaten bestimmen Marker und typisierte Verbindungen auf demselben Kartenblatt', (t) => {
  const fixture = sandbox(t);
  fs.cpSync(path.join(repo, 'wiki'), fixture.wiki, { recursive: true });
  const preview = path.join(fixture.directory, 'position.html');
  const tannwacht = 'Geographie/Städte & Dörfer/tannwacht.md';
  // This scenario moves the marker and exercises the automatically drawn connection.
  fs.writeFileSync(path.join(fixture.wiki, tannwacht), fixture.read(tannwacht)
    .replace(/^    pfad: route-tannwacht-aurelion\r?\n/m, ''));
  const originalArticle = fixture.read(tannwacht);
  const originalBody = originalArticle.split(/^---\r?\n/m)[2];
  const newEntry = path.join(fixture.wiki, 'Geographie', 'Schauplätze', 'neue-furt.md');
  fs.writeFileSync(newEntry, '---\nid: neue-furt\ntyp: ort\n' +
    'karte: {id: valryndor, x: 61, y: 50, sichtbar_auf: [land], beschriftung_mobil: -12}\n' +
    'verbindungen:\n  - {ziel: aurelion, typ: handel}\n  - {ziel: aurelion, typ: fluss}\n' +
    '  - {ziel: steintor, typ: weg}\n---\n# Neue Furt\n');

  function inspectPreview() {
    fixture.run('preview', '--output', preview);
    const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
      url: 'file:///position.html#atlas/tannwacht', runScripts: 'dangerously',
    });
    t.after(() => window.close());
    return window;
  }

  const window = inspectPreview();
  const find = (selector) => window.document.querySelector(selector);
  const relationships = (file) => [...window.document.getElementById(file).querySelectorAll('.register-block')]
    .find((block) => block.querySelector('h2').textContent === 'Beziehungen');
  assert.match(relationships('Geographie/delkareth.md').textContent, /Enthält · Valryndor/);
  assert.match(relationships('Geographie/Länder/valryndor.md').textContent, /Übergeordnet · Delkareth/);
  assert.match(relationships(tannwacht).textContent, /ehemalige Bürgermeisterin · Hesta Rell/);
  const pathToTannwacht = (document) => document.querySelector('[data-connection-type="reise"] path').getAttribute('d');
  const tannwachtMarker = find('[data-sheet="1"] .pin[data-place="tannwacht"]');
  const markerCoordinates = ['--x', '--y'].map((property) =>
    tannwachtMarker.style.getPropertyValue(property).replace('%', ''));
  assert.deepEqual(pathToTannwacht(window.document).split(' ').slice(-2), markerCoordinates);
  const newMarker = find('[data-sheet="1"] .pin[data-place="neue-furt"]');
  assert.equal(newMarker.style.getPropertyValue('--mobile-label-offset'), '-12px');
  assert.equal(find('.pin[data-place="hesta-rell"]'), null);
  const routes = [...window.document.querySelectorAll('[data-endpoints="aurelion neue-furt"]')];
  assert.deepEqual(routes.map((route) => route.dataset.connectionType), ['fluss', 'handel']);
  assert.notEqual(routes[0].querySelector('path').getAttribute('d'), routes[1].querySelector('path').getAttribute('d'));
  assert.equal(find('[data-connection-type="weg"]'), null);

  find('[data-edit-position="tannwacht"]').click();
  const sheet = find('[data-sheet="1"]');
  sheet.getBoundingClientRect = () => ({ left: -100, top: 10, width: 800, height: 400 });
  sheet.setPointerCapture = () => {};
  for (const type of ['pointerdown', 'pointerup']) {
    sheet.dispatchEvent(Object.assign(new window.MouseEvent(type, { bubbles: true, clientX: 260, clientY: 138 }),
      { isPrimary: true, pointerId: 1, pointerType: 'touch' }));
  }
  sheet.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1, clientX: 260, clientY: 148 }));
  assert.equal(find('#position-command').value,
    'node scripts/wiki-workflow.cjs position --id tannwacht --karte valryndor --x 45 --y 32');
  assert.equal(fixture.read(tannwacht), originalArticle, 'Die HTML-Vorschau schreibt keine Dateien');
  const command = find('#position-command').value.split(' ').slice(2);
  assert.deepEqual(JSON.parse(fixture.run(...command)).geschrieben, [tannwacht]);
  assert.deepEqual(JSON.parse(fixture.run(...command)).geschrieben, []);
  assert.equal(fixture.read(tannwacht).split(/^---\r?\n/m)[2], originalBody);
  const updated = inspectPreview().document;
  assert.equal(updated.querySelector('#atlas-marker').style.getPropertyValue('--x'), '45%');
  assert.match(pathToTannwacht(updated), / 45 32$/);

  const invalidPosition = fixture.fail('position', '--id', 'tannwacht', '--karte', 'valryndor',
    '--x', '120', '--y', '32');
  assert.equal(invalidPosition.status, 1);
  assert.match(invalidPosition.stderr.toString(), /x\/y zwischen 0 und 100/);
  assert.match(fixture.read(tannwacht), /x: 45/);
  fs.writeFileSync(newEntry, fs.readFileSync(newEntry, 'utf8').replace('[land]', '[]'));
  const hidden = inspectPreview().document;
  assert.equal(hidden.querySelector('[data-place="neue-furt"], [data-endpoints="aurelion neue-furt"]'), null);

  const forest = 'Geographie/Wahrzeichen/fichtenwall.md';
  fs.writeFileSync(path.join(fixture.wiki, forest), fixture.read(forest).replace(
    'uebergeordnet: valryndor', 'uebergeordnet: tannwacht'));
  fixture.run('preview', '--output', preview);
  const { window: forestWindow } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'file:///position.html#atlas/fichtenwall/karte', runScripts: 'dangerously',
  });
  t.after(() => forestWindow.close());
  assert.deepEqual([...forestWindow.document.querySelectorAll('.trail [data-crumb]')].map((crumb) =>
    crumb.lastElementChild.textContent), ['Delkareth', 'Valryndor', 'Tannwacht', 'Fichtenwall']);
});

test('Kartenfilter bleiben beim Ebenenwechsel aktiv und lassen Registereinträge auffindbar', async (t) => {
  const fixture = sandbox(t);
  const preview = path.join(fixture.directory, 'filter.html');
  execFileSync(process.execPath, [cli, 'preview', '--output', preview], { cwd: repo });
  const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'https://delkareth.example/filter.html#atlas/delkareth', runScripts: 'dangerously',
  });
  t.after(() => window.close());
  const { document } = window;
  const find = (selector) => document.querySelector(selector);
  const filter = (layer) => find(`.map-filters input[value="${layer}"]`);
  const register = find('#atlas-register');
  const registerHeading = () => register.querySelector('h1')?.textContent;
  const hidden = (selector) => find(selector).hasAttribute('hidden');
  async function navigate(action) {
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
    action();
    await changed;
  }

  find('#toggle-register').click();
  assert.equal(filter('ort').disabled, false);
  assert.equal(filter('person').disabled, true);
  assert.equal(filter('ereignis').disabled, true);
  assert.equal(filter('verbindung').disabled, true);
  filter('ort').click();
  assert.equal(register.hidden, true);
  assert.equal(hidden('.map-filters'), false);
  assert.equal(hidden('.pin[data-place="valryndor"]'), true);

  await navigate(() => { window.location.hash = '#atlas/valryndor'; });
  assert.equal(filter('ort').checked, false);
  assert.equal(filter('ort').disabled, false);
  assert.equal(filter('verbindung').disabled, true);
  assert.equal(hidden('.forest-area'), true);
  assert.equal(hidden('.route'), true);
  assert.equal(registerHeading(), 'Valryndor');
  filter('ort').click();
  assert.equal(hidden('.forest-area'), false);
  assert.equal(hidden('.route'), false);
  assert.equal(filter('verbindung').disabled, false);
  filter('verbindung').click();
  assert.equal(hidden('.route'), true);
  assert.equal(hidden('#atlas-marker'), false);

  await navigate(() => { window.location.hash = '#atlas/tannwacht/karte'; });
  assert.equal(filter('person').disabled, false);
  assert.equal(filter('ereignis').disabled, false);
  assert.equal(filter('verbindung').disabled, false);
  assert.equal(filter('verbindung').checked, false);
  const visibleRoutes = () => [...document.querySelectorAll('.sheet:not([hidden]) .route:not([hidden])')];
  const visiblePaths = () => visibleRoutes().map((route) => {
    const id = route.dataset.routePath;
    assert.equal(route.querySelector('path').getAttribute('d'), document.getElementById(id).getAttribute('d'));
    return '#' + id;
  }).sort();
  assert.equal(visibleRoutes().length, 0);
  filter('verbindung').click();
  assert.deepEqual(visiblePaths(), ['#tannwacht-weg-dorfplatz-taverne', '#tannwacht-weg-taverne-huette']);
  filter('verbindung').click();
  assert.equal(visibleRoutes().length, 0);
  filter('person').click();
  assert.equal(hidden('.pin[data-place="elia-bommel"]'), true);
  assert.equal(hidden('.pin[data-place="blutritual-tannwacht"]'), false);
  filter('ereignis').click();
  assert.equal(hidden('.pin[data-place="blutritual-tannwacht"]'), true);
  assert.equal(registerHeading(), 'Tannwacht');

  const search = find('#search');
  search.value = 'Hesta Rell';
  search.dispatchEvent(new window.Event('input'));
  await navigate(() => register.querySelector('.search-results li:not([hidden]) a').click());
  assert.equal(registerHeading(), 'Hesta Rell');
  assert.match(register.querySelector('.register-excerpt').textContent, /Bürgermeisterin von Tannwacht/);
  assert.equal(find('#atlas-map').dataset.level, '3');
  assert.equal(find('.pin[aria-current]'), null);

  search.value = 'Elia Bommel';
  search.dispatchEvent(new window.Event('input'));
  await navigate(() => register.querySelector('.search-results li:not([hidden]) a').click());
  assert.equal(registerHeading(), 'Elia Bommel');
  assert.equal(hidden('.pin[data-place="elia-bommel"]'), true);
  filter('person').click();
  assert.equal(find('.pin[data-place="elia-bommel"]').getAttribute('aria-current'), 'location');
  assert.equal(hidden('.pin[data-place="elia-bommel"]'), false);
  assert.equal(hidden('.pin[data-place="blutritual-tannwacht"]'), true);

  const selectedRoute = window.location.hash;
  find('#toggle-register').click();
  await navigate(() => find('#nav-chronik').click());
  await navigate(() => find('#nav-atlas').click());
  assert.equal(window.location.hash, selectedRoute);
  assert.equal(register.hidden, true);
  assert.equal(filter('ereignis').checked, false);
  find('#toggle-register').click();
  assert.equal(registerHeading(), 'Elia Bommel');

  find('.map-viewport').click();
  await navigate(() => find('#nav-chronik').click());
  await navigate(() => find('#nav-atlas').click());
  assert.equal(find('#atlas-map').dataset.level, '3');
  assert.equal(registerHeading(), 'Tannwacht');
  assert.equal(find('.pin[aria-current]'), null);

  await navigate(() => find('#zoom-out').click());
  assert.equal(find('.pin[aria-current]').dataset.place, 'tannwacht');
  assert.equal(registerHeading(), 'Tannwacht');
  assert.equal(filter('verbindung').disabled, false);
  assert.equal(filter('verbindung').checked, false);
  assert.equal(hidden('.route'), true);

  await navigate(() => find('.pin[data-place="fichtenwall"]').click());
  await navigate(() => find('#zoom-in').click());
  assert.equal(visibleRoutes().length, 0);
  filter('verbindung').click();
  assert.deepEqual(visiblePaths(), ['#fichtenwall-weg-dornenwand-baum', '#fichtenwall-weg-lager-sumpf',
    '#fichtenwall-weg-steintor-lager', '#fichtenwall-weg-sumpf-dornenwand']);
  filter('verbindung').click();
  assert.equal(visibleRoutes().length, 0);
  await navigate(() => find('.pin[data-place="steintor"]').click());
  assert.equal(registerHeading(), 'Steintor im Fichtenwall');
  await navigate(() => find('#zoom-out').click());
  assert.equal(find('.pin[aria-current]').dataset.place, 'fichtenwall');
  assert.equal(registerHeading(), 'Fichtenwall');
  await navigate(() => find('#zoom-out').click());
  assert.equal(find('.pin[aria-current]').dataset.place, 'valryndor');
  assert.equal(registerHeading(), 'Valryndor');
  assert.equal(find('#zoom-out').disabled, true);
  await navigate(() => { window.location.hash = '#atlas/tannwacht/karte'; });
  for (const [building, occupants] of [
    ['zur-harzigen-kiefer', ['atreya', 'saint', 'tina', 'uftar', 'vyranrakis-aurin', 'witt-banter', 'zogthar-glimmerquark']],
    ['maeruns-huette', ['maerun-moosbart']],
    ['ruvens-huette', ['ruven-ash']],
    ['torvens-huette', ['torven-eichner']],
  ]) {
    await navigate(() => find(`.pin[data-place="${building}"]`).click());
    await navigate(() => find('#zoom-in').click());
    assert.equal(window.location.hash, `#atlas/${building}/karte`);
    const pins = document.querySelectorAll('.sheet:not([hidden]) .pin:not([hidden])');
    assert.deepEqual([...pins].map((pin) => pin.dataset.place).sort(), occupants);
    await navigate(() => find('#zoom-out').click());
    assert.equal(find('.pin[aria-current]').dataset.place, building);
  }

  const village = find('[data-sheet="3"]');
  Object.defineProperties(village, { offsetWidth: { value: 800 }, offsetHeight: { value: 500 } });
  const election = village.querySelector('[data-place="buergermeisterwahl-tannwacht"]');
  const square = village.querySelector('[data-place="dorfplatz-tannwacht"]');
  for (const [index, marker] of [...village.querySelectorAll('.pin')].entries()) {
    Object.defineProperties(marker, {
      offsetLeft: { value: marker === election ? 260 : marker === square ? 300 : 550 },
      offsetTop: { value: marker === election || marker === square ? 240 : 50 + index * 40 },
      offsetWidth: { value: 28 }, offsetHeight: { value: 28 },
    });
    Object.defineProperties(marker.querySelector('.pin-label'), {
      offsetLeft: { value: 35 }, offsetTop: { value: 14 },
      offsetWidth: { configurable: true, value: marker === election ? 114 : 62 }, offsetHeight: { value: 16 },
    });
  }
  filter('ereignis').click();
  assert.equal(square.hasAttribute('data-show-label'), true);
  assert.equal(election.hasAttribute('data-show-label'), true);
  const pinPosition = (pin) => ['--pin-offset-x', '--pin-offset-y'].map((key) => pin.style.getPropertyValue(key));
  const positionsBeforeSelection = [pinPosition(square), pinPosition(election)];
  assert.equal(election.hidden, false);
  election.focus();
  assert.deepEqual([pinPosition(square), pinPosition(election)], positionsBeforeSelection);
  await navigate(() => election.click());
  assert.equal(election.hasAttribute('data-show-label'), true);
  assert.deepEqual([pinPosition(square), pinPosition(election)], positionsBeforeSelection);
  assert.equal(election.querySelector('.pin-label').textContent, 'Bürgermeisterwahl');
  assert.equal(election.getAttribute('aria-label'), 'Bürgermeisterwahl in Tannwacht');

  Object.defineProperty(election.querySelector('.pin-label'), 'offsetWidth', { value: 600 });
  filter('ort').click();
  assert.equal(election.hasAttribute('data-show-label'), false);
  assert.equal(election.hidden, false);
  assert.equal(election.style.getPropertyValue('--pin-offset-x'), '0px');
  assert.equal(election.style.getPropertyValue('--pin-offset-y'), '0px');
});

test('Freier Zoom wechselt auf allen Karten nur zum Marker in der Kartenmitte', async (t) => {
  const fixture = sandbox(t);
  const preview = path.join(fixture.directory, 'atlas.html');
  execFileSync(process.execPath, [cli, 'preview', '--output', preview], { cwd: repo });
  const world = '#atlas/delkareth';
  const region = '#atlas/valryndor';
  const forest = '#atlas/fichtenwall/karte';
  const village = '#atlas/tannwacht/karte';
  const { window } = new JSDOM(fs.readFileSync(preview, 'utf8'), {
    url: 'https://delkareth.example/atlas.html' + world,
    runScripts: 'dangerously',
  });
  t.after(() => window.close());
  const viewport = window.document.querySelector('.map-viewport');
  const register = window.document.getElementById('atlas-register');
  const headings = new Map([[world, 'Delkareth'], [region, 'Valryndor'], [forest, 'Fichtenwall'], [village, 'Tannwacht']]);
  const rect = (left, top, width, height) => ({ left, top, width, height });
  viewport.getBoundingClientRect = () => rect(20, 60, 800, 500);
  Object.defineProperties(viewport, { clientWidth: { value: 800 }, clientHeight: { value: 500 } });
  for (const sheet of viewport.querySelectorAll('.sheet')) {
    Object.defineProperties(sheet, { offsetWidth: { value: 800 }, offsetHeight: { value: 500 } });
  }
  viewport.setPointerCapture = () => {};
  function pointer(type, x) {
    const event = new window.MouseEvent(type, { clientX: x, clientY: 310, bubbles: true });
    Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true } });
    viewport.dispatchEvent(event);
  }

  async function wheelAt(x, deltaY) {
    const wheel = new window.WheelEvent('wheel', { clientX: x, clientY: 310, deltaY, cancelable: true });
    // Each independent gesture starts after the wheel momentum has ended.
    Object.defineProperty(wheel, 'timeStamp', { value: nextWheelTime });
    nextWheelTime += 300;
    viewport.dispatchEvent(wheel);
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  let nextWheelTime = 1000;
  for (const [parent, target] of [[world, region], [region, forest], [region, village]]) {
    if (window.location.hash !== parent) {
      const navigation = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
      window.location.hash = parent;
      await navigation;
    }
    const marker = viewport.querySelector(`[data-drill="${target}"]`);
    assert.equal(register.hidden, false);
    assert.equal(register.querySelector('h1').textContent, headings.get(parent));
    window.document.getElementById('toggle-register').click();
    marker.getBoundingClientRect = () => rect(650, 290, 80, 40);
    await wheelAt(690, -500);
    const sheet = marker.closest('.sheet');
    const routeZoom = Number(sheet.style.getPropertyValue('--route-zoom'));
    const transformScale = Number(sheet.style.transform.match(/scale\(([^)]+)\)/)?.[1]);
    assert.ok(routeZoom > 1);
    assert.ok(Math.abs(routeZoom - transformScale) < 0.001);
    assert.equal(window.location.hash, parent, 'Randmarker bleibt auf seiner Karte');
    assert.equal(register.hidden, true, 'Zoomen innerhalb einer Ebene öffnet das Register nicht');
    pointer('pointerdown', 420);
    pointer('pointermove', 445);
    pointer('pointerup', 445);
    viewport.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 }));
    assert.equal(register.hidden, true, 'Ziehen innerhalb einer Ebene öffnet das Register nicht');
    const toggle = window.document.getElementById('toggle-register');
    toggle.click();
    assert.equal(register.querySelector('h1').textContent, headings.get(parent), 'Ziehen hebt die Auswahl nicht auf');
    toggle.click();

    marker.getBoundingClientRect = () => rect(432, 290, 80, 40);
    const places = window.document.querySelector('.map-filters input[value="ort"]');
    places.click();
    await wheelAt(690, -25);
    assert.equal(window.location.hash, parent, 'Ein ausgeblendeter Fokuspunkt öffnet keine Detailkarte');
    places.click();
    await wheelAt(690, -25);
    assert.equal(window.location.hash, target, 'Ein Marker 52 Pixel neben der Mitte öffnet die Detailkarte');
    assert.equal(register.querySelector('h1').textContent, headings.get(target));

    if (target !== region) {
      await wheelAt(420, -500);
      assert.equal(window.location.hash, target, 'Auf der Detailkarte ist freies Zoomen möglich');
    }
    marker.getBoundingClientRect = () => rect(410, 270, 80, 40);
    await wheelAt(420, 650);
    assert.equal(window.location.hash, marker.hash, 'Weiteres Herauszoomen wählt den verlassenen Ort');
    assert.equal(marker.getAttribute('aria-current'), 'location');
    assert.equal(register.querySelector('h1').textContent, headings.get(target));
    const transform = marker.closest('.sheet').style.transform;
    const [, x, y, scale] = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(transform).map(Number);
    assert.ok(scale > 1 && scale < 2.5, 'Die Elternkarte bleibt leicht vergrössert');
    assert.ok(Math.abs(x + 30 * scale) < 0.01 && Math.abs(y - 20 * scale) < 0.01, 'Der Rücksprung zentriert den Marker');
    await wheelAt(420, 120);
    assert.equal(window.location.hash, marker.hash, 'Der nächste Zoomschritt verkleinert zuerst den Ausschnitt');
    delete marker.getBoundingClientRect;
  }

  await wheelAt(600, -200);
  const sheet = viewport.querySelector('.sheet:not([hidden])');
  const transform = sheet.style.transform;
  for (const id of ['nav-chronik', 'nav-atlas']) {
    const navigation = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
    window.document.getElementById(id).click();
    await navigation;
  }
  assert.equal(sheet.style.transform, transform, 'Der Atlas stellt Zoom und Verschiebung wieder her');
});
