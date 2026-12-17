function collectThreadTracks(moments, ids) {
  const eventTracks = new Set([...moments.values()].flat(2).flatMap(({ strands }) => strands));
  return [...ids.values()].filter(({ id }) => eventTracks.has(id))
    .sort((a, b) => (a.meta.erstellt_am ?? '9999-99-99').localeCompare(b.meta.erstellt_am ?? '9999-99-99') ||
      a.title.localeCompare(b.title, 'de'))
    .map(({ id, file, title, meta }, index) => ({
      id, file, title, aliases: meta.aliase, tone: index % 10,
    }));
}

function renderThreads(sessions, moments, tracks, { articleUrl, escape, renderLead, renderSceneTitle }) {
  if (!tracks.length || !sessions.length) return '';

  const byId = new Map(tracks.map((track) => [track.id, track]));
  const tag = ({ id, title, tone }, ending) => '<span class="thread-tag" data-thread-id="' + escape(id) + '" data-thread-tone="' + tone + '">' + escape(title) +
    (ending ? ' · <strong>Abschluss</strong>' : '') + '</span>';
  const closed = new Map();
  const searchNames = (...names) => ' data-search-names="' + escape(names.filter(Boolean).join(' ')) + '"';

  function renderMoment(events, session) {
    const cards = events.map(({ title, article, scene, sceneTitle, summary, strands, endings }) => {
      for (const id of endings) closed.set(id, session.session);
      const label = sceneTitle ? renderSceneTitle(session, sceneTitle) : escape(title);
      const url = articleUrl(session.file) + (scene ? '#' + encodeURIComponent(scene) : '');
      const eventLink = '<a class="thread-event-title" href="' +
        escape(url) + '"' +
        searchNames(title, sceneTitle, article?.title, ...(article?.meta.aliase ?? [])) + '>' + label + '</a>';
      const lead = summary ? escape(summary) : article ? renderLead(article) : '';
      return '<li class="thread-event" data-thread-members="' + escape(strands.join(' ')) + '"' +
        (endings.length ? ' data-thread-endings="' + escape(endings.join(' ')) + '"' : '') + '>' +
        '<div class="thread-tags">' + strands.map((id) => tag(byId.get(id), endings.includes(id))).join('') + '</div>' + eventLink +
        (lead ? '<p class="thread-event-summary">' + lead + '</p>' : '') + '</li>';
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
  const statuses = tracks.map(({ id, file, title, aliases, tone }) => {
    const status = '<span>' + (closed.has(id) ? 'Abgeschlossen · Session ' + closed.get(id) : 'Offen') + '</span>';
    const names = searchNames(title, ...(aliases ?? []));
    return '<li data-thread-tone="' + tone + '"' + (closed.has(id) ? ' data-quest-completed' : '') + '>' +
      '<label data-search-href="#zeitachse/quest/' + encodeURIComponent(id) + '" data-search-label="' + escape(title) + '"' + names +
      '><input type="checkbox" data-quest-filter="' + escape(id) + '" data-quest-file="' + escape(file) + '" checked>' +
      '<strong>' + escape(title) + '</strong></label>' + status + '</li>';
  }).join('');
  const controls = '<details class="thread-quest-filters"><summary>Quests <span id="thread-quest-count"></span></summary>' +
    '<div class="thread-quest-options"><label class="thread-completed-toggle">' +
    '<input type="checkbox" id="thread-show-completed" checked> Abgeschlossene Quests anzeigen</label>' +
    '<ul class="thread-statuses" aria-label="Status der Handlungsstränge">' + statuses + '</ul></div></details>';
  const timeline = controls + '<p id="thread-summary" class="thread-summary" aria-live="polite"></p>' +
    '<div class="thread-key" aria-hidden="true"><span>Ereignisse in Spielreihenfolge</span></div>' +
    '<div class="thread-timeline">' + groups + '</div>';
  return '<section id="threads" class="threads chronicle-timeline" aria-labelledby="threads-title" hidden>' +
    '<div class="threads-inner reading-main"><h1 id="threads-title" tabindex="-1">Zeitachse</h1>' + timeline + '</div>' +
    '<aside class="entry-details" aria-label="Questspuren"><svg class="thread-graph" role="group" ' +
    'aria-label="Ereignisknoten"></svg></aside></section>';
}

module.exports = { collectThreadTracks, renderThreads };
