(() => {
  const model = JSON.parse(document.getElementById('preview-model').textContent);
  const app = document.getElementById('delkareth-chronikband');
  const find = (selector) => app.querySelector(selector);
  const atlas = find('#atlas');
  const chapter = find('#chapter');
  const timelineLink = find('#chapter-timeline');
  const questFilters = [...app.querySelectorAll('[data-quest-filter]')];
  const register = find('#atlas-register');
  const registerButton = find('#toggle-register');
  const parked = find('#pages');
  const pages = new Map([...parked.querySelectorAll('article')].map((page) => [page.id, page]));
  const atlasLink = find('#nav-atlas');
  const chronicleLink = find('#nav-chronik');
  const threads = find('#threads');
  const readingPositionKey = 'delkareth-reading-position';
  const atlasPositionKey = 'delkareth-atlas-position';
  let readingPosition;
  let atlasPosition;
  try { readingPosition = localStorage.getItem(readingPositionKey); } catch {}
  try { atlasPosition = JSON.parse(localStorage.getItem(atlasPositionKey)); } catch {}
  const chronicleSearch = find('#chronicle-search');
  const threadSearch = find('#thread-search');
  const tocLinks = [...chapter.querySelectorAll('[data-toc-file]')];
  const compactText = (text) => text.replace(/\s+/g, ' ').trim();
  const searchableChapters = tocLinks.map((link) => {
    const prose = pages.get(link.dataset.tocFile).querySelector('.prose').cloneNode(true);
    for (const lineBreak of prose.querySelectorAll('br')) lineBreak.replaceWith(' ');
    const passages = [...prose.querySelectorAll(':scope > :not(ul, ol, .markdown-table), li, th, td')]
      .map((block) => compactText(block.textContent)).filter(Boolean);
    return { href: link.hash, label: link.dataset.chapterLabel, passages };
  });
  const compassMap = find('.map');
  const mapFilters = [...app.querySelectorAll('.map-filters input')];
  const minimumMapScale = 1;
  const maximumMapScale = 6;
  const initialMapView = { scale: minimumMapScale, x: 0, y: 0 };
  const mapGestures = enableMapGestures(find('.map-viewport'), {
    onViewChange: () => rememberAtlas(true),
    onLevelChange: navigateMapGesture,
    onTap: pickMapPosition,
  });
  const positionEditor = find('#position-editor');
  const positionX = find('#position-x');
  const positionY = find('#position-y');
  const positionCommand = find('#position-command');
  const positionCopy = find('#copy-position');
  const positionStatus = find('#position-status');
  const positionPoint = document.createElement('span');
  positionPoint.className = 'position-point';
  positionPoint.setAttribute('aria-hidden', 'true');
  let positionButton = null;
  let activeRoute = null;
  let placedPage = null;
  let atlasSaveTimer;
  let pendingMapTransition = null;

  function saveAtlasPosition() {
    clearTimeout(atlasSaveTimer);
    atlasSaveTimer = undefined;
    try { localStorage.setItem(atlasPositionKey, JSON.stringify(atlasPosition)); } catch {}
  }

  function rememberAtlas(delay = false) {
    if (!activeRoute) return;
    atlasPosition = {
      href: location.hash || '#' + model.home,
      registerOpen: !register.hidden,
      layers: mapFilters.filter((input) => input.checked).map((input) => input.value),
      view: mapGestures.getView(),
    };
    clearTimeout(atlasSaveTimer);
    if (delay) atlasSaveTimer = setTimeout(saveAtlasPosition, 150);
    else saveAtlasPosition();
  }

  function updateMapFilters() {
    const enabled = new Set(mapFilters.filter((input) => input.checked).map((input) => input.value));
    const available = new Set();
    for (const sheet of compassMap.querySelectorAll('[data-sheet]')) {
      const visibleMarkers = new Set();
      for (const feature of sheet.querySelectorAll('[data-map-layer]:not([data-endpoints])')) {
        const layer = feature.dataset.mapLayer;
        if (!sheet.hidden) available.add(layer);
        feature.toggleAttribute('hidden', !enabled.has(layer));
        if (!feature.hidden && feature.dataset.place) visibleMarkers.add(feature.dataset.place);
      }
      for (const connection of sheet.querySelectorAll('[data-endpoints]')) {
        const layer = connection.dataset.mapLayer;
        const endpointsVisible = connection.dataset.endpoints.split(' ').every((id) => visibleMarkers.has(id));
        if (!sheet.hidden && endpointsVisible) available.add(layer);
        connection.toggleAttribute('hidden', !enabled.has(layer) || !endpointsVisible);
      }
    }
    for (const input of mapFilters) input.disabled = !available.has(input.value);
    layoutMapMarkers();
  }

  function layoutMapMarkers() {
    const sheet = compassMap.querySelector('[data-sheet]:not([hidden])');
    if (!sheet?.offsetWidth) return;
    const zoom = Number(sheet.style.getPropertyValue('--map-zoom')) || 1;
    const sheetWidth = sheet.offsetWidth * zoom;
    const sheetHeight = sheet.offsetHeight * zoom;
    const viewport = sheet.parentElement;
    const compact = window.matchMedia?.('(max-width: 620px)').matches;
    const extraX = compact ? Math.max(0, (viewport.clientWidth - sheetWidth) / 2) : 0;
    const extraY = compact ? Math.max(0, (viewport.clientHeight - sheetHeight) / 2) : 0;
    const gap = 4;
    const markers = [...sheet.querySelectorAll('.pin:not([hidden])')];
    const priority = (marker) => marker.hasAttribute('data-drill') ? 0 : marker.dataset.mapLayer === 'ort' ? 1 : 2;
    markers.sort((a, b) => priority(a) - priority(b));
    const occupied = [];
    const overlaps = (a, b) => a.left < b.right + gap && a.right + gap > b.left &&
      a.top < b.bottom + gap && a.bottom + gap > b.top;
    function place(x, y, width, height, markerSize, obstacles, {
      labelAbove = 0, maxOffset = 1.5 * Math.max(markerSize.width, markerSize.height),
    } = {}) {
      const minLeft = Math.max(0, gap - extraX);
      const minTop = Math.max(-labelAbove, gap - extraY);
      const maxLeft = Math.min(sheetWidth - markerSize.width, sheetWidth + extraX - width - gap);
      const maxTop = Math.min(sheetHeight - markerSize.height - labelAbove, sheetHeight + extraY - height - gap);
      const columns = [Math.max(minLeft, Math.min(x, maxLeft)),
        ...obstacles.flatMap((rect) => [rect.left - width - gap, rect.right + gap])];
      const rows = [Math.max(minTop, Math.min(y, maxTop)),
        ...obstacles.flatMap((rect) => [rect.top - height - gap, rect.bottom + gap])];
      let best;
      let distance = maxOffset ** 2;
      for (const left of columns) {
        if (left < minLeft || left > maxLeft) continue;
        for (const top of rows) {
          if (top < minTop || top > maxTop) continue;
          const offset = (left - x) ** 2 + (top - y) ** 2;
          const box = { left, right: left + width, top, bottom: top + height };
          if (offset >= distance || obstacles.some((rect) => overlaps(box, rect))) continue;
          best = box;
          distance = offset;
        }
      }
      return best;
    }

    for (const marker of markers) {
      const { offsetWidth: width, offsetHeight: height, offsetLeft: x, offsetTop: y } = marker;
      const label = marker.querySelector('.pin-label');
      const left = x * zoom - width / 2;
      const top = y * zoom - height / 2;
      const labelTop = label.offsetTop - label.offsetHeight / 2;
      const extraAbove = Math.max(0, -labelTop);
      const labelWidth = Math.max(width, label.offsetLeft + label.offsetWidth + gap);
      const labelHeight = Math.max(height, labelTop + label.offsetHeight) + extraAbove;
      const labelExtension = labelWidth - width;
      const markerSize = { width, height };
      const obstacles = occupied.map(({ labelBox, symbol }) => labelBox ?? symbol);
      const rightBox = place(left, top - extraAbove, labelWidth, labelHeight, markerSize, obstacles, { labelAbove: extraAbove });
      const leftBox = place(left - labelExtension, top - extraAbove, labelWidth, labelHeight, markerSize, obstacles, { labelAbove: extraAbove });
      const offset = (box, extension) => box
        ? Math.hypot(box.left + extension - left, box.top + extraAbove - top)
        : Infinity;
      const useLeft = offset(leftBox, labelExtension) < offset(rightBox, 0);
      const withLabel = useLeft ? leftBox : rightBox;
      // Dense clusters may need more room for the symbols even with labels removed.
      const box = withLabel ?? place(left, top, width, height, markerSize, obstacles) ??
        place(left, top, width, height, markerSize, occupied.map(({ symbol }) => symbol), { maxOffset: Infinity });
      const pinLeft = (box?.left ?? left) + (useLeft ? labelExtension : 0);
      const pinTop = (box?.top ?? top) + (withLabel ? extraAbove : 0);
      const symbol = { left: pinLeft, top: pinTop, right: pinLeft + width, bottom: pinTop + height };
      if (!withLabel) {
        for (const entry of occupied) {
          if (!entry.labelBox || !overlaps(symbol, entry.labelBox)) continue;
          entry.labelBox = undefined;
        }
      }
      function labelBounds(side) {
        const start = side === 'left'
          ? pinLeft + width - label.offsetLeft - label.offsetWidth
          : pinLeft + label.offsetLeft;
        return { left: start, right: start + label.offsetWidth, top: pinTop + labelTop, bottom: pinTop + labelTop + label.offsetHeight };
      }
      occupied.push({ marker, symbol, labelBox: withLabel, labelBounds, useLeft });
      const offsetX = pinLeft - left;
      const offsetY = pinTop - top;
      const displacement = Math.hypot(offsetX, offsetY);
      marker.style.setProperty('--pin-offset-x', offsetX + 'px');
      marker.style.setProperty('--pin-offset-y', offsetY + 'px');
      const showLeader = displacement > Math.max(width, height);
      if (showLeader) {
        const edge = displacement / (2 * Math.max(Math.abs(offsetX) / width, Math.abs(offsetY) / height));
        marker.style.setProperty('--pin-leader-inset', edge + 'px');
        marker.style.setProperty('--pin-leader-length', (displacement - edge) + 'px');
        marker.style.setProperty('--pin-leader-angle', Math.atan2(-offsetY, -offsetX) + 'rad');
      }
      marker.toggleAttribute('data-show-leader', showLeader);
    }

    // Selection changes label priority, while every clickable marker stays in place.
    const selected = (entry) => Number(entry.marker.hasAttribute('aria-current'));
    const visibleLabels = [];
    for (const entry of [...occupied].sort((a, b) => selected(b) - selected(a))) {
      const sides = entry.useLeft ? ['left', 'right'] : ['right', 'left'];
      const side = sides.find((candidate) => {
        const label = entry.labelBounds(candidate);
        return label.left >= -extraX && label.right <= sheetWidth + extraX - gap &&
          label.top >= -extraY && label.bottom <= sheetHeight + extraY - gap &&
          !visibleLabels.some((other) => overlaps(label, other)) &&
          !occupied.some((other) => other !== entry && overlaps(label, other.symbol));
      });
      if (side) visibleLabels.push(entry.labelBounds(side));
      entry.marker.toggleAttribute('data-label-left', side === 'left');
      entry.marker.toggleAttribute('data-show-label', Boolean(side));
    }
  }

  function centerOf({ left, top, width, height }) {
    return { x: left + width / 2, y: top + height / 2 };
  }

  function zoomView(view, requestedScale, anchor, dx, dy) {
    const scale = Math.min(maximumMapScale, Math.max(minimumMapScale, requestedScale));
    const ratio = scale / view.scale;
    return {
      scale,
      x: anchor.x + (view.x - anchor.x) * ratio + dx,
      y: anchor.y + (view.y - anchor.y) * ratio + dy,
    };
  }

  function boundMapOffset(offset, image, viewport) {
    const limit = Math.max(0, (image - viewport) / 2) + Math.min(image, viewport) * 0.2;
    return Math.max(-limit, Math.min(limit, offset));
  }

  function navigateMapGesture({ detail, toParent }) {
    const level = model.levels[activeRoute.level];
    const destination = toParent ? level.parentHref : detail;
    if (!destination) return false;
    pendingMapTransition = { destination, returnMarker: toParent ? level.href : undefined };
    location.hash = destination;
    return true;
  }

  function enableMapGestures(viewport, { onViewChange, onLevelChange, onTap }) {
    if (!viewport) return { showSheet() {} };
    const scaleDisplay = find('#map-scale');
    const [scaleBar, scaleLabel] = scaleDisplay.children;
    const formatMiles = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2 });
    const pointers = new Map();
    const dragThreshold = 5;
    const detailScale = 2.5;
    const parentScale = 1 / 1.2;
    const focusRadius = 56;
    const wheelPause = 220;
    let sheet = null;
    let view = initialMapView;
    let moved = false;
    let blockDoubleClick = false;
    let zoomBelowMinimum = 1;
    let levelChangeRequested = false;
    let wheelBlocked = false;
    let lastWheel = -Infinity;
    let markerLayoutTimer;
    let scaleDisplayWidth;

    function updateScale(width) {
      if (width === scaleDisplayWidth) return;
      scaleDisplayWidth = width;
      const miles = Number(sheet.dataset.widthMiles);
      const calibrated = miles > 0 && width > 0;
      scaleBar.hidden = !calibrated;
      if (!calibrated) {
        scaleLabel.textContent = 'Ohne Massstab';
        return;
      }
      const pixelsPerMile = width / miles;
      const targetMiles = 96 / pixelsPerMile;
      const magnitude = 10 ** Math.floor(Math.log10(targetMiles));
      const distance = ([5, 2, 1].find((step) => step * magnitude <= targetMiles) ?? 1) * magnitude;
      scaleBar.style.setProperty('--scale-width', distance * pixelsPerMile + 'px');
      const label = formatMiles.format(distance) + ' Meilen';
      if (scaleLabel.textContent !== label) scaleLabel.textContent = label;
    }

    function paint() {
      if (!sheet || !viewport.clientWidth || !viewport.clientHeight) return;
      const { scale } = view;
      const width = sheet.offsetWidth * scale;
      const x = boundMapOffset(view.x, width, viewport.clientWidth);
      const y = boundMapOffset(view.y, sheet.offsetHeight * scale, viewport.clientHeight);
      view = { scale, x, y };
      sheet.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      sheet.style.setProperty('--route-zoom', scale);
      sheet.style.setProperty('--map-zoom', scale);
      updateScale(width);
    }

    function detailAtCenter(center) {
      let closest = focusRadius;
      let destination;
      for (const pin of sheet.querySelectorAll('.pin[data-drill]:not([hidden])')) {
        const { left, top, width, height } = pin.getBoundingClientRect();
        if (!width || !height) continue;
        const offset = Math.hypot(center.x - left - width / 2, center.y - top - height / 2);
        if (offset < closest) {
          closest = offset;
          destination = pin.dataset.drill;
        }
      }
      return destination;
    }

    function zoomAt(clientX, clientY, factor, dx = 0, dy = 0) {
      if (levelChangeRequested) return false;
      const center = centerOf(viewport.getBoundingClientRect());
      const requestedScale = view.scale * factor;
      const previousScale = view.scale;
      view = zoomView(view, requestedScale, { x: clientX - center.x, y: clientY - center.y }, dx, dy);
      paint();
      if (view.scale !== previousScale) {
        clearTimeout(markerLayoutTimer);
        // Repack labels after the gesture without forcing layout on every input event.
        markerLayoutTimer = setTimeout(layoutMapMarkers, 120);
      }
      onViewChange();

      zoomBelowMinimum = requestedScale < minimumMapScale ? zoomBelowMinimum * requestedScale : 1;
      if (factor > 1 && view.scale >= detailScale) {
        const detail = detailAtCenter(center);
        if (detail) levelChangeRequested = onLevelChange({ detail });
      } else if (factor < 1 && zoomBelowMinimum <= parentScale) {
        levelChangeRequested = onLevelChange({ toParent: true });
      }
      return levelChangeRequested;
    }

    const point = (event) => ({ x: event.clientX, y: event.clientY });
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    function pinch() {
      const [a, b] = pointers.values();
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(1, distance(a, b)) };
    }

    viewport.addEventListener('wheel', (event) => {
      if (!sheet || !event.deltaY || !event.cancelable) return;
      event.preventDefault();
      if (event.timeStamp - lastWheel > wheelPause) {
        wheelBlocked = false;
        zoomBelowMinimum = 1;
      }
      lastWheel = event.timeStamp;
      // A trackpad can keep sending wheel events after the user lifts their fingers.
      if (wheelBlocked) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
      wheelBlocked = zoomAt(event.clientX, event.clientY, Math.exp(-event.deltaY * unit * 0.002));
    }, { passive: false });
    viewport.addEventListener('dragstart', (event) => event.preventDefault());
    viewport.addEventListener('pointerdown', (event) => {
      if (!sheet || event.button !== 0 || (!event.isPrimary && event.pointerType !== 'touch')) return;
      if (pointers.size === 0) {
        moved = false;
        zoomBelowMinimum = 1;
      }
      pointers.set(event.pointerId, point(event));
      // Capture on the original target so a stationary tap still activates its link.
      event.target.setPointerCapture(event.pointerId);
      if (pointers.size > 1) moved = true;
    });
    viewport.addEventListener('pointermove', (event) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const current = point(event);
      if (pointers.size > 1) {
        const before = pinch();
        pointers.set(event.pointerId, current);
        const after = pinch();
        zoomAt(before.x, before.y, after.span / before.span, after.x - before.x, after.y - before.y);
      } else {
        if (!moved && distance(previous, current) < dragThreshold) return;
        pointers.set(event.pointerId, current);
        view = {
          scale: view.scale,
          x: view.x + current.x - previous.x,
          y: view.y + current.y - previous.y,
        };
        paint();
        onViewChange();
      }
      moved = true;
      viewport.toggleAttribute('data-dragging', true);
    });
    function finishPointer(event) {
      if (event.type === 'pointerup' && pointers.has(event.pointerId) && !moved) {
        onTap(event);
      }
      if (pointers.delete(event.pointerId) && pointers.size === 0) viewport.removeAttribute('data-dragging');
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      viewport.addEventListener(type, finishPointer);
    }
    viewport.addEventListener('click', (event) => {
      if (event.detail === 0) return; // Keyboard activation has no pointer gesture.
      if (moved) {
        event.preventDefault();
        event.stopPropagation();
        blockDoubleClick = true;
      } else if (event.detail === 1) blockDoubleClick = false;
    }, true);
    viewport.addEventListener('dblclick', (event) => {
      if (moved || blockDoubleClick) event.stopPropagation();
    }, true);
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
      paint();
      layoutMapMarkers();
    }).observe(viewport);
    document.fonts?.ready.then(layoutMapMarkers);

    function showSheet(nextSheet, restoredView, transition) {
      if (sheet === nextSheet && !restoredView) return;
      clearTimeout(markerLayoutTimer);
      if (sheet) {
        sheet.style.transform = '';
        sheet.style.removeProperty('--route-zoom');
        sheet.style.removeProperty('--map-zoom');
      }
      sheet = nextSheet;
      scaleDisplayWidth = undefined;
      view = initialMapView;
      zoomBelowMinimum = 1;
      levelChangeRequested = false;
      pointers.clear();
      viewport.removeAttribute('data-dragging');
      if (!sheet) return;
      if ([restoredView?.scale, restoredView?.x, restoredView?.y].every(Number.isFinite) &&
          restoredView.scale >= minimumMapScale && restoredView.scale <= maximumMapScale) {
        const { scale, x, y } = restoredView;
        view = { scale, x, y };
        paint();
        layoutMapMarkers();
        return;
      }
      if (!transition) {
        paint();
        layoutMapMarkers();
        return;
      }

      const pin = [...sheet.querySelectorAll('.pin[data-drill]')]
        .find((marker) => marker.dataset.drill === transition.returnMarker);
      if (pin) {
        const center = centerOf(viewport.getBoundingClientRect());
        let marker = centerOf(pin.getBoundingClientRect());
        if (pin.hidden) {
          const mapBounds = sheet.getBoundingClientRect();
          const position = getComputedStyle(pin);
          const xPercent = parseFloat(position.getPropertyValue('--x'));
          const yPercent = parseFloat(position.getPropertyValue('--y'));
          marker = {
            x: mapBounds.left + mapBounds.width * xPercent / 100,
            y: mapBounds.top + mapBounds.height * yPercent / 100,
          };
        }
        const scale = detailScale * parentScale;
        view = { scale, x: (center.x - marker.x) * scale, y: (center.y - marker.y) * scale };
      }
      paint();
      layoutMapMarkers();
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        sheet.animate?.([{ opacity: 0.65 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
      }
    }

    return { showSheet, getView: () => view };
  }

  function select(element, current, value = 'page') {
    if (current) element?.setAttribute('aria-current', value);
    else element?.removeAttribute('aria-current');
  }

  function updateWikiLinks(container, route) {
    for (const link of container.querySelectorAll('[data-wiki-file]')) {
      const file = link.dataset.wikiFile;
      const encoded = encodeURIComponent(file);
      link.href = route
        ? model.atlasTargets[file] ?? '#atlas/' + model.levels[route.level].id + '/register/' + encoded
        : Object.hasOwn(model.articleDestinations, file) ? model.articleDestinations[file] : '#' + encoded;
    }
  }

  function placeArticle(file, destination) {
    if (placedPage) parked.append(placedPage);
    placedPage = pages.get(file) ?? null;
    if (placedPage) {
      placedPage.hidden = false;
      const inAtlas = Boolean(activeRoute);
      for (const section of placedPage.querySelectorAll('.prose, .chapter-nav, .chapter-only')) {
        section.hidden = inAtlas;
      }
      placedPage.querySelector('.register-only').hidden = !inAtlas;
      const zoom = placedPage.querySelector('.register-zoom');
      if (zoom) zoom.hidden = !inAtlas || zoom.firstElementChild.hash === model.levels[activeRoute.level]?.href;
      const position = placedPage.querySelector('[data-edit-position]');
      if (position && inAtlas) {
        const mapId = JSON.parse(position.dataset.position)?.id;
        const elsewhere = mapId && mapId !== model.levels[activeRoute.level].id;
        position.textContent = elsewhere ? 'Zur Kartenposition' : 'Kartenposition wählen';
        position.dataset.destination = elsewhere
          ? model.atlasTargets[file] ?? '#atlas/' + mapId + '/register/' + encodeURIComponent(file) : '';
      }
      updateWikiLinks(placedPage, activeRoute);
      destination.append(placedPage);
    }
    for (const page of pages.values()) page.hidden = page !== placedPage;
    return placedPage?.querySelector('h1');
  }

  function setZoomButton(button, destination, label) {
    button.disabled = !destination;
    button.dataset.destination = destination ?? '';
    button.setAttribute('aria-label', label);
  }

  function renderTrail(index) {
    const trail = find('.trail');
    const list = trail.querySelector('ol');
    if (list.lastElementChild?.dataset.crumb === String(index)) return;
    const items = [];
    for (let current = index; current !== undefined; current = model.levels[current].parent) items.unshift(current);
    list.replaceChildren(...items.map((current, position) => {
      const level = model.levels[current];
      const crumb = document.createElement('li');
      crumb.dataset.crumb = current;
      if (position) {
        const divider = document.createElement('span');
        divider.className = 'divider';
        divider.setAttribute('aria-hidden', 'true');
        divider.textContent = '›';
        crumb.append(divider);
      }
      const label = document.createElement(current === index ? 'span' : 'a');
      label.textContent = level.title;
      if (current === index) label.setAttribute('aria-current', 'location');
      else label.href = level.href;
      crumb.append(label);
      return crumb;
    }));
    trail.scrollLeft = 0;
  }

  function showRegister(route, open) {
    closePositionEditor();
    register.hidden = !open;
    registerButton.setAttribute('aria-expanded', open);
    if (!open) {
      placeArticle(null, find('.entry-copy'));
      return null;
    }
    const heading = placeArticle(route.file, find('.entry-copy'));
    const search = find('#search');
    search.value = '';
    search.dispatchEvent(new Event('input'));
    return heading;
  }

  function renderAtlas(route, position, transition) {
    compassMap.dataset.level = route.level;
    const level = model.levels[route.level];
    compassMap.toggleAttribute('data-interior', Boolean(level.interior));
    for (const sheet of atlas.querySelectorAll('[data-sheet]')) sheet.hidden = Number(sheet.dataset.sheet) !== route.level;
    for (const marker of atlas.querySelectorAll('.pin')) select(marker, marker.dataset.place === route.selected, 'location');
    updateMapFilters();
    renderTrail(route.level);
    updateWikiLinks(register.querySelector('.search-results'), route);
    setZoomButton(find('#zoom-out'), level.parentHref, 'Herauszoomen');
    const drill = Object.hasOwn(model.drill, route.selected) ? model.drill[route.selected] : undefined;
    setZoomButton(find('#zoom-in'), drill, 'Hineinzoomen');
    const open = typeof position?.registerOpen === 'boolean' ? position.registerOpen : Boolean(route.file);
    const heading = showRegister(route, open);
    mapGestures.showSheet(find('[data-sheet="' + route.level + '"]'), position?.view, transition);
    return heading;
  }

  function renderChapter(file) {
    const heading = placeArticle(file, find('.chapter-copy'));
    for (const item of tocLinks) select(item, item.dataset.tocFile === file);
    for (const group of chapter.querySelectorAll('[data-chapter-strands]')) group.hidden = group.dataset.chapterStrands !== file;
    const threadsAction = find('#chapter-threads');
    if (threadsAction) {
      const session = tocLinks.find((item) => item.dataset.tocFile === file)?.dataset.session;
      threadsAction.hidden = !session;
      if (session) threadsAction.querySelector('a').hash = 'zeitachse/' + session;
    }
    const place = model.chapterPlaces[file];
    const atlasAction = find('.chapter-map');
    atlasAction.hidden = !place;
    if (place) {
      const link = atlasAction.querySelector('a');
      link.setAttribute('href', place.href);
      link.textContent = place.title + ' im Atlas ↗';
    }
    return heading;
  }

  function setupSearch(container, match, message) {
    const input = container.querySelector('input');
    const results = container.querySelector('.search-popover');
    const status = container.querySelector('.search-status');
    const list = results.querySelector('ul');
    const empty = results.querySelector('p');

    function close() {
      results.hidden = true;
      status.textContent = '';
    }

    function search() {
      const query = compactText(input.value);
      if (!query) {
        close();
        return;
      }
      const matches = match(query);
      list.replaceChildren(...matches.map(({ href, label, excerpt }) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const title = document.createElement('strong');
        title.textContent = label;
        link.href = href;
        link.append(title);
        if (excerpt) {
          const snippet = document.createElement('span');
          snippet.textContent = excerpt;
          link.append(snippet);
        }
        item.append(link);
        return item;
      }));
      list.hidden = !matches.length;
      empty.hidden = Boolean(matches.length);
      results.hidden = false;
      status.textContent = matches.length ? message(matches.length) : empty.textContent;
    }

    input.addEventListener('input', search);
    input.addEventListener('focus', search);
    container.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || results.hidden) return;
      event.preventDefault();
      input.focus();
      close();
    });
    container.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !container.contains(event.relatedTarget)) close();
    });
    results.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (link?.hash !== location.hash || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      render(event);
    });
    return () => {
      input.value = '';
      close();
    };
  }

  function searchChapters(query) {
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu');
    const items = [];
    for (const { href, label, passages } of searchableChapters) {
      const passage = passages.find((text) => pattern.test(text));
      if (!passage && !pattern.test(label)) continue;
      const context = passage ?? passages[0] ?? '';
      const match = passage && pattern.exec(passage);
      const start = Math.max(0, (match?.index ?? 0) - 42);
      const end = (match ? match.index + match[0].length : 0) + 82;
      const excerpt = (start ? '…' : '') + context.slice(start, end).trim() +
        (end < context.length ? '…' : '');
      items.push({ href, label, excerpt });
    }
    return items;
  }

  const resetChapterSearch = setupSearch(chronicleSearch, searchChapters, (count) => count + ' Kapitel gefunden');
  const resetThreadSearch = threads && setupThreadSearch();

  function setupThreadSearch() {
    const entries = [...threads.querySelectorAll('[data-search-names]')].map((link) => {
      const session = link.closest('[data-thread-session]');
      return {
        href: link.dataset.searchHref ?? link.getAttribute('href'),
        label: link.dataset.searchLabel ?? link.textContent,
        excerpt: session ? 'Ereignis · Session ' + session.dataset.threadSession : 'Handlungsstrang',
        names: compactText(link.dataset.searchNames + ' ' + link.textContent).toLocaleLowerCase('de'),
      };
    });
    return setupSearch(threadSearch,
      (query) => entries.filter(({ names }) => names.includes(query.toLocaleLowerCase('de'))),
      (count) => count === 1 ? '1 Treffer gefunden' : count + ' Treffer gefunden');
  }

  function scrollToRegister() {
    if (!register.hidden && window.matchMedia?.('(max-width: 620px)').matches) {
      register.scrollIntoView?.({ block: 'start' });
    }
  }

  function closePositionEditor() {
    positionButton?.setAttribute('aria-expanded', 'false');
    positionButton = null;
    if (positionEditor) positionEditor.hidden = true;
    positionPoint.remove();
    compassMap?.removeAttribute('data-picking-position');
  }

  function activeSheet() {
    return find('[data-sheet="' + activeRoute.level + '"]');
  }

  function updatePosition() {
    positionStatus.textContent = '';
    const x = positionX.valueAsNumber;
    const y = positionY.valueAsNumber;
    const valid = positionX.validity.valid && positionY.validity.valid &&
      [x, y].every((value) => value >= 0 && value <= 100);
    positionCopy.disabled = !valid;
    positionCommand.value = valid ? 'node scripts/wiki-workflow.cjs position --id ' +
      positionButton.dataset.editPosition + ' --karte ' + model.levels[activeRoute.level].id +
      ' --x ' + x + ' --y ' + y : '';
    if (!valid) {
      positionPoint.remove();
      return;
    }
    positionPoint.style.left = x + '%';
    positionPoint.style.top = y + '%';
    activeSheet().append(positionPoint);
  }

  function openPositionEditor(button) {
    const level = model.levels[activeRoute.level];
    const previous = JSON.parse(button.dataset.position);
    positionButton = button;
    button.setAttribute('aria-expanded', 'true');
    positionEditor.hidden = false;
    compassMap.setAttribute('data-picking-position', '');
    find('#position-sheet').textContent = 'Kartenblatt ' + level.title + ' (' + level.id + ')';
    positionX.value = previous?.id === level.id ? previous.x : '';
    positionY.value = previous?.id === level.id ? previous.y : '';
    updatePosition();
    find('#position-heading').focus();
  }

  function pickMapPosition(event) {
    if (!positionButton || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const bounds = activeSheet().getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width * 100;
    const y = (event.clientY - bounds.top) / bounds.height * 100;
    if (![x, y].every((value) => value >= 0 && value <= 100)) return;
    positionX.value = x.toFixed(2);
    positionY.value = y.toFixed(2);
    updatePosition();
  }

  function routeKeyFromHash(hash) {
    if (typeof hash !== 'string' || !hash.startsWith('#')) return '';
    try { return decodeURIComponent(hash.slice(1)); } catch { return ''; }
  }

  function atlasRoute(key) {
    const routeKey = key.startsWith('atlas/') ? key.slice(6) : '';
    if (Object.hasOwn(model.routes, routeKey)) return model.routes[routeKey];
    const registerEntry = /^([^/]+)\/register\/(.+)$/.exec(routeKey);
    if (registerEntry && pages.has(registerEntry[2])) {
      const [, levelId, file] = registerEntry;
      const level = model.levels.findIndex(({ id }) => id === levelId);
      if (level >= 0) return { level, file };
    }
    return null;
  }

  function render(event) {
    closePositionEditor();
    const parseLocation = (hash) => {
      const offset = hash.indexOf('#', 1);
      return offset < 0 ? [routeKeyFromHash(hash), ''] :
        [routeKeyFromHash(hash.slice(0, offset)), routeKeyFromHash(hash.slice(offset))];
    };
    const [route, fragment] = parseLocation(location.hash);
    let key = route || (timelineLink && !atlasLink ? 'zeitachse' : model.home);
    let scene = fragment;
    const rememberedKey = routeKeyFromHash(atlasPosition?.href);
    const reloadingAtlas = !event && key === rememberedKey &&
      performance.getEntriesByType?.('navigation')[0]?.type === 'reload';
    let position;
    if (atlasLink && (!location.hash || key === 'atlas' || reloadingAtlas)) {
      const rememberedRoute = atlasRoute(rememberedKey);
      let href = '#' + model.home;
      if (rememberedRoute) {
        position = atlasPosition;
        // Older saves kept the last marker URL even after clearing the selection.
        href = position.selected === false ? model.levels[rememberedRoute.level].href : position.href;
      }
      history.replaceState(history.state, '', href);
      key = routeKeyFromHash(href);
    }
    activeRoute = atlasRoute(key);
    const isAtlas = Boolean(activeRoute);
    if (!isAtlas && !scene && Object.hasOwn(model.articleDestinations, key)) {
      [key, scene] = parseLocation(model.articleDestinations[key]);
    }
    const timelineRoute = threads && /^(?:zeitachse|handlungsstraenge|fadenansicht)(?:\/(\d+)|\/quest\/([^/]+))?$/.exec(key);
    if (threads) threads.hidden = threadSearch.hidden = !timelineRoute;
    atlas.hidden = find('.trail').hidden = !isAtlas;
    chapter.hidden = isAtlas;
    chronicleSearch.hidden = isAtlas || Boolean(timelineRoute);
    resetChapterSearch();
    resetThreadSearch?.();
    select(atlasLink, isAtlas);
    select(chronicleLink, !isAtlas);
    select(timelineLink, Boolean(timelineRoute));
    if (timelineRoute) {
      pendingMapTransition = null;
      mapGestures.showSheet(null);
      renderChapter('zeitachse');
      readingPosition = 'zeitachse';
      try { localStorage.setItem(readingPositionKey, readingPosition); } catch {}
      chronicleLink.hash = readingPosition;
      const session = timelineRoute[1] && find('#thread-session-' + timelineRoute[1]);
      const questTarget = timelineRoute[2] ? threadControls.showQuest(timelineRoute[2], scene) : null;
      if (!questTarget) threadControls.draw();
      chapter.scrollTop = 0;
      const target = questTarget || (session && !session.hidden ? session : null);
      (target || find('#threads-title'))?.focus({ preventScroll: true });
      target?.scrollIntoView?.({ block: 'start' });
      return;
    }
    const readingFile = pages.has(key) ? key : model.fallback;
    if (!isAtlas && pages.has(key)) {
      readingPosition = key;
      try { localStorage.setItem(readingPositionKey, key); } catch {}
    }
    chronicleLink.hash = pages.has(readingPosition) ? (model.articleDestinations[readingPosition] ?? '#' + encodeURIComponent(readingPosition)) :
      timelineLink ? 'zeitachse' : encodeURIComponent(model.fallback);
    const transition = pendingMapTransition?.destination === location.hash ? pendingMapTransition : null;
    pendingMapTransition = null;
    const heading = isAtlas ? renderAtlas(activeRoute, position, transition) : renderChapter(readingFile);
    const sceneHeading = scene && !isAtlas && [...(placedPage?.querySelectorAll('[data-scene]') ?? [])]
      .find((element) => element.dataset.scene === scene);
    if (isAtlas) rememberAtlas();
    else mapGestures.showSheet(null);
    if (event) {
      if (isAtlas) {
        atlas.scrollTop = 0;
        register.scrollTop = 0;
      } else {
        chapter.scrollTop = 0;
      }
      (sceneHeading || heading)?.focus({ preventScroll: true });
      if (!position && !transition && activeRoute?.file && !activeRoute.overview && !register.hidden) scrollToRegister();
    }
    const bookmark = scene && !isAtlas && !sceneHeading && [...(placedPage?.querySelectorAll('[data-bookmark]') ?? [])]
      .find((element) => element.dataset.bookmark === scene);
    (sceneHeading || bookmark)?.scrollIntoView?.({ block: 'start' });
  }

  function drawThreadGraph(svg, sessions, tracks, visibleTracks) {
    const intervals = new Map(tracks.map((track) => [track.id, { ...track, start: Infinity, end: Infinity }]));
    const moments = sessions.flatMap(({ section, number, moments }) =>
      moments.map((moment) => ({ ...moment, section, number })));
    for (const [index, { events }] of moments.entries()) {
      for (const { tracks: members, endings } of events) {
        for (const id of members) {
          const track = intervals.get(id);
          if (!track) continue;
          if (index < track.start) {
            track.start = index;
            track.origin = members.map((member) => intervals.get(member))
              .filter(({ start }) => start < index)
              .sort((a, b) => b.start - a.start)[0]?.id;
          }
          if (endings.includes(id)) track.end = Math.min(track.end, index);
        }
      }
    }

    const branches = visibleTracks.map(({ id }) => intervals.get(id))
      .filter(({ start }) => Number.isFinite(start)).sort((a, b) => a.start - b.start);
    const visibleIds = new Set(branches.map(({ id }) => id));
    const occupiedUntil = [];
    for (const branch of branches) {
      const free = occupiedUntil.findIndex((end) => end < branch.start);
      branch.lane = free < 0 ? occupiedUntil.length : free;
      branch.previousEnd = occupiedUntil[branch.lane];
      occupiedUntil[branch.lane] = branch.end;
    }
    threads.style.setProperty('--thread-lanes', Math.max(1, occupiedUntil.length));
    const frame = svg.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    const axis = 9;
    const gutter = 17;
    const laneX = (index) => gutter + (index + .5) * (frame.width - gutter) / Math.max(1, occupiedUntil.length);
    const yOf = (element) => {
      const { top, height } = element.getBoundingClientRect();
      return top + height / 2 - frame.top;
    };
    const points = [];
    const endingsY = new Map();
    const headings = sessions.filter(({ section }) => !section.hidden).map(({ section }) => yOf(section.querySelector('h2')));
    for (const [index, { section, events }] of moments.entries()) {
      if (section.hidden) continue;
      for (const { card, tracks: members, endings } of events) {
        if (card.hidden) continue;
        const lanes = members.filter((id) => visibleIds.has(id)).map((id) => intervals.get(id));
        if (!lanes.length) continue;
        const ending = lanes.find(({ id }) => endings.includes(id));
        const origin = lanes.find(({ start, origin }) => start === index && lanes.some(({ id }) => id === origin));
        const parentLane = origin && intervals.get(origin.origin).lane;
        const y = yOf(card);
        if (ending) endingsY.set(index, y);
        const x = ending ? axis : laneX(parentLane ?? Math.min(...lanes.map(({ lane }) => lane)));
        points.push({ x, y, lanes, ending, endings, card });
      }
    }

    svg.replaceChildren();
    if (!headings.length) return;
    svg.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
    function shape(tag, classes, attributes, parent = svg) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      node.setAttribute('class', classes);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      parent.append(node);
      return node;
    }
    const lastY = Math.max(headings.at(-1), points.at(-1)?.y ?? 0);
    const trunk = `M ${axis} ${headings[0]} V ${Math.min(frame.height, lastY + 22)}`;
    shape('path', 'thread-trunk', { d: trunk });
    for (const heading of headings) shape('circle', 'thread-session-node', { cx: axis, cy: heading, r: 3.5 });

    for (const track of branches) {
      const nodes = points.filter(({ lanes }) => lanes.includes(track));
      const first = nodes[0];
      if (!first) continue;
      const lane = laneX(track.lane);
      const branchY = Math.max(headings[0], first.y - 32, endingsY.get(track.previousEnd) ?? 0);
      const origin = first.lanes.find(({ id }) => id === track.origin);
      const start = origin ? first : { x: axis, y: branchY };
      let previous = start;
      let d = `M ${start.x} ${start.y}`;
      function curve(x, y) {
        const mid = (previous.y + y) / 2;
        d += ` C ${previous.x} ${mid} ${x} ${mid} ${x} ${y}`;
        previous = { x, y };
      }
      for (const node of origin ? nodes.slice(1) : nodes) {
        const startBend = Math.min(14, (node.y - previous.y) / 3);
        curve(lane, previous.y + startBend);
        curve(lane, node.y - startBend);
        curve(node.x, node.y);
        if (node.endings.includes(track.id)) break;
      }
      const last = nodes.find(({ endings }) => endings.includes(track.id)) ?? nodes.at(-1);
      if (!last.endings.includes(track.id)) curve(lane, Math.min(frame.height, last.y + 24));
      shape('path', 'thread-branch', { d, 'data-thread-tone': track.tone, 'data-graph-branch': track.id, 'data-graph-lane': track.lane });
    }
    for (const { x, y, lanes, ending, card } of points) {
      const attributes = { 'data-thread-tone': (ending ?? lanes[0]).tone, 'data-graph-node': ending ? 'end' : lanes.length > 1 ? 'shared' : 'event' };
      const destination = card.querySelector('.thread-event-title');
      const parent = destination ? shape('a', 'thread-node-link', {
        href: destination.getAttribute('href'), 'aria-label': destination.textContent,
      }) : svg;
      if (destination) shape('circle', 'thread-node-target', { cx: x, cy: y, r: 15 }, parent);
      if (ending) shape('rect', 'thread-graph-node', { ...attributes, x: x - 4.5, y: y - 4.5, width: 9, height: 9, rx: 1.5 }, parent);
      else shape('circle', 'thread-graph-node', { ...attributes, cx: x, cy: y, r: lanes.length > 1 ? 5.5 : 4 }, parent);
    }
  }

  function setupThreadControls() {
    const sessions = [...threads.querySelectorAll('[data-thread-session]')].map((section) => ({
      section, number: Number(section.dataset.threadSession),
      moments: [...section.querySelectorAll('.thread-moment')].map((row) => ({
        row,
        events: [...row.querySelectorAll('[data-thread-members]')].map((card) => ({
          card, tracks: card.dataset.threadMembers.split(' '), endings: card.dataset.threadEndings?.split(' ') ?? [],
          tags: [...card.querySelectorAll('[data-thread-id]')],
        })),
      })),
    }));
    const tracks = [...new Map([...threads.querySelectorAll('[data-thread-id]')].map(({ dataset }) =>
      [dataset.threadId, { id: dataset.threadId, tone: dataset.threadTone }])).values()].sort((a, b) => a.tone - b.tone);
    const svg = threads.querySelector('.thread-graph');
    const completedToggle = find('#thread-show-completed');
    const questCount = find('#thread-quest-count');
    const filterById = new Map(questFilters.map((input) => [input.dataset.questFilter, input]));
    const filterKey = 'delkareth-timeline-quest-filters';
    let visibleTracks = tracks;
    if (completedToggle) {
      let saved;
      try { saved = JSON.parse(localStorage.getItem(filterKey)); } catch {}
      if (typeof saved?.showCompleted === 'boolean') completedToggle.checked = saved.showCompleted;
      for (const input of questFilters) {
        const choice = saved?.quests?.[input.dataset.questFilter];
        if (typeof choice === 'boolean') input.checked = choice;
        input.addEventListener('change', saveFilters);
      }
      completedToggle.addEventListener('change', saveFilters);
    }

    function saveFilters() {
      const quests = Object.fromEntries(questFilters.map((input) => [input.dataset.questFilter, input.checked]));
      try { localStorage.setItem(filterKey, JSON.stringify({ showCompleted: completedToggle.checked, quests })); } catch {}
      refresh();
    }

    function draw() {
      if (!threads.hidden) drawThreadGraph(svg, sessions, tracks, visibleTracks);
    }
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(draw);
      observer.observe(threads.querySelector('.thread-timeline'));
      observer.observe(svg);
    }

    function refresh() {
      if (completedToggle) {
        for (const input of questFilters) {
          const item = input.closest('li');
          item.hidden = !completedToggle.checked && item.hasAttribute('data-quest-completed');
        }
        visibleTracks = tracks.filter(({ id }) => {
          const input = filterById.get(id);
          return input?.checked && !input.closest('li').hidden;
        });
        const count = questFilters.filter((input) => input.checked && !input.closest('li').hidden).length;
        questCount.textContent = count + ' von ' + questFilters.length + ' sichtbar';
      }
      const visibleIds = new Set(visibleTracks.map(({ id }) => id));
      const activeTracks = new Set();
      let sessionCount = 0;
      let eventCount = 0;
      for (const { section, moments } of sessions) {
        let hasEvents = false;
        for (const { row, events } of moments) {
          for (const { card, tracks: members, tags } of events) {
            const visibleMembers = members.filter((id) => visibleIds.has(id));
            if (completedToggle) {
              card.hidden = !visibleMembers.length;
              for (const tag of tags) tag.hidden = !visibleIds.has(tag.dataset.threadId);
            }
            if (card.hidden) continue;
            hasEvents = true;
            eventCount++;
            for (const id of visibleMembers) activeTracks.add(id);
          }
          if (completedToggle) row.hidden = events.every(({ card }) => card.hidden);
        }
        section.hidden = !hasEvents;
        if (!section.hidden) sessionCount++;
      }
      const summary = [sessionCount + (sessionCount === 1 ? ' Session' : ' Sessions'),
        activeTracks.size + (activeTracks.size === 1 ? ' Handlungsstrang' : ' Handlungsstränge'),
        eventCount + (eventCount === 1 ? ' sichtbares Ereignis' : ' sichtbare Ereignisse')];
      find('#thread-summary').textContent = summary.join(' · ');
      draw();
    }

    refresh();
    return {
      draw,
      showQuest(id, scene) {
        const input = filterById.get(id);
        if (!input) return null;
        if (input.closest('li').hasAttribute('data-quest-completed')) completedToggle.checked = true;
        input.checked = true;
        refresh();
        const links = sessions.flatMap(({ moments }) => moments.flatMap(({ events }) =>
          events.filter(({ tracks, card }) => tracks.includes(id) && !card.hidden)
            .map(({ card }) => card.querySelector('.thread-event-title'))));
        if (!links.length) input.closest('details').open = true;
        return links.find((link) => link.getAttribute('href') === scene) ?? links[0] ?? input;
      },
    };
  }

  const threadControls = threads && setupThreadControls();

  registerButton?.addEventListener('click', () => {
    const open = register.hidden;
    showRegister(activeRoute, open);
    rememberAtlas();
    (open ? find('#search') : registerButton).focus();
  });
  register.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-position]');
    if (!button) return;
    if (button.dataset.destination) location.hash = button.dataset.destination;
    else if (positionButton === button) closePositionEditor();
    else openPositionEditor(button);
  });
  find('#cancel-position')?.addEventListener('click', () => {
    const button = positionButton;
    closePositionEditor();
    button?.focus();
  });
  positionEditor?.addEventListener('input', (event) => {
    if (event.target !== positionCommand) updatePosition();
  });
  positionCopy?.addEventListener('click', async () => {
    const command = positionCommand.value;
    try {
      await navigator.clipboard.writeText(command);
      if (!positionEditor.hidden && positionCommand.value === command) positionStatus.textContent = 'Befehl kopiert.';
    } catch {
      if (positionEditor.hidden || positionCommand.value !== command) return;
      positionCommand.select();
      positionStatus.textContent = 'Befehl markiert. Kopiere ihn über das Kontextmenü oder mit Strg+C.';
    }
  });
  find('#search').addEventListener('input', (event) => {
    const query = event.target.value.trim().toLocaleLowerCase('de');
    const results = register.querySelector('.search-results');
    results.hidden = !query;
    for (const item of results.querySelectorAll('li')) item.hidden = !item.dataset.search.includes(query);
  });
  for (const button of atlas.querySelectorAll('.zoom-buttons button')) {
    button.addEventListener('click', () => {
      const { destination } = button.dataset;
      if (!destination) return;
      if (button.id === 'zoom-out') pendingMapTransition = { destination };
      location.hash = destination;
    });
  }
  compassMap?.addEventListener('click', (event) => {
    if (!activeRoute || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (positionButton && event.target.closest('.map-viewport')) {
      event.preventDefault();
      return;
    }
    const marker = event.target.closest('.pin');
    if (marker?.hash === location.hash) {
      event.preventDefault();
      if (register.hidden) render(event);
      else scrollToRegister();
    } else if (!marker && event.target.closest('.map-viewport')) {
      const { href } = model.levels[activeRoute.level];
      if (location.hash === href) return;
      history.pushState(null, '', href);
      activeRoute = atlasRoute(routeKeyFromHash(href));
      renderAtlas(activeRoute, { registerOpen: !register.hidden });
      rememberAtlas();
    }
  });
  compassMap?.addEventListener('dblclick', (event) => {
    if (positionButton) return;
    const destination = event.target.closest('[data-drill]')?.dataset.drill;
    if (destination) location.hash = destination;
  });
  if (Array.isArray(atlasPosition?.layers)) {
    for (const input of mapFilters) input.checked = atlasPosition.layers.includes(input.value);
  }
  find('.map-filters')?.addEventListener('change', () => {
    updateMapFilters();
    rememberAtlas();
  });
  atlasLink?.addEventListener('click', (event) => {
    if (activeRoute && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) event.preventDefault();
  });
  find('.toc-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget;
    button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') === 'false');
  });
  addEventListener('hashchange', render);
  addEventListener('pagehide', () => { if (atlasSaveTimer !== undefined) saveAtlasPosition(); });
  render();
})();
