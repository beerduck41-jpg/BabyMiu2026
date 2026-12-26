const main = new Audio('./media/main.m4a');
const paris = new Audio('./media/paris.m4a');
main.loop = paris.loop = true;
main.preload = paris.preload = 'none';
let current = main;
let requested = true;
let activated = false;
let hold = null;
let revision = 0;
let ctx;
let analyser;
let source;

function reconcile() {
  const ticket = ++revision;
  const track = current;
  for (const other of [main, paris]) if (other !== track || hold || !requested) other.pause();
  if (!activated || hold || !requested) return;
  track.play().then(() => {
    if (ticket !== revision && (track !== current || hold || !requested)) track.pause();
  }).catch(() => {});
}

export const music = {
  enter(page, deferStart = false) {
    const next = page === 6 || page === 7 ? paris : main;
    if (current !== next) current.pause();
    current = next;
    if (!deferStart) reconcile();
  },
  toggle() {
    requested = !activated || !requested;
    if (!activated) { this.activate(); return requested; }
    reconcile();
    return requested;
  },
  activate() {
    activated = true;
    if (!ctx && requested) {
      try {
        ctx = new AudioContext();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source = ctx.createMediaElementSource(main);
        source.connect(analyser);
        analyser.connect(ctx.destination);
      } catch { analyser = undefined; }
    }
    ctx?.resume().catch(() => {});
    reconcile();
  },
  state() { return { time:current.currentTime, duration:current.duration }; },
  seek(ratio) { if (Number.isFinite(current.duration)) current.currentTime=current.duration*ratio; },
  levels() { return current === main && !main.paused ? analyser : null; },
  bind(video, muted = false) {
    if (muted) { video.muted = true; video.defaultMuted = true; return () => {}; }
    const claim = () => { hold = video; reconcile(); };
    const release = () => { if (hold === video) { hold = null; reconcile(); } };
    video.addEventListener('playing', claim);
    for (const event of ['pause', 'ended', 'error', 'emptied']) video.addEventListener(event, release);
    return () => {
      video.removeEventListener('playing', claim);
      for (const event of ['pause', 'ended', 'error', 'emptied']) video.removeEventListener(event, release);
      video.pause();
      release();
    };
  },
};
