import { parisNextArtwork } from './annual-visuals.js?v=20261228-20';
import { annualTravelPage, christmasPage } from './annual-additions.js?v=20261228-20';
import { displaySource, warmNext } from './asset-load.js?v=20261228-20';
import { brands, birthdayPage, movie, heritage, viral, visual, nativeRect, wheelSpots, tapes, hongKongPage, milestone, fashion, legacyNext } from './review-pages.js?v=20261228-20';
import cfg from './config.js?v=20261228-20';
import { music } from './audio.js';
import { word, entry, renderCopy, textAssets } from './locale.js?v=20261228-20';

const canvas = document.querySelector('#canvas');
const viewport = document.querySelector('#viewport');
const chooser = document.querySelector('#chapter');
const announcement = document.querySelector('#announcement');
document.querySelector('label[for=chapter]').textContent=word('stageLabel');
chooser.setAttribute('aria-label',word('choosePage'));
document.querySelector('#music').textContent=word('music');
const art = name => './art/' + name + '.webp';
const media = name => './media/' + name;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let activePage = 0;
let lifecycle;
let pageCleanup = [];
let frameScale = 1;

const codes = [...Array.from({length:19},(_,i) => 'P' + String(i+1).padStart(2,'0')), 'P16A'];
const pagePositions = new Map(cfg.pageOrder.map((id,index)=>[id,index+1]));
function chapterLabel(id) {
  return codes[id-1] + ' · ' + entry(codes[id-1],'page-title');
}
for (const id of cfg.pageOrder) chooser.add(new Option(chapterLabel(id), String(id)));
chooser.addEventListener('change', () => navigate(Number(chooser.value), true));
document.querySelector('#music').addEventListener('click', event => {
  const on = music.toggle();
  event.currentTarget.setAttribute('aria-pressed', String(on));
  announcement.textContent = on ? word('musicPlaying') : word('musicPaused');
});
function enableMusic(event) {
  if (!event.isTrusted || event.target.closest?.('#music')) return;
  if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
  document.removeEventListener('click',enableMusic,true);
  document.removeEventListener('keydown',enableMusic,true);
  music.activate();
  document.querySelector('#music').setAttribute('aria-pressed','true');
}
document.addEventListener('click',enableMusic,true);
document.addEventListener('keydown',enableMusic,true);
new ResizeObserver(() => {
  frameScale = Math.min(viewport.clientWidth/1080,viewport.clientHeight/1920);
  canvas.style.setProperty('--scale', frameScale);
}).observe(viewport);

