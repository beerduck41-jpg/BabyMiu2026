import { displaySource, warmImages } from './asset-load.js?v=20261228-20';
const file = './native/';
const artwork = await fetch(file + 'objects.json').then(response => {
  if (!response.ok) throw new Error('无法加载 V5.2 图层坐标。');
  return response.json();
});

export const wheelSpots = artwork.wheelSpots;
export const nativeRect = key => artwork.rects[key];

const cityCards = [
  ['taipei', [737, 691, 293, 362]],
  ['macau', [481, 891, 266, 279]],
  ['chongqing', [767, 1001, 293, 320]],
  ['manila', [489, 1141, 292, 360]],
];
const brandOffsets = [0, 326, 652, 992.601, 1318.601, 1648, 1974];
const brandTrackLength = 2300;
const wishBox = [769, 1256, 218, 39];
const statBox = [557, 1257, 468, 100];

export function visual(api, key, parent = api.canvas) {
  const rect = artwork.rects[key];
  if (!rect) return null;
  const node = api.picture(parent, file + key + '.webp', rect);
  node.dataset.part = key;
  return node;
}

async function arrive(api, node, duration = 370, frames = [{ opacity: 0 }, { opacity: 1 }]) {
  if (!node || api.signal.aborted) return node;
  node.style.visibility = 'hidden';
  if (node instanceof HTMLImageElement) await node.decode();
  if (api.signal.aborted) return node;
  node.style.visibility = '';
  await api.fx(node, frames, { duration }).finished;
  return node;
}

async function steps(api, names) {
  if (names.length > 1) warmImages(names.slice(1).map(name=>file+name+'.webp'),api.signal);
  for (const name of names) {
    if (api.signal.aborted) return;
    await arrive(api, visual(api, name), name.endsWith('base') ? 290 : 370);
  }
}

async function copy(api, page, ids) {
  if (api.signal.aborted) return;
  const layer = document.createElement('div');
  layer.className = 'layer full';
  layer.dataset.part = page + '-copy';
  api.canvas.append(layer);
  await api.renderCopy(layer, 'L' + page.slice(1), page, ids);
  await arrive(api, layer, 650);
}

async function revealPart(api, part, node, duration) {
  await arrive(api, node, duration);
  if (!api.signal.aborted) node.dataset.entered = part;
  return node;
}

function revealArtwork(api, key, duration) {
  if (api.signal.aborted) return;
  const node = visual(api, key);
  if (!node) throw new Error('缺少原生图层：' + key);
  return revealPart(api, key, node, duration);
}

async function revealParagraphs(api, page, paragraphs) {
  if (api.signal.aborted) return;
  const layer = document.createElement('div');
  layer.className = 'layer full';
  layer.style.visibility = 'hidden';
  api.canvas.append(layer);
  await api.renderCopy(layer, 'L' + page.slice(1), page, paragraphs.flat());
  if (api.signal.aborted) return;
  const groups = paragraphs.map(ids => ids.map(id => layer.querySelector('[data-element-id="' + id + '"], [id="' + id + '"]')).filter(Boolean));
  for (const node of groups.flat()) node.style.opacity = '0';
  layer.style.visibility = '';
  for (const [i, group] of groups.entries()) {
    if (api.signal.aborted) return;
    await Promise.all(group.map(node => {
      node.style.opacity = '';
      return api.fx(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 590 }).finished;
    }));
    layer.dataset.entered = page + '-paragraph-' + (i + 1);
  }
}

async function finish(api, number) {
  if (api.signal.aborted) return;
  await steps(api, ['R' + String(number).padStart(2, '0') + '-next']);
  if (!api.signal.aborted) api.next(number);
}

