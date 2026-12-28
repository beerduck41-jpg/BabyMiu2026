import { makeTrack } from './review-pages.js?v=20261228-20';
import { warmImages } from './asset-load.js?v=20261228-20';

const urls = './annual/';
const manifest = async (id, signal) => {
  const response = await fetch(urls + id + '/objects.json', {signal});
  if (!response.ok) throw new Error('无法读取 ' + id + ' 画板对象');
  return response.json();
};
const asset = (sheet, key) => sheet.objects[key] && urls + sheet.id + '/' + sheet.objects[key].file;
const draw = (api, sheet, key) => {
  const item = sheet.objects[key];
  if (!item) return null;
  const image = api.picture(api.canvas, asset(sheet, key), item.rect);
  image.dataset.part = key;
  return image;
};
async function reveal(api, sheet, key, duration = 370, dy = 0, clip) {
  const image = draw(api, sheet, key);
  if (!image) return;
  image.style.visibility = 'hidden';
  try {
    await image.decode();
  } catch {
    image.remove();
    return;
  }
  if (api.signal.aborted) return;
  image.style.visibility = '';
  const frames = clip ? [{clipPath:clip},{clipPath:'inset(0)'}] : [{opacity:0,transform:'translateY('+dy+'px)'},{opacity:1,transform:'none'}];
  await api.fx(image, frames, {duration}).finished;
}
async function series(api, sheet, keys, duration) {
  for (const key of keys) {
    if (api.signal.aborted) return;
    await reveal(api, sheet, key, duration);
  }
}

export async function christmasPage(api) {
  const sheet = await manifest('P16A', api.signal);
  if (api.signal.aborted) return;
  const paths = ['base','merry','christmas','japan','info','hero','paragraph1','paragraph2','paragraph3','paragraph4','date','nav'];
  warmImages(paths.map(key => asset(sheet,key)).filter(Boolean), api.signal, 2);
  const runner = async () => {
    if (!sheet.photos.length) return;
    const entries = sheet.photos.map(photo => ({...photo, src:urls+sheet.id+'/'+photo.original, thumbnail:urls+sheet.id+'/'+photo.display}));
    const track = makeTrack(api, {
      name:'christmas-track',viewport:sheet.viewport,entries,axis:'y',
      length:sheet.length,speed:30,wheel:true,locked:true,
      onSelect:(index,done)=>api.gallery(entries,index,done,'日本圣诞照片'),
    });
    // A failed display file may have a temporary network error. Keep the rest of the page usable.
    await Promise.allSettled([...track.node.querySelectorAll('img')].map(image=>image.decode()));
    if (api.signal.aborted) return;
    track.node.hidden=false;
    for (const tile of track.node.querySelectorAll('button')) {
      tile.disabled=false;
      tile.style.opacity='1';
    }
    await api.fx(track.node,[{opacity:0},{opacity:1}],{duration:390}).finished;
    if (!api.signal.aborted) track.start();
  };
  await reveal(api,sheet,'base',280);
  if (api.signal.aborted) return;
  const photos=runner();
  await series(api,sheet,['merry','christmas','japan','info'],370);
  if (api.signal.aborted) return;
  const body=series(api,sheet,['paragraph1','paragraph2','paragraph3','paragraph4'],590);
  await Promise.all([reveal(api,sheet,'hero',550,12),reveal(api,sheet,'date',460),reveal(api,sheet,'nav',450)]);
  if (!api.signal.aborted) api.next(20,sheet.navHit);
  await Promise.all([body,photos]);
}

