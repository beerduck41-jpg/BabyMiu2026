import { headerArtwork } from './annual-visuals.js?v=20261228-20';
// Warm display assets only. Archive originals and media stay on demand.
import { variants } from './display-assets.js';

export function displaySource(path) {
  const key = path.startsWith('./') ? path : './' + path;
  if (headerArtwork[key]) return headerArtwork[key];
  const variant = variants[key];
  if (!variant) return path;
  const viewport = document.getElementById('viewport');
  const scale = Math.min(viewport.clientWidth / 1080, viewport.clientHeight / 1920);
  if (variant[2] * scale * (window.devicePixelRatio || 1) <= variant[0]) return variant[1];
  // Small high-DPR screens can still use a native-sized display encoding.
  return viewport.clientWidth <= 650 && variant[3] ? variant[3] : path;
}

function connectionQuality() {
  const connection = navigator.connection;
  if (document.hidden || connection?.saveData ||
      ['slow-2g', '2g'].includes(connection?.effectiveType)) return 0;
  if (connection?.effectiveType === '3g' || (connection?.downlink > 0 && connection.downlink < 1.5)) return 1;
  return connection?.effectiveType === '4g' && connection?.downlink >= 3 ? 3 : 2;
}

export function warmImages(paths, signal, max = 2) {
  return new Promise(resolve => {
    const limit = Math.min(max, connectionQuality());
    if (!limit || signal.aborted || !paths.length) { resolve(); return; }
    const images = new Set();
    let index = 0;
    function done() {
      signal.removeEventListener('abort', cancel);
      resolve();
    }
    function cancel() {
      for (const image of images) image.removeAttribute('src');
      images.clear();
      done();
    }
    function fill() {
      while (!signal.aborted && connectionQuality() && images.size < limit && index < paths.length) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.decoding = 'async';
        images.add(image);
        image.src = displaySource(paths[index++]);
        image.decode().catch(() => {}).finally(() => {
          images.delete(image);
          fill();
        });
      }
      if (!images.size) done();
    }
    signal.addEventListener('abort', cancel, { once: true });
    fill();
  });
}

const critical = [
  ['fix521/S01-base.webp','fix521/S01-title.webp','fix521/S01-hero.webp'],
  ['fix521/S02-base.webp','fix521/S02-head.webp','fix521/S02-title.webp','fix521/S02-hero.webp'],
  ['annual/P03/base.webp','annual/P03/map.webp','annual/P03/hero.webp','annual/P03/display01.webp'],
  ['fix521/S04-base.webp','fix521/S04-title.webp','fix521/S04-hero.webp'],
  ['fix521/S05-base.webp','fix521/S05-head.webp','fix521/S05-title.webp'],
  ['art/P06Base.webp','art/Logo.webp','annual/P06/arrow.webp'],
  ['native/legacy-base-07.webp','native/p07-initial-deck.webp','art/poem1.webp'],
  ['native/R08-base.webp','native/R08-head.webp','native/R08-title.webp'],
  ['native/legacy-base-09.webp','art/P09Title.webp','art/P09Main.webp'],
  ['native/R10-base.webp','native/R10-head.webp','native/R10-title.webp'],
  ['native/legacy-base-11.webp','art/P11Title.webp','art/P11Hero.webp'],
  ['native/R12-base.webp','native/R12-head.webp','native/R12-title.webp'],
  ['native/R13-base.webp','native/R13-head.webp','native/R13-title.webp'],
  ['native/R14-base.webp','native/R14-head.webp','native/R14-title.webp'],
  ['native/R15-base.webp','native/R15-head.webp','native/R15-title.webp'],
  ['native/R16-base-clean.webp','native/R16-head.webp','native/R16-title.webp'],
  ['native/R17-base.webp','native/R17-head.webp','native/R17-pretty.webp'],
  ['native/R18-base.webp','native/R18-head.webp','native/R18-title.webp'],
  ['native/R19-base.webp','art/Year26.webp','native/wheel-latest.webp'],
  ['./annual/P16A/base.webp','./annual/P16A/merry.webp','./annual/P16A/hero.webp'],
];

function whenIdle(callback, signal) {
  if (window.requestIdleCallback) {
    const id = requestIdleCallback(callback, { timeout: 1400 });
    signal.addEventListener('abort', () => cancelIdleCallback(id), { once: true });
  } else {
    const id = setTimeout(callback, 250);
    signal.addEventListener('abort', () => clearTimeout(id), { once: true });
  }
}

export function warmNext(page, following, signal) {
  if (!page || signal.aborted || !connectionQuality()) return;
  whenIdle(async () => {
    const quality = connectionQuality();
    if (signal.aborted || !quality) return;
    const budget = quality === 1 ? 1 : page === 3 ? 4 : 3;
    await warmImages(critical[page - 1].slice(0, budget), signal, 1);
    if (!following || signal.aborted || connectionQuality() !== 3) return;
    whenIdle(() => {
      if (connectionQuality() === 3) warmImages(critical[following - 1].slice(0, 1), signal, 1);
    }, signal);
  }, signal);
}