export function makeTrack(api, {
  name, viewport, entries, axis = 'x', length, speed, wheel = false, onSelect, locked = false,
}) {
  const horizontal = axis === 'x';
  const root = api.bounds(document.createElement('div'), viewport);
  root.className = 'review-track ' + name;
  if (locked) root.hidden = true;
  root.style.touchAction = horizontal ? 'pan-y' : 'none';
  const rail = document.createElement('div');
  rail.className = 'review-rail';
  const primary = horizontal ? 'left' : 'top';
  const cross = horizontal ? 'top' : 'left';
  root.append(rail);
  api.canvas.append(root);
  let offset = 0;
  let pauseUntil = 0;
  let pointer = null;
  let suppress = false;
  let paused = false;
  let moving = false;
  let frame;
  let previous;
  let firstMotion;

  for (let repeat = 0; repeat < 2; repeat++) {
    entries.forEach((entry, index) => {
      const tile = api.button('', () => {
        if (suppress) return;
        paused = true;
        onSelect(index, () => { paused = false; pauseUntil = performance.now() + 240; });
      });
      tile.className = 'review-tile';
      if (locked) {
        tile.style.opacity = '0';
        tile.disabled = true;
      }
      tile.dataset.entry = index;
      tile.setAttribute('aria-label', entry.label);
      tile.style[primary] = entry.offset + repeat * length + 'px';
      tile.style[cross] = '0';
      if (repeat) tile.tabIndex = -1;
      const image = new Image();
      image.src = displaySource(entry.thumbnail);
      image.alt = '';
      image.style.width = entry.width + 'px';
      image.style.height = entry.height + 'px';
      tile.append(image);
      rail.append(tile);
    });
  }

  function draw(time) {
    if (moving && !paused && !pointer && !api.reduced.matches && previous !== undefined && time > pauseUntil) {
      offset += Math.min(time - previous, 45) * speed / 1000;
    }
    previous = time;
    offset = ((offset % length) + length) % length;
    rail.style.transform = horizontal ? 'translateX(' + -offset + 'px)' : 'translateY(' + -offset + 'px)';
    root.dataset.offset = offset.toFixed(2);
    if (offset > 0) firstMotion?.();
    frame = requestAnimationFrame(draw);
  }
  const options = { signal: api.signal };
  const coordinate = event => horizontal ? event.clientX : event.clientY;
  root.addEventListener('pointerdown', event => {
    if (locked || pointer || event.button !== 0) return;
    suppress = false;
    pointer = { id: event.pointerId, start: coordinate(event), last: coordinate(event) };
  }, options);
  root.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const point = coordinate(event);
    if (!suppress && Math.abs(point - pointer.start) > 5) {
      suppress = true;
      root.setPointerCapture(event.pointerId);
    }
    if (suppress) offset += (pointer.last - point) / api.scale();
    pointer.last = point;
  }, options);
  function release(event) {
    if (pointer?.id !== event.pointerId || (event.type === 'lostpointercapture' && event.target !== root)) return;
    pointer = null;
    pauseUntil = performance.now() + 650;
    api.later(() => { suppress = false; }, 120);
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(event, release, options);
  root.addEventListener('pointerleave', event => { if (!suppress) release(event); }, options);
  if (wheel) root.addEventListener('wheel', event => {
    event.preventDefault();
    if (locked) return;
    offset += event.deltaY / api.scale();
    pauseUntil = performance.now() + 650;
  }, { ...options, passive: false });
  root.addEventListener('focusin', event => {
    if (!event.target.matches('.review-tile') || (name === 'viral-track' && (pointer || paused))) return;
    const tileIndex = Number(event.target.dataset.entry);
    const visibleDistance = entries[tileIndex].offset - offset;
    if (visibleDistance >= viewport[horizontal ? 2 : 3] || visibleDistance < -entries[tileIndex][horizontal ? 'width' : 'height'] / 2) {
      offset = entries[tileIndex].offset;
    }
    pauseUntil = performance.now() + 1400;
  }, options);
  frame = requestAnimationFrame(draw);
  api.cleanup(() => cancelAnimationFrame(frame));
  return {
    node: root,
    start() {
      moving = true;
      if (!locked || api.reduced.matches) {
        locked = false;
        return;
      }
      return new Promise(resolve => {
        firstMotion = () => {
          api.signal.removeEventListener('abort', firstMotion);
          firstMotion = undefined;
          locked = false;
          resolve();
        };
        api.signal.addEventListener('abort', firstMotion, { once: true });
      });
    },
  };
}

export async function world(api) {
  const archive = api.entry('P03', 'archive-cities');
  const items = cityCards.map(([city], index) => ({
    src: './media/world/' + city + '-card.jpg', label: archive[index],
  }));
  await steps(api, ['R03-base', 'R03-head', 'R03-title', 'R03-reflect', 'R03-hero', 'R03-map']);
  for (let index = 0; index < items.length; index++) {
    if (api.signal.aborted) return;
    if (index > 0) {
      const fromRight = index < 3;
      const route = visual(api, 'R03-route' + index);
      await arrive(api, route, 580, [
        { clipPath: fromRight ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0)' },
      ]);
    }
    await steps(api, ['R03-city' + (index + 1)]);
    if (api.signal.aborted) return;
    api.hit(api.canvas, items[index].label, cityCards[index][1], () => api.gallery(items, index));
  }
  await steps(api, ['R03-archive', 'R03-decor', 'R03-hand']);
  if (api.signal.aborted) return;
  api.hit(api.canvas, api.word('tourArchive'), [58, 1200, 460, 260], () => api.gallery(items, 0, undefined, api.word('tourArchive')));
  await copy(api, 'P03', ['text-001', 'text-002', 'text-003', 'text-004']);
  await finish(api, 3);
}