function showTravelArchive(api, entries, start) {
  const dialog = api.dialog('TOUR ARCHIVE · 12 EVENTS');
  const grid = document.createElement('div');
  grid.className = 'archive-grid travel-archive-grid';
  entries.forEach((event,index)=>{
    const card=api.button('',()=>api.gallery(entries,index,()=>card.focus({preventScroll:true}),'全年活动照片'));
    card.className='archive-card';
    const text=document.createElement('span');
    text.textContent=event.date+' · '+event.city+' · '+event.title;
    const image = new Image();
    image.alt='';image.loading='lazy';image.decoding='async';image.src=event.thumbnail;
    card.append(image,text);grid.append(card);
  });
  dialog.append(grid);
  if (typeof start==='number') grid.children[start]?.scrollIntoView({block:'nearest'});
}

export async function annualTravelPage(api) {
  const sheet=await manifest('P03', api.signal);
  if (api.signal.aborted) return;
  const entries=sheet.events.map(event=>({...event,label:event.date+' · '+event.city+' · '+event.title,
    src:urls+sheet.id+'/'+event.original,thumbnail:urls+sheet.id+'/'+event.display}));
  warmImages(['base','title','reflection','hero','map'].map(key=>asset(sheet,key)).filter(Boolean),api.signal,2);
  await reveal(api,sheet,'base',250);
  await series(api,sheet,['title','reflection','info'],350);
  if (api.signal.aborted) return;
  await Promise.all([reveal(api,sheet,'hero',460),reveal(api,sheet,'map',400)]);
  if (api.signal.aborted) return;
  const photos = entries.map(event => {
    const image = new Image();
    image.src = asset(sheet,'card'+event.id) || event.thumbnail;
    return image.decode().then(() => image, () => null);
  });
  const body=series(api,sheet,['hand','paragraph1','paragraph2','paragraph3','paragraph4'],520);
  const archive = (async()=>{
    await reveal(api,sheet,'archive',430);
    if (!api.signal.aborted) api.hit(api.canvas,'TOUR ARCHIVE',sheet.archiveHit,()=>showTravelArchive(api,entries));
    await reveal(api,sheet,'nav',430);
    if (!api.signal.aborted) api.next(3,sheet.navHit);
  })();
  const addedAnchors = new Set();
  let routePreview;
  for (const [index,event] of entries.entries()) {
    const image = await photos[index];
    if (api.signal.aborted) break;
    routePreview?.remove();
    routePreview = null;
    if (!event.cardHit && image) {
      routePreview = api.bounds(document.createElement('figure'),[832,847,187,151]);
      routePreview.className = 'travel-route-preview';
      image.alt = '';
      const caption = document.createElement('figcaption');
      caption.textContent = event.date+' · '+event.city;
      routePreview.append(image,caption);
      api.canvas.append(routePreview);
    }
    const from = entries[index-1]?.pin || event.pin;
    const dx = event.pin[0]-from[0], dy = event.pin[1]-from[1];
    const clip = Math.abs(dx) >= Math.abs(dy) ? (dx>=0?'inset(0 100% 0 0)':'inset(0 0 0 100%)') : (dy>=0?'inset(0 0 100% 0)':'inset(100% 0 0 0)');
    await Promise.all([
      reveal(api,sheet,'route'+event.id,390,0,clip),
      reveal(api,sheet,'pin'+event.id,390),
      reveal(api,sheet,'card'+event.id,390),
      routePreview && api.fx(routePreview,[{opacity:0},{opacity:1}],{duration:230}).finished,
    ]);
    if (api.signal.aborted) break;
    if (event.pinHit) api.hit(api.canvas,event.label,event.pinHit,()=>showTravelArchive(api,entries,index));
    const anchor = event.pin.join(',');
    if (!addedAnchors.has(anchor)) {
      addedAnchors.add(anchor);
      const [x,y] = event.pin;
      api.hit(api.canvas,event.city+' · 地图坐标',[x-4,y-4,8,8],()=>showTravelArchive(api,entries,index));
    }
    if (event.cardHit) api.hit(api.canvas,event.label+' · 放大',event.cardHit,()=>api.gallery(entries,index,()=>{},'全年活动照片'));
  }
  await Promise.all([archive,body]);
}