function bounds(node,rect) {
  const [x,y,w,h] = rect;
  Object.assign(node.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  return node;
}
function button(text,fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.addEventListener('click', event => { event.stopPropagation(); fn(event); });
  return b;
}
function hit(parent,label,rect,fn) {
  const b = bounds(button('',fn),rect);
  b.className = 'hit';
  b.setAttribute('aria-label',label);
  parent.append(b);
  return b;
}
function picture(parent,path,rect) {
  const img = new Image();
  img.src = displaySource(path);img.alt='';img.decoding='async';
  img.className = 'layer';
  if (rect) bounds(img,rect); else img.classList.add('full');
  parent.append(img);
  return img;
}
function fx(node,frames,options) {
  if (reduced.matches) return {finished:Promise.resolve()};
  const animation=node.animate(frames,{fill:'both',easing:'ease-out',...options});
  const sig=lifecycle?.signal;
  const cancel=()=>animation.cancel();
  sig?.addEventListener('abort',cancel,{once:true});
  animation.finished.then(()=>sig?.removeEventListener('abort',cancel),()=>{});
  return animation;
}
async function reveal(node,delay,duration,y=0) {
  const signal = lifecycle.signal;
  const start = performance.now();
  if (node instanceof HTMLImageElement && (!node.complete || !node.naturalWidth)) {
    const visibility = node.style.visibility;
    node.style.visibility = 'hidden';
    await node.decode().catch(() => {});
    if (signal.aborted || !node.isConnected) return;
    node.style.visibility = visibility;
  }
  return fx(node,[{opacity:0,transform:'translateY('+y+'px)'},{opacity:1,transform:'none'}],
    {delay:Math.max(0,delay-(performance.now()-start)),duration}).finished.catch(()=>{});
}
function later(fn,delay) {
  const sig=lifecycle.signal;
  const t=setTimeout(()=>{if(!sig.aborted)fn();},reduced.matches?0:delay);
  sig.addEventListener('abort',()=>clearTimeout(t),{once:true});
}
function dialog(heading,onClose=()=>{}) {
  const d=document.createElement('dialog');d.className='dialog';
  const bar=document.createElement('div');bar.className='dialog-bar';
  const label=document.createElement('h2');label.textContent=heading;
  const labelId='dialog-'+Math.random().toString(36).slice(2);
  label.id=labelId;d.setAttribute('aria-labelledby',labelId);
  bar.append(label,button(word('close'),()=>d.close()));
  d.append(bar);
  d.addEventListener('close',()=>{onClose();d.remove();},{once:true});
  document.body.append(d);
  d.showModal();return d;
}
function gallery(items,index,onClose,heading=word('photoViewer')) {
  const d=dialog(heading,onClose);
  const img=new Image(), nav=document.createElement('div'), status=document.createElement('span');
  nav.className='gallery-nav';status.setAttribute('aria-live','polite');
  function render() {
    img.src=items[index].src;img.alt=items[index].label||'';
    status.textContent=(index+1)+' / '+items.length;
  }
  function move(dir){index=(index+dir+items.length)%items.length;render();}
  if(items.length>1) {
    nav.append(button(word('previousImage'),()=>move(-1)),status,button(word('nextImage'),()=>move(1)));
    d.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);});
  }
  d.append(img,nav);render();
  return d;
}
function videoDialog(title,src,{muted=false,note=''}={}) {
  let release=()=>{};
  const d=dialog(title,()=>{
    release();
    v.removeAttribute('src');
    v.load();
  });
  const v=document.createElement('video');
  v.preload='none';v.src=src;v.playsInline=true;
  release=music.bind(v,muted);
  if(muted) {
    v.addEventListener('volumechange',()=>{if(!v.muted)v.muted=true;});
    const progress=document.createElement('input');
    progress.type='range';progress.min='0';progress.max='100';progress.value='0';progress.setAttribute('aria-label',word('seek'));
    progress.addEventListener('input',()=>{if(v.duration)v.currentTime=v.duration*Number(progress.value)/100;});
    v.addEventListener('timeupdate',()=>{if(v.duration)progress.value=String(100*v.currentTime/v.duration);});
    const nav=document.createElement('div');nav.className='gallery-nav';
    nav.append(button(word('playPause'),()=>{if(v.paused)v.play().catch(()=>{});else v.pause();}),progress,button(word('fullscreen'),()=>{
      if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();
      else (v.requestFullscreen?.() ?? d.requestFullscreen?.())?.catch(()=>{});
    }));
    d.append(v,nav);
  } else {v.controls=true;d.append(v);}
  if(note){const p=document.createElement('p');p.className='asset-note';p.textContent=note;d.append(p);}
  v.play().catch(()=>{});
}
function parisShow() {
  picture(canvas,art('P06Base'));
  const logo=picture(canvas,art('Logo'));
  const parisContext=stageContext();
  const arrow = picture(canvas,'./annual/P06/arrow.webp',parisNextArtwork);
  const openNext = () => navigate(cfg.pageOrder[pagePositions.get(6)],true);
  const [ax,ay,aw,ah] = parisNextArtwork;
  const arrowTarget = hit(canvas,word('next'),[ax-23,ay-23,aw+46,ah+46],openNext);
  arrowTarget.disabled=true;
  reveal(arrow,180,420).then(()=>{if(!parisContext.signal.aborted)arrowTarget.disabled=false;});
  reveal(logo,0,750).then(()=>{
    if(parisContext.signal.aborted)return;
    nextPage(6);
    canvas.append(arrowTarget);
  });
  fx(logo,[{transform:'translateY(0)'},{transform:'translateY(-6px)'},{transform:'translateY(0)'}],{duration:2500,easing:'ease-in-out',iterations:Infinity});
  const [x,y,w,h]=cfg.spots.P06Logo;
  hit(canvas,word('playParisFilm'),[x,y-8,w,h+10],()=>videoDialog(word('parisFilm'),media('paris.mp4'),{muted:true}));
}
function album() {
  picture(canvas,nativeRect('legacy-nav-07')?'./native/legacy-base-07.webp':art('P07Base'));
  const window=document.createElement('div');window.className='album-window';canvas.append(window);
  const initial=picture(window,'./native/p07-initial-deck.webp',[0,220,1080,1080]);
  initial.style.zIndex='12';
  let center=0,locked=false;
  const items=entry('P07','photo-labels').map((label,i)=>({src:media('paris-full-'+(i+1)+'.jpg'),label}));
  const nodes=items.map((item,i)=>{
    const b=button('',()=>{
      const distance=delta(i);
      if(!distance){gallery(items,i);return;}
      if(locked)return;
      center=i;draw();locked=true;
      if(!initial.hidden){
        fx(initial,[{opacity:1},{opacity:0}],{duration:180}).finished.then(()=>{initial.hidden=true;}).catch(()=>{});
      }
      later(()=>{locked=false;},1100);
    });
    b.className='album-card';b.setAttribute('aria-label',item.label);
    const img=new Image();img.decoding='async';img.alt='';b.append(img);window.append(b);
    return b;
  });
  function delta(i){return ((i-center+items.length*1.5)%items.length)-items.length/2;}
  function draw(){
    nodes.forEach((b,i)=>{
      const o=delta(i),a=Math.abs(o);
      const img=b.firstElementChild;
      if(a<=4&&!img.hasAttribute('src')) {
        img.fetchPriority=a<=2?'auto':'low';
        img.src=media('paris-thumb-'+(i+1)+'.webp');
      }
      const x=Math.sign(o)*(a===1?395:a===2?705:a*395);
      b.style.transform='translateX('+x+'px) scale('+ (a===0?1:a===1?.85:.72)+')';
      b.style.opacity=a>2?'0':'1';
      b.style.zIndex=String(10-a);b.tabIndex=a>2?-1:0;
      b.style.pointerEvents=a>2?'none':'auto';
    });
  }
  draw();
  const albumContext=stageContext();
  const signal=albumContext.signal;
  reveal(picture(canvas,art('poem1')),800,900).then(async ()=>{
    if(signal.aborted)return;
    await reveal(picture(canvas,art('poem2')),0,900);
    await legacyNext(albumContext,7);
  }).catch(()=>{});
  const line=bounds(document.createElement('div'),[213,1474,444,3]);
  line.className='layer music-progress-live';canvas.append(line);
  const time=bounds(document.createElement('div'),[677,1457,65,37]);
  time.className='layer music-time-live';canvas.append(time);
  const seek=bounds(document.createElement('input'),[207,1449,451,46]);
  seek.className='film-seek';seek.type='range';seek.min='0';seek.max='1000';
  seek.setAttribute('aria-label',word('seek'));canvas.append(seek);
  seek.addEventListener('input',()=>music.seek(Number(seek.value)/1000),{signal});
  let raf;
  function sync(){
    const {time:current,duration}=music.state();
    const ratio=Number.isFinite(duration)&&duration>0?current/duration:0;
    line.style.transform='scaleX('+ratio+')';seek.value=String(ratio*1000);
    const seconds=Math.floor(current);
    time.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    raf=requestAnimationFrame(sync);
  }
  raf=requestAnimationFrame(sync);
  pageCleanup.push(()=>cancelAnimationFrame(raf));
  hit(canvas,word('toggleParisAudio'),[759,1374,111,110],()=>{
    const control=document.querySelector('#music');
    const active=music.toggle();control.setAttribute('aria-pressed',String(active));
  });
}
async function reminder() {
  picture(canvas,nativeRect('legacy-nav-09')?'./native/legacy-base-09.webp':art('P09EntranceBase'));
  const context=stageContext();
  for(const name of ['P09Title','P09Main','P09Ads','P09Brand','P09CopyFixed']){
    if(context.signal.aborted)return;
    await reveal(picture(canvas,art(name)),0,370,12);
  }
  if(context.signal.aborted)return;
  const body=document.createElement('div');body.className='layer full';
  canvas.append(body);
  await renderCopy(body,'L09','P09',['text-005','text-006']);
  await reveal(body,0,470);
  if(context.signal.aborted)return;
  hit(canvas,word('purraArchive'),[682,1296,350,126],()=>gallery([1,2].map(i=>({src:media('purra-archive-0'+i+'.jpg'),label:word('purraArchive')+' '+i})),0,undefined,word('purraArchive')));
  hit(canvas,word('playPurra'),[720,475,304,220],()=>videoDialog(word('purraArchive'),media('purra.mp4')));
  const box=document.createElement('div');box.className='layer full';canvas.append(box);
  box.style.pointerEvents='none';box.style.visibility='hidden';
  picture(box,art('ReminderFrameCopySeparated'));
  await renderCopy(box,'L09','P09',['text-003','text-004']);
  const ok=document.createElement('div');ok.className='layer full';box.append(ok);
  picture(ok,art('ReminderOKCopySeparated'));
  await renderCopy(ok,'L09','P09',['text-002']);
  if(context.signal.aborted)return;
  const close=hit(box,word('closeReminder'),[510,1559,66,66],dismiss);
  const confirm=hit(box,word('reminderOk'),[392,1705,167,68],dismiss);
  const controls=[close,confirm];
  for(const b of controls){b.disabled=true;b.style.pointerEvents='auto';}
  box.style.transformOrigin='315px 1675px';box.style.visibility='';
  let pulse;
  try{
    await fx(box,[{opacity:0,transform:'translateY(22px) scale(.95)'},{opacity:1,transform:'none'}],{delay:500,duration:900}).finished;
    if(context.signal.aborted)return;
    for(const b of controls)b.disabled=false;
    ok.style.transformOrigin='475px 1742px';
    pulse=fx(ok,[{transform:'scale(1)'},{transform:'scale(1.035)'},{transform:'scale(1)'}],{duration:2500,iterations:Infinity,easing:'ease-in-out'});
    await legacyNext(context,9);
  }catch(error){if(error.name!=='AbortError')throw error;}
  function dismiss(){
    for(const b of controls)b.disabled=true;
    pulse?.cancel?.();
    fx(box,[{opacity:1,transform:'scale(1)'},{opacity:0,transform:'translateY(10px) scale(.94)'}],{duration:410}).finished.then(()=>box.remove()).catch(()=>{});
  }
}
function stageArchive() {
  picture(canvas,nativeRect('legacy-nav-11')?'./native/legacy-base-11.webp':art('P11EntranceBase'));
  const archiveContext=stageContext();
  for(const [name,delay,duration,y] of [
    ['P11Title',0,750,0],['P11Reflect',120,750,0],['P11Hero',380,850,0],
  ])reveal(picture(canvas,art(name)),delay,duration,y);
  for(const [name,delay,x,y,rotation] of [
    ['P11Ready',650,205,717,-3],['P11Rock',820,871,760,3],['P11Golden',990,210,1082,-3]
  ]){
    const photo=picture(canvas,art(name));
    photo.style.transformOrigin=x+'px '+y+'px';
    fx(photo,[{opacity:0,transform:'translateY(18px) rotate('+rotation+'deg)'},{opacity:1,transform:'none'}],{delay,duration:670});
  }
  for(const [name,delay,duration,y] of [
    ['P11CopyFixed',1300,430,0],['P11BagBack',1710,600,20],['P11BagPhoto',1900,620,30],['P11BagFront',1710,600,20]
  ])reveal(picture(canvas,art(name)),delay,duration,y);
  const stars=picture(canvas,art('P11Stars'));
  reveal(stars,950,700);
  fx(stars,[{opacity:.76},{opacity:1},{opacity:.76}],{delay:1650,duration:4600,iterations:Infinity});
  const cursor=picture(canvas,art('P11Cursor'));
  reveal(cursor,2140,450);
  fx(cursor,[{transform:'translateY(0)'},{transform:'translateY(-7px)'},{transform:'translateY(0)'}],{duration:2600,delay:2590,easing:'ease-in-out',iterations:Infinity});
  const body=document.createElement('div');body.className='layer full';canvas.append(body);
  reveal(body,1350,470);
  renderCopy(body,'L11','P11',['text-002','text-003','text-004','text-005','text-006']);
  later(()=>legacyNext(archiveContext,11),2650);
  const opening=cfg.spots.P11Folder;
  hit(canvas,word('archiveTitle'), [opening[0]-5,opening[1]-95,opening[2]+19,opening[3]+108],()=>{
    const d=dialog(word('archiveTitle'));
    const labels=entry('P11','archive-labels');
    const files=labels.map((label,i)=>{
      const number=String(i+1).padStart(2,'0');
      const src=media(i===1?'archive-02-original.jpg':'showtime/'+number+'.jpg');
      return {src,thumbnail:i===1?src:art('archive-'+(i+1)),label:number+' — '+label};
    });
    for(let i=0;i<files.length;i++){
      const item=files[i];
      const b=button('',()=>gallery(files,i,undefined,word('archiveTitle')));
      b.className='archive-card';b.setAttribute('aria-label',item.label);
      const img=new Image();img.src=item.thumbnail;img.alt=i===1?item.label:'';img.loading='lazy';
      b.append(img);
      if(i===1){const p=document.createElement('p');p.textContent=item.label;b.append(p);}
      d.append(b);
    }
  });
}
function tiktokPlayer() {
  const video=bounds(document.createElement('video'),[70,585,432,576]);
  video.className='inline-video';video.playsInline=true;video.preload='none';video.hidden=true;
  video.setAttribute('aria-label',word('tiktokProofTitle'));
  canvas.append(video);
  const release=music.bind(video);
  const options={signal:lifecycle.signal};
  pageCleanup.push(release);
  function toggle() {
    if(!video.src)video.src=media('tiktok-candidate.mp4');
    if(video.paused){
      video.hidden=false;
      video.play().catch(()=>{
        if(options.signal.aborted)return;
        video.hidden=true;
        announcement.textContent=word('tiktokProofNote');
      });
    }else video.pause();
  }
  const play=hit(canvas,word('playTikTokProof'),[69,1206,76,66],toggle);
  const poster=hit(canvas,word('playTikTokProof'),[70,585,432,576],toggle);
  poster.tabIndex=-1;
  for(const control of [play,poster])control.classList.add('tiktok-control');
  const progress=bounds(document.createElement('input'),[147,1212,280,53]);
  progress.type='range';progress.min='0';progress.max='100';progress.value='0';progress.disabled=true;
  progress.className='film-seek';
  progress.setAttribute('aria-label',word('seek'));canvas.append(progress);
  const line=bounds(document.createElement('div'),[150,1237,265,3]);
  line.className='film-progress';canvas.append(line);
  const fullscreen=hit(canvas,word('fullscreen'),[439,1206,65,66],()=>{
    if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});
    else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen();
    else video.requestFullscreen?.().catch(()=>{});
  });
  fullscreen.disabled=true;fullscreen.classList.add('tiktok-control');
  progress.addEventListener('input',()=>{
    if(video.duration)video.currentTime=video.duration*Number(progress.value)/100;
  },options);
  video.addEventListener('loadedmetadata',()=>{progress.disabled=false;fullscreen.disabled=false;},options);
  video.addEventListener('timeupdate',()=>{
    if(!video.duration)return;
    const percent=100*video.currentTime/video.duration;
    progress.value=String(percent);line.style.transform='scaleX('+percent/100+')';
  },options);
  video.addEventListener('play',()=>{
    play.setAttribute('aria-label',word('playPause'));
    play.classList.add('film-playing');
    poster.setAttribute('aria-label',word('playPause'));
  },options);
  video.addEventListener('pause',()=>{
    play.classList.remove('film-playing');
    play.setAttribute('aria-label',word('playTikTokProof'));
    poster.setAttribute('aria-label',word('playTikTokProof'));
  },options);
  video.addEventListener('ended',()=>{
    video.hidden=true;video.currentTime=0;
    play.setAttribute('aria-label',word('playTikTokProof'));
    poster.setAttribute('aria-label',word('playTikTokProof'));
  },options);
  return video;
}
function ending() {
  const review=stageContext();
  if(!visual(review,'R19-base'))picture(canvas,art('P19Base'));
  const mask=document.createElement('div');mask.className='wheel-mask';canvas.append(mask);
  const image=picture(mask,nativeRect('wheel-latest')?'./native/wheel-latest.webp':art('WheelTurn'));image.className='layer wheel-image';
  const hits=document.createElement('div');hits.className='wheel-hotspots';mask.append(hits);
  const memory=Array.from({length:16},(_,i)=>({src:media('memory-'+(i+1)+'.jpg'),label:word('memoryLabel')+' '+String(i+1).padStart(2,'0')}));
  let pauseCount=0,start=performance.now(),last=start,angle=0,raf;
  let endShown=false;
  const targets=memory.map((item,i)=>{
    const b=button('',()=>{
      pauseCount++;
      gallery(memory,i,()=>{pauseCount--;},word('wheelTitle'));
    });
    b.className='wheel-hit';b.setAttribute('aria-label',item.label);hits.append(b);return b;
  });
  function rotate(t){
    if(!pauseCount&&!reduced.matches)angle=(angle+Math.min(t-last,65)*360/50000)%360;
    last=t;
    image.style.transform='rotate('+angle+'deg)';
    targets.forEach((b,i)=>{
      const native=wheelSpots[i];
      const rest=i*22.5*Math.PI/180;
      const [left,top,w,h]=native??[881-744*Math.cos(rest)-93,881-744*Math.sin(rest)-130.5,186,261];
      const centerX=left+w/2-881,centerY=top+h/2-881;
      const a=angle*Math.PI/180;
      const x=916+centerX*Math.cos(a)-centerY*Math.sin(a);
      const y=771+centerX*Math.sin(a)+centerY*Math.cos(a);
      b.style.width=w+'px';b.style.height=h+'px';
      b.style.transform='translate('+(x-w/2)+'px,'+(y-h/2)+'px) rotate('+angle+'deg)';
      const shown=x-w/2<480&&x+w/2>0&&y+h/2>0&&y-h/2<1532;
      b.tabIndex=shown?0:-1;
    });
    raf=requestAnimationFrame(rotate);
  }
  raf=requestAnimationFrame(rotate);pageCleanup.push(()=>cancelAnimationFrame(raf));
  const year26=picture(canvas,art('Year26'));fx(year26,[{opacity:1},{opacity:0}],{delay:2000,duration:900});
  reveal(picture(canvas,art('Year27')),2130,960);
  reveal(picture(canvas,art('YearNotes')),3080,450);
  const env=picture(canvas,art('Envelope'));reveal(env,3510,750,40);
  const open=hit(canvas,word('openEnvelope'),[69,1074,469,390],read);
  open.disabled=true;later(()=>{open.disabled=false;if(reduced.matches)year26.hidden=true;},4290);
  function read(){
    pauseCount++;open.disabled=true;chooser.disabled=true;
    const overlay=document.createElement('div');overlay.className='letter-overlay';canvas.append(overlay);
    overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',word('letterTitle'));
    reveal(overlay,0,220);
    const emerg=picture(overlay,art('opening'),[190,640,710,785]);
    const entrance=fx(emerg,[{opacity:0,transform:'translate(-310px,350px) scale(.64)'},{opacity:1,transform:'none',offset:.62},{opacity:0,transform:'translateY(-130px)'}],{duration:1210});
    const paper=document.createElement('div');paper.className='letter-paper';overlay.append(paper);
    let side=1,busy=false,closed=false,readSecond=false;
    const readable=document.createElement('article');readable.className='sr';paper.append(readable);
    let sheet;
    const close=hit(paper,word('closeLetter'),[774,29,76,76],end);
    close.classList.add('close-letter');
    const next=hit(paper,word('letterNext'),[604,1120,245,105],()=>turn(2));
    const previous=hit(paper,word('letterPrevious'),[47,1120,246,105],()=>turn(1));
    function setControls(){
      next.hidden=side!==1;previous.hidden=side!==2;
      const t=entry('P19','letter-page-0'+side).split('\n');
      if(side===1)t.unshift(entry('P19','letter-greeting'));
      readable.replaceChildren(...t.map(line=>{const p=document.createElement('p');p.textContent=line;return p;}));
    }
    function makeSheet(i){
      const d=document.createElement('div');d.className='sheet';paper.append(d);
      picture(d,art('Letter'+i+'Base'));
      renderCopy(d,'Letter'+i,'P19',['letter-page-0'+i],true);
      return d;
    }
    setControls();paper.hidden=true;
    entrance.finished.then(()=>{
      if(closed)return;
      emerg.remove();paper.hidden=false;
      sheet=makeSheet(1);
      fx(sheet,[{opacity:0,transform:'scaleY(.52) translateY(95px)'},{opacity:1,transform:'none'}],{duration:580});
      close.focus({preventScroll:true});
    }).catch(()=>{});
    function turn(to){
      if(busy||to===side||!sheet)return;
      busy=true;paper.setAttribute('aria-busy','true');
      const incoming=makeSheet(to);paper.insertBefore(incoming,sheet);
      const sign=to===2?-1:1;
      const motion=fx(sheet,[{transform:'rotateY(0deg)',filter:'brightness(1)'},{transform:'rotateY('+sign*60+'deg) skewY('+sign*3+'deg) scaleX(.98)',filter:'brightness(.68)',offset:.57},{transform:'rotateY('+sign*104+'deg)',filter:'brightness(.59)',opacity:.1}],{duration:900,easing:'cubic-bezier(.33,.18,.37,1)'});
      motion.finished.then(()=>{
        if(closed)return;sheet.remove();sheet=incoming;side=to;if(side===2)readSecond=true;busy=false;paper.setAttribute('aria-busy','false');setControls();
        (side===1?next:previous).focus({preventScroll:true});
      }).catch(()=>{});
    }
    function end(){
      if(closed)return;closed=true;overlay.removeEventListener('keydown',keys);
      fx(overlay,[{opacity:1},{opacity:0}],{duration:330}).finished.then(()=>{overlay.remove();pauseCount--;open.disabled=false;chooser.disabled=false;open.focus({preventScroll:true});
        if(readSecond&&!endShown){endShown=true;const mark=visual(review,'end-mark');if(mark)reveal(mark,0,900).catch(()=>{});}}).catch(()=>{});
    }
    function keys(e){
      if(e.key==='Escape'){e.stopPropagation();end();return;}
      if(e.key==='Tab'){
        const list=(paper.hidden?[]:[close,side===1?next:previous]);
        if(!list.length){e.preventDefault();return;}
        const focused=list.indexOf(document.activeElement);
        if(focused<0||e.shiftKey&&focused===0||!e.shiftKey&&focused===list.length-1){
          e.preventDefault();list[e.shiftKey?list.length-1:0].focus();
        }
      }
    }
    overlay.addEventListener('keydown',keys);overlay.tabIndex=-1;overlay.focus({preventScroll:true});
  }
}
async function firstFive(api,number) {
  const {repairedCover,repairedEditorial}=await import('./first-five.js');
  if(api.signal.aborted)return;
  if(number===1)return repairedCover(api);
  return repairedEditorial(api,number);
}
const staged={1:api=>firstFive(api,1),2:api=>firstFive(api,2),3:annualTravelPage,4:api=>firstFive(api,4),5:api=>firstFive(api,5),8:fashion,10:brands,12:tapes,13:birthdayPage,14:movie,15:heritage,16:hongKongPage,17:viral,18:milestone,20:christmasPage};
const special={6:parisShow,7:album,9:reminder,11:stageArchive,19:ending};
function nextPage(number, exactRect) {
  const rect=exactRect??cfg.nav[number]??(number===6?[695,1795,340,95]:null);
  const next = cfg.pageOrder[pagePositions.get(number)];
  if(rect&&next)hit(canvas,number===1?word('start'):word('next'),rect,()=>navigate(next,true));
  canvas.dataset.ready='true';
  warmNext(next,cfg.pageOrder[pagePositions.get(number)+1],lifecycle.signal);
}
function stageContext(){
  return {canvas, picture, fx, button, bounds, hit, gallery, dialog, music, videoDialog, word, entry, renderCopy,
    screens:cfg.screens, signal:lifecycle.signal, reduced, scale:()=>frameScale, later,
    cleanup:fn=>pageCleanup.push(fn), bindVideo:video=>pageCleanup.push(music.bind(video)),
    tiktokPlayer, next:nextPage, dialog,
    announce:value=>{announcement.textContent=value;}};
}
function navigate(n, addHistory=false){
  if(!pagePositions.has(n)||n===activePage)return;
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
  lifecycle?.abort();pageCleanup.forEach(fn=>fn());pageCleanup=[];
  lifecycle=new AbortController();
  canvas.replaceChildren();activePage=n;
  chooser.disabled=false;
  chooser.value=String(n);
  canvas.dataset.page=codes[n-1];
  canvas.dataset.pagePosition=String(pagePositions.get(n));
  canvas.dataset.ready='false';
  canvas.setAttribute('aria-label',chapterLabel(n));
  if(staged[n])staged[n](stageContext()).catch(error=>{if(error.name!=='AbortError')console.error(codes[n-1],error);});
  else if(special[n])Promise.resolve(special[n]()).catch(error=>{if(error.name!=='AbortError')console.error(codes[n-1],error);});
  else {
    const id=codes[n-1], copy='L'+id.slice(1);
    if(textAssets[copy]){
      picture(canvas,art(copy+'Base'));
      renderCopy(canvas,copy,id);
    } else picture(canvas,art(id));
    if(n===4)hit(canvas,word('necklace'),cfg.spots.P04Video,()=>videoDialog(word('necklaceTitle'),media('necklace.mp4')));
  }
  if(!staged[n]&&![1,6,7,9,11].includes(n))nextPage(n);
  music.enter(n,n===1);
  announcement.textContent=chapterLabel(n);
  const hash = '#'+codes[n-1];
  if(location.hash!==hash){
    if(addHistory)history.pushState({},'',hash);
    else history.replaceState({},'',hash);
  }
}
window.addEventListener('hashchange',()=>{
  const n=codes.indexOf(location.hash.slice(1).toUpperCase())+1;
  if(canvas.querySelector('.letter-overlay')) {
    if(location.hash!=='#P19')history.pushState({},'', '#P19');
    return;
  }
  if(n&&n!==activePage)navigate(n);
});
navigate(Math.max(1,codes.indexOf(location.hash.slice(1).toUpperCase())+1));