export async function brands(api) {
  await steps(api, ['R10-base', 'R10-head', 'R10-title']);
  if (api.signal.aborted) return;
  const labels = api.entry('P10', 'brand-labels');
  const entries = labels.map((label, i) => ({
    label, offset: brandOffsets[i], width: 306, height: 490,
    thumbnail: file + 'brand-' + (i + 1) + '.webp',
    src: file + 'brand-full-' + (i + 1) + (i < 5 ? '.webp' : '.jpg'),
  }));
  const track = makeTrack(api, {
    name: 'brand-track', viewport: [61, 631, 1019, 490], entries, length: brandTrackLength, speed: 29,
    onSelect: (index, done) => api.gallery(entries, index, done, api.word('brandArchive')),
  });
  await Promise.all([...track.node.querySelectorAll('img')].map(image => image.decode()));
  const tiles = [...track.node.querySelectorAll('.review-tile')];
  for (const tile of tiles) {
    tile.style.opacity = '0';
    tile.disabled = true;
  }
  // Keep the five original beats. The new offscreen cards share the fifth beat.
  const finalBeat = 4;
  for (let i = 0; i <= finalBeat && !api.signal.aborted; i++) {
    const indices = i === finalBeat ? entries.slice(i).map((_, index) => i + index) : [i];
    const batch = indices.flatMap(index => [tiles[index], tiles[index + entries.length]]);
    await Promise.all(batch.map(async tile => {
      tile.style.opacity = '1';
      await arrive(api, tile, 220);
      tile.disabled = false;
    }));
  }
  if (api.signal.aborted) return;
  track.start();
  await steps(api, ['R10-detail']);
  await copy(api, 'P10', ['text-005']);
  await finish(api, 10);
}

export async function birthdayPage(api) {
  await steps(api, ['R13-base', 'R13-head', 'R13-title', 'R13-reflect', 'R13-hero', 'R13-pout',
    'R13-adult', 'R13-ice', 'R13-bow', 'R13-decor-no-stars']);
  if (api.signal.aborted) return;

  const stars = ['birthday-star-1', 'birthday-star-2', 'birthday-star-3', 'birthday-star-4'];
  for (const key of stars) {
    if (api.signal.aborted) return;
    const star = await revealArtwork(api, key, 250);
    if (api.signal.aborted) return;
    api.fx(star, [
      { transform: 'rotate(0deg)', opacity: 1 },
      { transform: 'rotate(180deg)', opacity: .72 },
      { transform: 'rotate(360deg)', opacity: 1 },
    ], { duration: 9500, iterations: Infinity, easing: 'linear' });
    api.hit(api.canvas, api.word('birthdayStar') + ' ' + key.at(-1), nativeRect(key), () => {
      api.fx(star, [{ scale: '1' }, { scale: '1.32', filter: 'brightness(1.3)' }, { scale: '1' }],
        { duration: 510, fill: 'none' });
      api.announce(api.word('birthdayStarFeedback'));
    });
  }

  await revealArtwork(api, 'R13-cake', 430);
  if (api.signal.aborted) return;
  const candle = await revealArtwork(api, 'special-candle', 370);
  candle.classList.add('birthday-candle');
  if (api.signal.aborted) return;
  const flame = await revealArtwork(api, 'wish-flames', 310);
  flame.classList.add('birthday-flame');
  if (api.signal.aborted) return;
  const flicker = api.fx(flame, [{ opacity: .82 }, { opacity: 1 }, { opacity: .82 }],
    { duration: 1600, iterations: Infinity, easing: 'ease-in-out' });

  const wishArt = await revealArtwork(api, 'R13-wish', 420);
  if (api.signal.aborted) return;
  const guide = api.fx(wishArt, [{ scale: '1' }, { scale: '1.035' }, { scale: '1' }],
    { duration: 2300, iterations: Infinity, easing: 'ease-in-out' });
  const control = api.hit(api.canvas, api.word('wish'), wishBox, () => {
    if (control.disabled) return;
    control.disabled = true;
    makeWish().catch(error => { if (!api.signal.aborted) console.error('P13', error); });
  });
  const [starX, starY, starW, starH] = nativeRect(stars[3]);
  const cursor = api.picture(api.canvas, file + 'new-cursor.webp', [starX + starW / 2, starY + starH / 2, 58, 61]);
  cursor.classList.add('restore-guide');
  await revealPart(api, 'birthday-star-guide', cursor, 350);
  if (api.signal.aborted) return;
  api.fx(cursor, [{ transform: 'none' }, { transform: 'scale(.86)' }, { transform: 'none' }],
    { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });

  async function makeWish() {
    guide.cancel?.();
    await api.fx(wishArt, [{ scale: '1' }, { scale: '.975' }, { scale: '1' }], { duration: 210 }).finished;
    flicker.cancel?.();
    await api.fx(flame, [{ opacity: 1 }, { opacity: 0 }], { duration: 490 }).finished;
    flame.remove();
    if (api.signal.aborted) return;
    api.announce(api.word('wishDone'));
    await revealArtwork(api, 'R13-letter', 550);
    await copy(api, 'P13', ['text-002', 'text-003', 'text-004', 'text-005', 'text-006', 'text-007', 'text-008']);
    await finish(api, 13);
  }
}

