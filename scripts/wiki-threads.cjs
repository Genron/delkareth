function renderThreads(sessions, moments, ids, { articleUrl, escape }) {
  const tracks = [...ids.values()].filter(({ type }) => type === 'handlungsstrang')
    .sort((a, b) => (a.meta.erstellt_am ?? '9999-99-99').localeCompare(b.meta.erstellt_am ?? '9999-99-99') ||
      a.title.localeCompare(b.title, 'de'))
    .map(({ id, file, title, meta }, index) => ({ id, file, title, aliases: meta.aliase, tone: index % 10 }));
  if (!tracks.length || !sessions.length) return '';

  const byId = new Map(tracks.map((track) => [track.id, track]));
  const tag = ({ id, title, tone }, ending) => '<span class="thread-tag" data-thread-id="' + escape(id) + '" data-thread-tone="' + tone + '">' + escape(title) +
    (ending ? ' · <strong>Abschluss</strong>' : '') + '</span>';
  const closed = new Map();
  const searchNames = (...names) => ' data-search-names="' + escape(names.filter(Boolean).join(' ')) + '"';

  function renderMoment(events, session) {
    const cards = events.map(({ title, article, scene, sceneTitle, strands, endings }) => {
      for (const id of endings) closed.set(id, session.session);
      const label = escape(title);
      const url = articleUrl(session.file) + (scene ? '#' + encodeURIComponent(scene) : '');
      const eventLink = '<a class="thread-event-title" href="' +
        escape(scene || !article ? url : articleUrl(article.file)) + '"' +
        searchNames(title, sceneTitle, article?.title, ...(article?.meta.aliase ?? [])) + '>' + label + '</a>';
      const articleLink = article && scene ? '<a class="thread-article-link" href="' + escape(articleUrl(article.file)) + '">Ereignisartikel</a>' : '';
      return '<li class="thread-event" data-thread-members="' + escape(strands.join(' ')) + '"' +
        (endings.length ? ' data-thread-endings="' + escape(endings.join(' ')) + '"' : '') + '>' +
        '<div class="thread-tags">' + strands.map((id) => tag(byId.get(id), endings.includes(id))).join('') + '</div>' + eventLink + articleLink + '</li>';
    }).join('');
    const label = events.length > 1 ? 'Parallel' : events[0].strands.length > 1 ? 'Gemeinsames Ereignis' : '';
    return '<li class="thread-moment"><div class="thread-moment-body">' + (label ? '<p class="thread-context">' + label + '</p>' : '') +
      '<ul class="thread-events">' + cards + '</ul></div></li>';
  }

  const groups = sessions.map((session) => {
    const rows = (moments.get(session.file) ?? []).map((moment) => renderMoment(moment, session)).join('');
    return '<section class="thread-session" data-thread-session="' + session.session + '" aria-labelledby="thread-session-' + session.session + '">' +
      '<h2 id="thread-session-' + session.session + '" tabindex="-1"><a href="' + escape(articleUrl(session.file)) + '">' +
      'Session ' + session.session + ' · ' + escape(session.title) + '</a></h2>' +
      '<ol class="thread-moments">' + rows + '</ol><p class="thread-empty"' + (rows ? ' hidden' : '') +
      '>Für diese Session sind keine passenden Ereignisse sichtbar.</p></section>';
  }).join('');
  const statuses = tracks.map(({ id, file, title, aliases, tone }) =>
    '<li data-thread-tone="' + tone + '"><a href="' + escape(articleUrl(file)) + '"' +
    searchNames(title, ...(aliases ?? [])) + '><strong>' + escape(title) + '</strong></a><span>' +
    (closed.has(id) ? 'Abgeschlossen · Session ' + closed.get(id) : 'Offen') + '</span></li>').join('');
  const options = (current) => sessions.map(({ session }) => '<option value="' + session + '"' +
    (session === current ? ' selected' : '') + '>Session ' + session + '</option>').join('');
  return '<section id="threads" class="threads" aria-labelledby="threads-title" hidden>' +
    '<div class="threads-inner"><h1 id="threads-title" tabindex="-1">Handlungsstränge</h1>' +
    '<div class="threads-toolbar">' +
    '<div id="thread-search" class="search" role="search" aria-label="Handlungsstränge">' +
    '<input type="search" aria-label="Stränge und Ereignisse suchen" placeholder="Stränge und Ereignisse suchen …" autocomplete="off" aria-controls="thread-search-results">' +
    '<span class="search-status" role="status"></span>' +
    '<div id="thread-search-results" class="search-results search-popover" hidden>' +
    '<ul aria-label="Suchergebnisse"></ul><p hidden>Keine Treffer gefunden.</p></div></div>' +
    '<div class="thread-range" role="group" aria-label="Sessionbereich"><label>Von <select id="thread-from">' + options(sessions[0].session) +
    '</select></label><label>Bis <select id="thread-to">' + options(sessions.at(-1).session) + '</select></label></div></div>' +
    '<p id="thread-summary" class="thread-summary" aria-live="polite"></p>' +
    '<ul class="thread-statuses" aria-label="Status der Handlungsstränge">' + statuses + '</ul>' +
    '<div class="thread-key" aria-hidden="true"><span>Ereignisse in Spielreihenfolge</span></div>' +
    '<div class="thread-timeline"><svg class="thread-graph" aria-hidden="true"></svg>' + groups + '</div></div></section>';
}

module.exports = { renderThreads };
