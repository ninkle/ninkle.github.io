// Use the full gallery for the index and as a fallback without JavaScript.
(() => {
  if (new URLSearchParams(location.search).get('view') === 'all') {
    document.querySelector('#return-to-sheets').hidden = false;
    return;
  }
  const photos = Array.from(document.querySelectorAll('.gallery .photo-link'), (link) => {
    const img = link.querySelector('img');
    return {
      small: img.src,
      large: link.href,
      alt: img.alt,
      portrait: img.classList.contains('portrait'),
    };
  });
  if (!photos.length) return;
  const sheet = document.querySelector('#contact-sheet').content.cloneNode(true);
  document.querySelector('main').replaceWith(sheet);
  document.querySelector('dialog.viewer').remove();
  document.body.className = 'contact-sheet';
  const $ = (q) => document.querySelector(q),
    paper = $('.paper'),
    board = $('.board'),
    lens = $('.magnifier'),
    copy = $('.sample'),
    viewer = $('dialog'),
    toggle = $('#toggle');
  const pad = (n) => String(n).padStart(2, '0');
  // Keep the original roll breaks, then start a new sheet every 36 frames.
  const starts = [0, 36, 66, 96, 126].filter((start) => start < photos.length);
  while (photos.length - starts[starts.length - 1] > 36) starts.push(starts[starts.length - 1] + 36);
  starts.push(photos.length);
  const count = starts.length - 1;
  const previewFrame = 8;
  const phone = matchMedia('(max-width:610px)');
  const columns = () => (phone.matches ? 4 : 6);
  let current = 0,
    index = 0,
    enabled = matchMedia('(hover:hover)').matches,
    point = null,
    touch = null,
    blockTap = false;
  const perforations =
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="17" viewBox="0 0 48 17" preserveAspectRatio="none"><rect x="10" width="28" height="17" rx="3" fill="#0b0908" stroke="#47372e" stroke-width="0.7"/></svg>';
  document.documentElement.style.setProperty(
    '--holes',
    'url("data:image/svg+xml,' + encodeURIComponent(perforations) + '")',
  );
  const noise = document.createElement('canvas');
  noise.width = noise.height = 192;
  const ctx = noise.getContext('2d'),
    texture = ctx.createImageData(192, 192);
  for (let i = 0; i < texture.data.length; i += 4) {
    const v = Math.floor(Math.random() * 256);
    texture.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(texture, 0, 0);
  document.documentElement.style.setProperty('--grain', 'url(' + noise.toDataURL() + ')');
  function frame(n) {
    const local = n - starts[current],
      number = String(local + 1);
    const a = document.createElement('a');
    a.href = photos[n].large;
    a.className = 'frame' + (photos[n].portrait ? ' vertical' : '');
    a.dataset.index = n;
    a.style.setProperty('--strength', 0.67 + 0.2 * Math.abs(Math.sin(n * 98)));
    a.innerHTML =
      '<span class="edge top" aria-hidden="true"><b>NF　' +
      pad(current + 1) +
      '</b><em></em><i>' +
      pad(local + 1) +
      '</i></span>' +
      '<span class="edge bottom" aria-hidden="true"><b>' +
      number +
      '</b><em></em><i>' +
      number +
      'A</i></span>';
    const img = new Image();
    img.src = photos[n].small;
    img.alt = photos[n].alt;
    img.draggable = false;
    a.append(img);
    a.draggable = false;

    // Skip frames crossed in passing. A quick press gets a head start on the click.
    let hoverTimer;
    function preload() {
      clearTimeout(hoverTimer);
      if (!a.isConnected || viewer.open) return;
      releaseFrames([n]);
      loadFrame(n, 'low');
    }
    a.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') hoverTimer = setTimeout(preload, 45);
    };
    a.onpointerleave = () => clearTimeout(hoverTimer);
    a.onpointerdown = (e) => {
      if (e.pointerType !== 'touch' && e.button === 0) preload();
    };
    return a;
  }
  function hide() {
    lens.hidden = true;
    point = null;
  }
  // Clip a scaled copy of the sheet around the pointer. Lift the circle above a finger on touchscreens.
  function inspect(x, y, offset = 0) {
    if (!enabled || viewer.open) return;
    const box = board.getBoundingClientRect();
    point = [x / box.width, y / box.height, offset];
    lens.hidden = false;
    const r = lens.offsetWidth / 2,
      center = Math.min(Math.max(box.left + x, r + 5), innerWidth - r - 5) - box.left;
    let cy = y - offset;
    if (offset && cy + box.top < r + 4) cy = y + offset;
    if (!offset) cy = Math.max(r + 4 - box.top, Math.min(cy, innerHeight - r - 4 - box.top));
    lens.style.transform = 'translate3d(' + (center - r) + 'px,' + (cy - r) + 'px,0)';
    copy.style.width = box.width + 'px';
    copy.style.transform = 'translate3d(' + (r - x * 2.5) + 'px,' + (r - y * 2.5) + 'px,0) scale(2.5)';
  }
  function inspectFrame(el) {
    if (!el) return;
    const item = el.getBoundingClientRect(),
      box = board.getBoundingClientRect();
    inspect(item.left - box.left + item.width / 2, item.top - box.top + item.height / 2);
  }
  function draw(roll, show = false) {
    if (!viewer.open) releaseFrames();
    current = (roll + count) % count;
    hide();
    [...$('nav').children].forEach((b, i) => b.setAttribute('aria-pressed', i === current));
    const start = starts[current],
      end = starts[current + 1],
      cols = columns();
    const fragment = document.createDocumentFragment();
    let row;
    for (let i = start; i < end; i++) {
      if ((i - start) % cols === 0) {
        row = document.createElement('div');
        row.className = 'strip';
        row.style.setProperty('--angle', Math.sin(i * 42 + 3) * 0.25 + 'deg');
        row.style.setProperty('--off', Math.sin(i * 7 + 62) * 0.35 + '%');
        fragment.append(row);
      }
      row.append(frame(i));
    }
    paper.replaceChildren(fragment);
    copy.replaceChildren(paper.cloneNode(true));
    $('#name').textContent = 'Roll ' + pad(current + 1) + '　/　' + (end - start) + ' frames';
    if (show && enabled) inspectFrame(paper.querySelectorAll('a')[previewFrame]);
  }
  function setMode(on) {
    enabled = on;
    toggle.querySelector('span').textContent = on ? 'on' : 'off';
    toggle.setAttribute('aria-pressed', String(on));
    document.body.classList.toggle('enabled', on);
    if (!on) hide();
    else if (paper.children.length) inspectFrame(paper.querySelectorAll('a')[previewFrame]);
  }
  const wrap = (n) => (n + photos.length) % photos.length;
  const fullSize = new Map();

  function loadFrame(i, priority) {
    let image = fullSize.get(i);
    if (!image || (image.complete && !image.naturalWidth)) {
      image = new Image();
      image.alt = photos[i].alt;
      image.fetchPriority = priority;
      image.src = photos[i].large;
      fullSize.set(i, image);
      // Warm the decoded image as well as the HTTP cache.
      if (priority === 'low') image.decode().catch(() => {});
    } else if (priority === 'high') {
      image.fetchPriority = 'high';
    }
    return image;
  }

  function releaseFrames(keep = []) {
    for (const [i, image] of fullSize) {
      if (keep.includes(i)) continue;
      if (!image.complete) image.removeAttribute('src');
      fullSize.delete(i);
    }
  }

  function showFrame(i, image) {
    const roll = starts.findIndex((s) => s > i) - 1;
    viewer.querySelector('img').replaceWith(image);
    $('.roll').textContent = 'Roll ' + pad(roll + 1);
    $('.counter').textContent = pad(i - starts[roll] + 1) + ' / ' + (starts[roll + 1] - starts[roll]);
  }

  function photo(n) {
    const i = wrap(n);
    index = i;
    const neighbors = [wrap(i - 1), wrap(i + 1)];
    releaseFrames([i, ...neighbors]);
    const full = loadFrame(i, 'high');
    for (const neighbor of neighbors) loadFrame(neighbor, 'low');

    if (full.complete && full.naturalWidth) {
      showFrame(i, full);
      return;
    }

    function showPreview() {
      const preview = new Image();
      preview.alt = photos[i].alt;
      preview.src = photos[i].small;
      showFrame(i, preview);
    }
    // On a fast sequence of clicks, keep the last sharp frame and its counter
    // together until the requested image is ready. Only preview on first open or error.
    if (!viewer.open) showPreview();
    const selected = () => viewer.open && index === i && fullSize.get(i) === full;
    full.decode().then(
      () => { if (selected()) showFrame(i, full); },
      () => { if (selected()) showPreview(); },
    );
  }
  function step(dir) {
    if (viewer.open) photo(index + dir);
    else {
      draw(current + dir);
      if (board.getBoundingClientRect().top < 0) $('main').scrollIntoView();
    }
  }
  for (let i = 0; i < count; i++) {
    const b = document.createElement('button');
    b.textContent = 'Roll ' + pad(i + 1);
    b.onclick = () => draw(i);
    $('nav').append(b);
  }
  toggle.onclick = () => setMode(!enabled);
  for (const b of document.querySelectorAll('.prev,.next'))
    b.onclick = () => step(b.classList.contains('prev') ? -1 : 1);
  function follow(e) {
    if (!enabled) return;
    const box = board.getBoundingClientRect();
    inspect(
      e.clientX - box.left,
      e.clientY - box.top,
      e.pointerType === 'touch' ? Math.min(124, box.width * 0.34) : 0,
    );
  }
  board.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      if (!touch || !enabled) return;
      if (Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > 7) blockTap = true;
    }
    follow(e);
  });
  board.onpointerdown = (e) => {
    blockTap = false;
    if (e.pointerType === 'touch' && enabled) {
      touch = { x: e.clientX, y: e.clientY };
      follow(e);
    }
  };
  board.onpointerup = board.onpointercancel = (e) => {
    if (e.pointerType === 'touch') {
      touch = null;
      hide();
    }
  };
  board.onpointerleave = hide;
  board.onpointerenter = (e) => {
    if (e.pointerType === 'mouse') follow(e);
  };
  board.onfocusin = (e) => {
    if (e.target.matches('a:focus-visible')) inspectFrame(e.target);
  };
  board.onfocusout = hide;
  board.onclick = (e) => {
    const a = e.target.closest('a');
    if (!a || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (blockTap && e.detail) return;
    hide();
    photo(Number(a.dataset.index));
    viewer.showModal();
    document.body.style.overflow = 'hidden';
  };

  $('.close').onclick = () => viewer.close();
  viewer.onclick = (e) => {
    if (e.target === viewer || e.target.tagName === 'IMG') viewer.close();
  };
  viewer.onclose = () => {
    if (viewer.open) return;
    releaseFrames();
    document.body.style.overflow = '';
    const roll = starts.findIndex((s) => s > index) - 1;
    if (current !== roll) draw(roll);
    const link = paper.querySelector('[data-index="' + index + '"]');
    link.focus({ preventScroll: true });
    const r = link.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) link.scrollIntoView({ block: 'center' });
    hide();
  };
  let down;
  viewer.addEventListener('touchstart', (e) => (down = e.touches.length === 1 ? e.touches[0] : null), {
    passive: true,
  });
  viewer.addEventListener(
    'touchend',
    (e) => {
      if (!down) return;
      const dx = e.changedTouches[0].clientX - down.clientX,
        dy = e.changedTouches[0].clientY - down.clientY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (e.cancelable) e.preventDefault();
        step(dx < 0 ? 1 : -1);
      }
    },
    { passive: false },
  );
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    }
    if (['l', 'z'].includes(e.key.toLowerCase()) && !viewer.open) setMode(!enabled);
    if (e.key === 'Escape') hide();
  });
  phone.onchange = () => draw(current);
  window.addEventListener('resize', () => {
    if (point) {
      const box = board.getBoundingClientRect();
      inspect(point[0] * box.width, point[1] * box.height, point[2]);
    }
  });
  setMode(enabled);
  draw(0, true);
})();