const movieFrames = [
  ['monitor', 'movieMonitor', [70, 510, 695, 462]],
  ['film1', 'movieStill1', [816, 508, 191, 235]],
  ['film2', 'movieStill2', [816, 780, 191, 184]],
  ['night', 'movieNight', [71, 1029, 345, 164]],
  ['off', 'movieOff', [465, 1020, 269, 171]],
];

export async function movie(api) {
  await steps(api, ['R14-base', 'R14-head', 'R14-title', 'R14-reflect', 'R14-clapbase']);
  if (api.signal.aborted) return;
  const top = await arrive(api, visual(api, 'clap-top'), 280);
  if (top && !api.signal.aborted) {
    const [x, y] = artwork.rects['clap-top'];
    top.style.transformOrigin = (871.12 - x) + 'px ' + (326.39 - y) + 'px';
    await api.fx(top, [
      { transform: 'rotate(0deg)' }, { transform: 'rotate(-16deg)', offset: .36 },
      { transform: 'rotate(-16deg)', offset: .60 }, { transform: 'rotate(0deg)', offset: .84 },
      { transform: 'rotate(-1.5deg)', offset: .91 }, { transform: 'rotate(0deg)' },
    ], { duration: 790, easing: 'cubic-bezier(.34,.17,.41,.99)' }).finished;
  }
  await steps(api, ['R14-subtitle']);
  const items = movieFrames.map(([key, label]) => ({ src: file + key + '-full.webp', label: api.word(label) }));
  for (let i = 0; i < movieFrames.length; i++) {
    const [key, , box] = movieFrames[i];
    await steps(api, ['R14-' + key]);
    if (api.signal.aborted) return;
    if (i === 0) {
      const rec = await arrive(api, visual(api, 'clap-rec'), 170);
      if (rec) api.fx(rec, [{ opacity: 1 }, { opacity: .52 }, { opacity: 1 }],
        { duration: 2550, easing: 'ease-in-out', iterations: Infinity });
    }
    api.hit(api.canvas, items[i].label, box, () => api.gallery(items, i));
  }
  await copy(api, 'P14', ['text-004', 'text-005', 'text-006', 'text-007', 'text-008', 'text-009']);
  await steps(api, ['R14-hand']);
  await finish(api, 14);
}

const editorialFrames = [
  ['hero', 'thai-full', 'thaiPortrait', [64, 446, 462, 768]],
  ['cover', 'elle-cover-full', 'elleCover', [554, 426, 449, 518]],
  ['article', 'elle-article-full', 'elleArticle', [542, 945, 225, 300]],
  ['asean', 'asean-full', 'aseanArticle', [790, 940, 237, 292]],
  ['runway', 'runway-full', 'thaiRunway', [69, 1012, 176, 195]],
];

export async function heritage(api) {
  await steps(api, ['R15-base', 'R15-head', 'R15-title', 'R15-reflect']);
  const items = editorialFrames.map(([, asset, label]) => ({ src: file + asset + '.webp', label: api.word(label) }));
  for (let i = 0; i < editorialFrames.length; i++) {
    const [key, , , box] = editorialFrames[i];
    await steps(api, ['R15-' + key]);
    if (api.signal.aborted) return;
    api.hit(api.canvas, items[i].label, box, () => api.gallery(items, i));
  }
  await steps(api, ['R15-detail']);
  await copy(api, 'P15', ['text-004', 'text-005', 'text-006', 'text-007', 'text-008']);
  await steps(api, ['R15-hand']);
  await finish(api, 15);
}

export async function viral(api) {
  const base = await revealArtwork(api, 'R17-base', 290);
  await revealArtwork(api, 'R17-head', 340);
  for (const key of ['R17-pretty', 'R17-viral', 'R17-reflect', 'R17-number']) {
    await revealArtwork(api, key, 420);
  }
  await paintedStage('A');

  for (const key of ['R17-video-frame', 'R17-video-cover', 'R17-video-controls', 'R17-video-progress']) {
    await revealArtwork(api, key, 420);
  }
  if (api.signal.aborted) return;
  const video = api.tiktokPlayer();
  await paintedStage('B');

  let offset = 0;
  const entries = api.entry('P17', 'film-labels').map((label, i) => {
    const src = './media/tiktok-' + (i + 1) + '.jpg';
    const entry = { src, thumbnail: src, label, offset, width: 403, height: api.screens[i] };
    offset += entry.height + 12;
    return entry;
  });
  warmImages(entries.map(entry=>entry.thumbnail),api.signal);
  await revealArtwork(api, 'R17-section-title', 390);
  await revealArtwork(api, 'R17-section-subtitle', 340);
  await revealArtwork(api, 'R17-film', 440);
  await paintedStage('C');
  if (api.signal.aborted) return;

  const track = makeTrack(api, {
    name: 'viral-track', viewport: [590, 579, 403, 632], entries, axis: 'y', length: offset, speed: 30, wheel: true, locked: true,
    onSelect: (index, done) => {
      video.pause();
      api.gallery(entries, index, done, api.word('miuEffect'));
    },
  });
  const tiles = [...track.node.querySelectorAll('.review-tile')];
  await Promise.all(tiles.map(tile => tile.querySelector('img').decode()));
  if (api.signal.aborted) return;
  track.node.hidden = false;
  for (let i = 0; i < entries.length; i++) {
    const pair = [tiles[i], tiles[i + entries.length]];
    await Promise.all(pair.map(async tile => {
      await api.fx(tile, [{ opacity: 0 }, { opacity: 1 }], { duration: 310 }).finished;
      if (api.signal.aborted) return;
      tile.style.opacity = '1';
      tile.dataset.entered = 'viral-screenshot-' + (i + 1);
    }));
    if (api.signal.aborted) return;
  }
  await track.start();
  if (api.signal.aborted) return;
  for (const tile of tiles) tile.disabled = false;
  track.node.dataset.entered = 'viral-loop';
  await paintedStage('D');
  if (api.signal.aborted) return;
  const stat = document.createElement('div');
  stat.className = 'layer full';
  if (api.signal.aborted) return;
  api.canvas.append(stat);
  await revealPart(api, 'R17-stat', visual(api, 'R17-stat', stat), 490);
  if (api.signal.aborted) return;
  const heart = await revealPart(api, 'stat-heart', visual(api, 'stat-heart', stat), 265);
  await revealArtwork(api, 'mini-heart', 180);
  if (api.signal.aborted) return;
  stat.style.transformOrigin = '791px 1308px';
  api.hit(api.canvas, api.word('millionLikes'), statBox, () => {
    const pulse = [{ transform: 'scale(1)' }, { transform: 'scale(1.025)' }, { transform: 'scale(1)' }];
    api.fx(stat, pulse, { duration: 420 });
    if (heart) api.fx(heart, [{ transform: 'scale(1)' }, { transform: 'translateY(-8px) scale(1.18)' },
      { transform: 'scale(1)' }], { duration: 450 });
    if (api.reduced.matches) return;
    for (const [i, x] of [-96, -60, -24, 17, 52, 71].entries()) {
      const particle = visual(api, 'stat-heart');
      if (!particle) continue;
      particle.classList.add('heart-particle');
      const motion = api.fx(particle, [
        { opacity: .92, transform: 'translate(0,0) scale(.55)' },
        { opacity: 0, transform: 'translate(' + x + 'px,' + (-91 - (i % 3) * 38) + 'px) scale(.82)' },
      ], { duration: 740 + i * 35, delay: i * 38 });
      motion.finished.then(() => particle.remove()).catch(() => particle.remove());
    }
  });
  const cursor = await revealArtwork(api, 'new-cursor', 260);
  if (api.signal.aborted) return;
  cursor.classList.add('stat-cursor');
  api.fx(cursor, [{ scale: '1' }, { scale: '.92' }, { scale: '1' }],
    { duration: 2400, iterations: Infinity, easing: 'ease-in-out' });
  await revealArtwork(api, 'R17-stars', 320);
  await revealArtwork(api, 'R17-hand', 540);
  await revealParagraphs(api, 'P17', [['text-006'], ['text-005', 'text-004'], ['text-003'], ['text-002']]);
  await revealArtwork(api, 'R17-next', 580);
  if (api.signal.aborted) return;
  api.next(17, nativeRect('R17-next'));
  await paintedStage('E');

  // Let the completed phase reach the screen before preparing the next one.
  function paintedStage(stage) {
    if (api.signal.aborted) return;
    if (stage) base.dataset.viralStage = stage;
    if (api.reduced.matches) return;
    return new Promise(resolve => {
      let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(complete); });
      function complete() {
        cancelAnimationFrame(frame);
        api.signal.removeEventListener('abort', complete);
        resolve();
      }
      api.signal.addEventListener('abort', complete, { once: true });
    });
  }

}

export async function parisArchive(api) {
  await steps(api, ['R02-base', 'R02-head', 'R02-title', 'R02-reflect', 'R02-hero', 'R02-date',
    'R02-paris', 'R02-close', 'R02-tweed', 'R02-archive', 'R02-decor', 'R02-hand']);
  if (api.signal.aborted) return;
  const entries = [1,2].map(index => ({src:file+'paris-archive-'+index+'.webp',label:api.word('parisArchive')+' '+index}));
  api.hit(api.canvas, api.word('parisArchive'), [69,1248,455,260], () => api.gallery(entries,0));
  await copy(api,'P02',['text-002','text-003','text-004']);
  await legacyNext(api,2);
}

export async function tapes(api) {
  await steps(api,['R12-base','R12-head','R12-title','R12-player','R12-prompt']);
  if (api.signal.aborted) return;
  const captions = api.entry('P12','performance-labels');
  const strip = api.bounds(document.createElement('div'),[54,1290,972,285]);
  strip.className = 'tape-strip';
  api.canvas.append(strip);
  const video = api.bounds(document.createElement('video'),[71,434,938,527]);
  video.className = 'inline-video';
  video.hidden = true;
  video.playsInline = true;
  video.preload = 'none';
  api.canvas.append(video);
  api.bindVideo(video);
  let active = 0;
  const title = api.bounds(document.createElement('div'),[81,991,690,31]);
  title.className = 'tape-title';title.hidden = true;
  api.canvas.append(title);
  const progress = api.bounds(document.createElement('input'),[313,1050,471,44]);
  progress.type='range';progress.min='0';progress.max='100';progress.value='0';progress.disabled=true;
  progress.className='film-seek';progress.setAttribute('aria-label',api.word('seek'));api.canvas.append(progress);
  const line = api.bounds(document.createElement('div'),[318,1073,462,3]);
  line.className='film-progress';api.canvas.append(line);
  function select(index) {
    active = (index + captions.length) % captions.length;
    video.pause();video.hidden=active===0;video.src='./media/tapes/tape-'+(active+1)+'.mp4';
    progress.value='0';progress.disabled=true;line.style.transform='scaleX(0)';
    title.textContent=captions[active];title.hidden=active===0;
    if(active!==0)video.poster=file+'tape-'+(active+1)+'-poster.jpg';
    else video.removeAttribute('poster');
    strip.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===active)));
  }
  async function toggle() {
    if (!video.getAttribute('src')) select(0);
    video.hidden=false;
    if (video.paused) await video.play().catch(() => {video.hidden=true;});
    else video.pause();
  }
  for (const [label,rect,action] of [
    [api.word('playPause'),[122,1042,96,62],toggle],
    [api.word('previousImage'),[86,1046,42,60],()=>select(active-1)],
    [api.word('nextImage'),[217,1046,42,60],()=>select(active+1)],
    [api.word('fullscreen'),[950,1046,64,60],()=>{if(!video.hidden)video.requestFullscreen?.().catch(()=>{});}],
  ]) api.hit(api.canvas,label,rect,action).classList.add('tiktok-control');
  video.addEventListener('playing',()=>{progress.disabled=false;},{signal:api.signal});
  video.addEventListener('timeupdate',()=>{
    const value=video.duration?video.currentTime/video.duration:0;
    progress.value=String(value*100);line.style.transform='scaleX('+value+')';
  },{signal:api.signal});
  progress.addEventListener('input',()=>{if(video.duration)video.currentTime=video.duration*Number(progress.value)/100;},{signal:api.signal});
  let drag;
  strip.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse')drag={id:event.pointerId,x:event.clientX,scroll:strip.scrollLeft};},{signal:api.signal});
  strip.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId||Math.abs(event.clientX-drag.x)<5)return;
    strip.setPointerCapture(event.pointerId);
    strip.scrollLeft=drag.scroll+(drag.x-event.clientX)/api.scale();
  },{signal:api.signal});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])strip.addEventListener(event,()=>{drag=null;},{signal:api.signal});
  strip.addEventListener('pointerleave',event=>{if(!strip.hasPointerCapture(event.pointerId))drag=null;},{signal:api.signal});
  for (const [i, caption] of captions.entries()) {
    if (api.signal.aborted) return;
    const button = api.button('',()=>select(i));
    button.setAttribute('aria-label',caption);button.setAttribute('aria-pressed',String(i===0));
    const img = new Image();
    img.src=file+'tape-'+(i+1)+'.webp';img.alt='';button.append(img);
    strip.append(button);
    await img.decode();
    await arrive(api,button,220);
  }
  await steps(api,['R12-note']);
  await finish(api,12);
}

const hongKongPhotos = [
  ['R16-live', 'live-cover.png', [66, 592, 448, 252]],
  ['R16-black', 'black-suit.jpg', [52, 923, 174, 248]],
  ['R16-white', 'together.jpg', [228, 945, 163, 226]],
  ['R16-mic', 'microphone.jpg', [392, 964, 138, 207]],
  ['R16-hero', 'red-dress.jpg', [538, 451, 490, 737]],
  ['R16-farewell', 'farewell.jpg', [706, 1213, 373, 525]],
];

function dwell(api, duration) {
  if (api.reduced.matches || api.signal.aborted) return;
  return new Promise(resolve => {
    const complete = () => {
      clearTimeout(timer);
      api.signal.removeEventListener('abort', complete);
      resolve();
    };
    const timer = setTimeout(complete, duration);
    api.signal.addEventListener('abort', complete, { once: true });
  });
}

export async function hongKongPage(api) {
  await steps(api, ['R16-base-clean', 'R16-head', 'R16-title', 'R16-detail']);
  const labels = api.entry('P16', 'photo-labels');
  const photos = hongKongPhotos.map(([, asset], i) => ({ src: './media/hong-kong/' + asset, label: labels[i] }));
  async function addPhoto(index) {
    const [part, , rect] = hongKongPhotos[index];
    await revealArtwork(api, part, 575);
    if (api.signal.aborted) return;
    const available = photos.slice(0, index + 1);
    api.hit(api.canvas, photos[index].label, rect,
      () => api.gallery(api.canvas.querySelector('[data-entered="R16-farewell"]') ? photos : available,
        index, undefined, api.word('hongKongArchive')));
  }
  warmImages(hongKongPhotos.slice(1,5).map(([part])=>file+part+'.webp'),api.signal);
  for (let i = 0; i < 5 && !api.signal.aborted; i++) {
    await addPhoto(i);
    if (api.signal.aborted) return;
    if (i === 0) {
      const play = () => api.videoDialog(api.word('seasonalWindTitle'), './media/seasonal-wind.mp4');
      api.hit(api.canvas, api.word('seasonalWind'), [81, 768, 58, 62], play);
      api.hit(api.canvas, api.word('seasonalWind'), [65, 851, 48, 38], play).tabIndex = -1;
    }
    if (i < 4) await dwell(api, 190);
  }
  for (const [i, text] of ['你', '似季候風', '抵擋計劃', '全也無用'].entries()) {
    if (api.signal.aborted) return;
    const lyric = api.picture(api.canvas, './art/Lyric' + (i + 1) + '.webp');
    lyric.dataset.lyric = text;
    await revealPart(api, 'lyric-' + (i + 1), lyric, 660);
  }
  await revealArtwork(api, 'R16-editorial-panel', 530);
  await revealParagraphs(api, 'P16', [['text-017'], ['text-016'], ['text-013'],
    ['text-015'], ['text-014'], ['text-012'], ['text-011']]);
  if (api.signal.aborted) return;
  await addPhoto(5);
  await steps(api, ['R16-hand']);
  await finish(api, 16);
}

export async function milestone(api) {
  await steps(api,['R18-base','R18-head','R18-title','R18-reflect','R18-label']);
  if (api.signal.aborted) return;
  const layer = document.createElement('div');
  layer.className = 'layer full';
  layer.role = 'img';
  layer.setAttribute('aria-label', api.entry('P18','counter-end'));
  api.canvas.append(layer);
  const characters = await Promise.all([...Array.from('0123456789.M')].map(async ch => {
    const key = 'glyph-'+(ch==='.'?'dot':ch==='M'?'m':ch);
    const glyph = new Image();
    glyph.src = file+key+'.webp';
    await glyph.decode();
    return [ch, glyph];
  }));
  const glyphs = Object.fromEntries(characters);
  const frame = document.createElement('canvas');
  frame.width = 1080;frame.height = 1920;frame.className='layer full';
  layer.append(frame);
  function draw(value) {
    frame.dataset.value=value;
    const context=frame.getContext('2d');
    context.clearRect(0,0,1080,1920);
    let x=148;
    for(const ch of value) {
      const key='glyph-'+(ch==='.'?'dot':ch==='M'?'m':ch);
      const [,,w,h]=artwork.rects[key];
      context.drawImage(glyphs[ch],x,374,w,h);
      x+=w;
    }
  }
  if (!api.reduced.matches) await new Promise(resolve => {
    const first=performance.now(), cancel=()=>{cancelAnimationFrame(id);resolve();};
    let id;
    function frameAt(time) {
      const progress=Math.max(0,Math.min(1,(time-first)/2000)), count=1.5*(1-(1-progress)**3);
      draw(progress===0?'0':count.toFixed(1)+'M');
      if(progress===1){api.signal.removeEventListener('abort',cancel);resolve();}
      else id=requestAnimationFrame(frameAt);
    }
    draw('0');id=requestAnimationFrame(frameAt);
    api.signal.addEventListener('abort',cancel,{once:true});
  });
  if(api.signal.aborted)return;
  frame.remove();
  await arrive(api,visual(api,'num-final',layer),140);
  // Both versions retain the original overlay relationship from the integrated artwork.
  await arrive(api,visual(api,'num-outline'),650);
  await steps(api,['R18-social','R18-hand']);
  if(api.signal.aborted)return;
  api.hit(api.canvas,api.word('instagramViewing'),[134,919,812,445],()=>api.gallery([{src:file+'instagram-full.webp',label:api.word('instagramViewing')}],0));
  await copy(api,'P18',['text-002','text-003','text-004','text-005']);
  await finish(api,18);
}

export async function fashion(api) {
  await steps(api,['R08-base','R08-head','R08-title']);
  if (api.signal.aborted) return;
  const frameFiles=['photo-1.jpg','photo-2.jpg','photo-3.jpg','photo-4.jpg','photo-5.jpg','photo-6.webp','gif-28.webp'];
  const labels=api.entry('P08','film-labels');
  const entries=frameFiles.map((asset,i)=>({
    label:labels[i], src:'./media/fashion/'+asset, offset:i*530, width:427, height:530,
    thumbnail:file+(i<6?'p08-card-'+(i+1):'p08-motion')+'.svg',
  }));
  const rail=makeTrack(api,{name:'fashion-track',viewport:[660,-53,427,1973],entries,axis:'y',length:3710,speed:27,wheel:true,
    onSelect:(index,resume)=>api.gallery(entries,index,resume,api.word('fashionArchive'))});
  await arrive(api,rail.node,520);
  await steps(api,[artwork.rects['fashion-foreground']?'fashion-foreground':'R08-hero','R08-hand']);
  if(api.signal.aborted)return;
  rail.start();
  if(!api.reduced.matches){
    const frames=await fetch(file+'p08-gif.json').then(response=>response.json());
    if(api.signal.aborted)return;
    const targets=[...rail.node.querySelectorAll('[data-entry="6"]')].map(tile=>{
      const im=new Image();im.alt='';im.className='fashion-gif';tile.append(im);return {im,tile};
    });
    const images=new Map();
    function queue(index) {
      for (let i=0;i<4;i++){
        const at=(index+i)%frames.length;
        if(images.has(at))continue;
        const img=new Image();
        img.fetchPriority='low';
        img.src=frames[at].url;
        images.set(at,img);
      }
    }
    let index=0,last=0,carried=0,raf;
    function loop(time){
      const bounds=rail.node.getBoundingClientRect();
      const tiles=targets.map(target=>({ ...target, section:target.tile.getBoundingClientRect() }));
      const visible=tiles.filter(({section})=>section.bottom>bounds.top&&section.top<bounds.bottom);
      if(tiles.some(({section})=>section.bottom>bounds.top-160&&section.top<bounds.bottom+160)){
        queue(index);
      }
      if(visible.length){
        carried+=last?Math.min(time-last,75):0;
        const frame=images.get(index);
        if(carried>=frames[index].hold&&frame?.complete){
          if(frame.naturalWidth)visible.forEach(({im})=>{im.src=frame.src;});
          else images.delete(index);
          index=(index+1)%frames.length;carried=0;
        }
      }
      last=time;
      raf=requestAnimationFrame(loop);
    }
    raf=requestAnimationFrame(loop);
    api.cleanup(()=>cancelAnimationFrame(raf));
  }
  await finish(api,8);
}

export async function drama(api) {
  await steps(api,['R04-base','R04-head','R04-title','R04-reflect','R04-hero','R04-date',
    'R04-detail','R04-right1','R04-film','R04-right2','R04-right3','R04-detail2','R04-decor','R04-hand']);
  if(api.signal.aborted)return;
  api.hit(api.canvas,api.word('necklace'),[94,1115,590,365],()=>api.videoDialog(api.word('necklaceTitle'),'./media/necklace.mp4'));
  await copy(api,'P04',['text-003','text-004','text-005']);
  await finish(api,4);
}

export async function sports(api) {
  await steps(api,['R05-base','R05-head','R05-title','R05-reflect','R05-hero','R05-date','R05-tv']);
  for(const [key,rest] of [['R05-channel',['R05-left','R05-right']],['R05-cute',[]]]){
    if(api.signal.aborted)return;
    await arrive(api,visual(api,key),510,[{opacity:0,filter:'brightness(1.6)'},{opacity:.75,filter:'brightness(1.24)',offset:.42},{opacity:1,filter:'none'}]);
    await steps(api,rest);
  }
  await steps(api,['R05-archive','R05-decor','R05-hand']);
  await copy(api,'P05',['text-002','text-003','text-004']);
  await finish(api,5);
}

export async function legacyNext(api, number) {
  await steps(api,['legacy-nav-'+String(number).padStart(2,'0')]);
  if(!api.signal.aborted)api.next(number);
}
