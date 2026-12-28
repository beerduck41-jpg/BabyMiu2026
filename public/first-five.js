import { warmImages } from './asset-load.js?v=20261228-20';
const root='./fix521/';
const data=await fetch(root+'objects.json').then(response=>{
  if(!response.ok)throw new Error('前五页图层坐标无法读取');
  return response.json();
});
const coverEntries=[
  ['photo-01.jpg','封面照片 1',600,600],
  ['photo-02.jpg','封面照片 2',794,1080],
  ['photo-03.jpg','封面照片 3',1080,1908],
  ['photo-04.jpg','封面照片 4',1138,1536],
];
const pages={
  2: {
    heading:'PARIS ARCHIVE',
    sequence:['head','title','reflect','hero','date','paris','close','tweed','archive','decor','hand'],
    photos:[
      ['paris-hero','巴黎主体肖像',[427,318,486,1170]],['paris-card','巴黎活动照片',[792,816,245,316]],
      ['paris-close','巴黎近景照片',[54,954,306,403]],['paris-tweed','斜纹软呢照片',[813,1110,222,231]],
      ['paris-back','巴黎幕后照片',[96,1248,212,140]],['paris-venue','巴黎会场照片',[258,1256,219,137]],
    ],
    archive:[69,1386,455,122],aim:[459,1442],
    copy:['text-002','text-003','text-004'],
  },
  3: {
    heading:'TOUR ARCHIVE',
    sequence:['head','title','reflect','hero','map','city1','route1','city2','route2','city3','route3','city4','archive','decor','hand'],
    photos:[
      ['world-taipei','01 台北',[737,691,293,356]],['world-macau','02 澳门',[481,891,266,275]],
      ['world-chongqing','03 重庆',[767,1001,293,320]],['world-manila','04 马尼拉',[489,1141,292,360]],
      ['world-hero','海外见面会主体肖像',[0,389,500,794]],
      ['world-left','旅行档案左侧照片',[101,1218,201,132]],['world-right','旅行档案右侧照片',[272,1245,208,102]],
    ],
    archive:[58,1340,460,121],aim:[455,1396],
    copy:['text-001','text-002','text-003','text-004'],
  },
  4: {
    heading:'BEHIND THE SCENES',
    sequence:['title','reflect','hero','head','date','detail-label','detail','right1','film','right2','right3','detail2','decor','hand'],
    photos:[
      ['drama-detail','01 / SCENE DETAIL',[52,899,278,205]],['drama-ceremony','03 / BLESSING CEREMONY',[806,896,218,302]],
      ['drama-necklace','02 / 项链剧照',null],
      ['drama-behind-left','幕后左侧剧照',[621,1217,179,153]],['drama-behind-right','幕后右侧剧照',[763,1219,265,178]],
      ['drama-hero','Parn 主体剧照',[254,374,813,698]],
    ],
    archive:[524,1368,482,155],aim:[940,1446],
    copy:['text-003','text-004','text-005'],
  },
  5: {
    heading:'SPORTS ARCHIVE',
    sequence:['head','title','reflect','hero','date','tv','poster','left','right','cute','archive','decor','hand'],
    photos:[
      ['sports-hero','运动会主体照片',[0,369,607,837]],['sports-left','02 / GAME TIME',[44,1006,326,287]],
      ['sports-cute','03 / LITTLE MOMENTS',[519,1220,269,227]],['sports-right','04 / GAME DAY LOOK',[791,1217,252,303]],
      ['sports-archive-left','运动会档案左侧照片',[91,1276,229,125]],['sports-archive-right','运动会档案右侧照片',[263,1250,193,145]],
      ['sports-tv-original','原电视照片',null],
    ],
    archive:[70,1388,408,155],aim:[421,1454],
    copy:['text-002','text-003','text-004'],
  },
};

function readImage(src) {
  const image=new Image();
  image.decoding='async';
  image.src=src;
  return {image,ready:image.decode()};
}
const thumb=key=>root+'thumb-'+key+'.webp';
const full=key=>root+'photo-'+key+'.webp';

function openPhotos(api,items,heading,index=0,{cover=false}={}) {
  const d=api.dialog(heading);
  const frame=document.createElement('div');
  frame.className='restore-preview';
  const image=new Image();
  const mat=cover?document.createElement('div'):frame;
  let loadError;
  if(cover) {
    frame.classList.add('cover-preview');
    mat.className='cover-photo-mat';
    loadError=document.createElement('span');
    loadError.className='cover-photo-error';
    loadError.setAttribute('role','status');
    loadError.textContent='原图加载失败';
    loadError.hidden=true;
    mat.append(loadError);
    frame.append(mat);
  }
  const nav=document.createElement('div');
  nav.className='gallery-nav';
  const count=document.createElement('span');
  count.setAttribute('aria-live','polite');
  let generation=0;
  function render() {
    const [key,label,width,height]=items[index];
    const request=++generation;
    image.alt=label;
    count.textContent=(index+1)+' / '+items.length;
    if(cover) {
      mat.style.setProperty('--photo-aspect',width/height);
      mat.setAttribute('aria-busy','true');
      loadError.hidden=true;
      image.src=root+'cover-originals/'+key;
      image.decode().then(()=>{
        if(generation===request)mat.removeAttribute('aria-busy');
      }).catch(()=>{
        if(generation===request) {
          mat.removeAttribute('aria-busy');
          loadError.hidden=false;
        }
      });
      return;
    }
    const hi=readImage(full(key));
    const lo=readImage(thumb(key));
    image.src=hi.image.complete&&hi.image.naturalWidth?hi.image.src:lo.image.src;
    lo.ready.catch(()=>{});
    hi.ready.then(()=>{
      if(d.open&&generation===request)image.src=hi.image.src;
    }).catch(()=>{});
  }
  function move(amount){index=(index+amount+items.length)%items.length;render();}
  nav.append(api.button(api.word('previousImage'),()=>move(-1)),count,api.button(api.word('nextImage'),()=>move(1)));
  d.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
  });
  mat.prepend(image);
  d.append(frame,nav);
  render();
  return d;
}

async function show(api,key,duration=380,frames) {
  const rect=data.layers[key];
  if(!rect)throw new Error('缺少原生图层：'+key);
  const node=api.picture(api.canvas,root+key+'.webp',rect);
  node.style.visibility='hidden';
  node.dataset.part=key;
  await node.decode();
  if(api.signal.aborted)return node;
  node.style.visibility='';
  await api.fx(node,frames??[{opacity:0},{opacity:1}],{duration}).finished;
  return node;
}
function guide(api,page,aim) {
  const name='cursor-'+page,box=data.layers[name];
  if(!box||api.signal.aborted)return;
  const arrow=api.picture(api.canvas,root+name+'.webp',box);
  arrow.classList.add('restore-guide');
  arrow.dataset.guide=String(page);
  const dx=aim[0]-box[0]-4,dy=aim[1]-box[1]-4;
  if(api.reduced.matches)return;
  api.fx(arrow,[
    {opacity:0,transform:'translate(10px,9px)'},
    {opacity:1,transform:'translate(0,0)',offset:.16},
    {transform:'translate('+dx+'px,'+dy+'px)',offset:.44},
    {transform:'translate('+dx+'px,'+dy+'px)',offset:.55},
    {transform:'translate('+dx+'px,'+dy+'px) scale(.86)',offset:.61},
    {transform:'translate('+dx+'px,'+dy+'px)',offset:.67},
    {transform:'translate(0,0)',offset:.90},
    {opacity:1,transform:'translate(0,0)'},
  ],{duration:2970,iterations:Infinity,easing:'ease-in-out'});
}
function waveform(api) {
  const canvas=api.bounds(document.createElement('canvas'),[-12,670,1124,243]);
  canvas.className='layer';
  canvas.width=1124;
  canvas.height=243;
  api.canvas.append(canvas);
  const context=canvas.getContext('2d'), values=new Uint8Array(128);
  let raf;
  function draw() {
    context.clearRect(0,0,1124,243);
    const source=api.music.levels();
    if(source) {
      source.getByteFrequencyData(values);
      context.fillStyle='#f8e1d0bd';
      for(let i=0;i<118;i++){
        const h=values[i%values.length]*.42;
        if(h>1)context.fillRect(i*9.52,121.5-h/2,3,h);
      }
    }
    raf=requestAnimationFrame(draw);
  }
  draw();
  api.cleanup(()=>cancelAnimationFrame(raf));
}
export async function repairedCover(api) {
  const base=show(api,'S01-base',200);
  warmImages(['title','hero','date1','date2','folder','photo1','photo2','photo3','photo4','flower','hand','year','next']
    .map(part=>root+'S01-'+part+'.webp'),api.signal);
  await base;
  if(api.signal.aborted)return;
  await show(api,'S01-title',760);
  if(api.signal.aborted)return;
  waveform(api);
  for(const part of ['hero','date1','date2','folder','photo1','photo2','photo3','photo4','flower','hand','year']){
    if(api.signal.aborted)return;
    const layer=await show(api,'S01-'+part,part==='hero'?720:part==='year'?650:400);
    if(part==='flower'&&!api.signal.aborted)api.fx(layer,[{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
      {duration:17000,iterations:Infinity,easing:'linear'});
  }
  if(api.signal.aborted)return;
  const archive=api.hit(api.canvas,api.word('openCoverArchive'),[46,1361,492,187],()=>openPhotos(api,coverEntries,api.word('photoArchive'),0,{cover:true}));
  archive.dataset.hotspot='cover-archive';
  guide(api,1,[464,1460]);
  api.canvas.addEventListener('click',event=>{
    if(event.target.closest('button'))return;
    const r=api.canvas.getBoundingClientRect();
    const spark=document.createElement('span');spark.className='spark';spark.textContent='✧';
    api.bounds(spark,[(event.clientX-r.left)/api.scale()-20,(event.clientY-r.top)/api.scale()-28,45,45]);
    api.canvas.append(spark);
    api.fx(spark,[{opacity:0},{opacity:1},{opacity:0}],{duration:490}).finished.then(()=>spark.remove()).catch(()=>{});
  },{signal:api.signal});
  await show(api,'S01-next',870);
  if(!api.signal.aborted)api.next(1,data.layers['S01-next']);
}

function tvStill(api) {
  const border=data.tv.rect;
  const base=api.bounds(document.createElement('div'),border);
  base.className='restore-tv layer';
  if(data.tv.path)base.style.clipPath='path("'+data.tv.path+'")';
  const image=new Image();
  image.src=root+'sports-poster.jpg';
  image.alt='';
  base.append(image);
  api.canvas.append(base);
  return {base,image};
}
async function pageCopy(api,code,ids) {
  const layer=document.createElement('div');layer.className='layer full';layer.style.visibility='hidden';
  api.canvas.append(layer);
  await api.renderCopy(layer,'L'+code.slice(1),code,ids);
  if(api.signal.aborted)return;
  layer.style.visibility='';
  await api.fx(layer,[{opacity:0},{opacity:1}],{duration:640}).finished;
}
export async function repairedEditorial(api,page) {
  const spec=pages[page];
  const code='S0'+page;
  const base=show(api,code+'-base',220);
  warmImages(spec.sequence.map(part=>part==='poster'?root+'sports-poster.jpg':root+code+'-'+part+'.webp'),api.signal);
  await base;
  for(const part of spec.sequence) {
    if(api.signal.aborted)return;
    if(part==='poster') {
      const {base,image}=tvStill(api);
      base.style.visibility='hidden';
      await image.decode();
      base.style.visibility='';
      await api.fx(base,[{opacity:0,filter:'brightness(1.5)'},{opacity:1,filter:'none'}],{duration:510}).finished;
    } else if(part.startsWith('route')) {
      const left=part==='route3';
      await show(api,code+'-'+part,560,[{clipPath:left?'inset(0 100% 0 0)':'inset(0 0 0 100%)'},{clipPath:'inset(0)'}]);
    } else await show(api,code+'-'+part,part==='hero'?660:360);
  }
  if(api.signal.aborted)return;
  await pageCopy(api,'P0'+page,spec.copy);
  if(api.signal.aborted)return;
  if(page===4)await show(api,'S04-entrance',520);
  if(api.signal.aborted)return;
  // Place the dominant portrait first. Archive and video controls sit ahead of overlapping photo regions.
  const ordered=spec.photos.map((item,index)=>({item,index})).sort((a,b)=>Number(b.item[0].endsWith('hero'))-Number(a.item[0].endsWith('hero')));
  for(const {item,index} of ordered) {
    const [key,label,rect]=item;
    if(!rect)continue;
    const control=api.hit(api.canvas,label,rect,()=>openPhotos(api,spec.photos,spec.heading,index));
    control.dataset.hotspot=key;
  }
  if(page===4)api.hit(api.canvas,api.word('necklace'),[94,1115,590,365],()=>api.videoDialog(api.word('necklaceTitle'),'./media/necklace.mp4')).dataset.hotspot='necklace';
  if(page===5) {
    api.hit(api.canvas,'播放运动会 4×100 原声视频',data.tv.rect,
      ()=>api.videoDialog('4×100｜运动会现场','./media/sports-4x100-original.mp4')).dataset.hotspot='sports-video';
  }
  const archive=api.hit(api.canvas,spec.heading,spec.archive,()=>openPhotos(api,spec.photos,spec.heading));
  archive.dataset.hotspot='archive-'+page;
  guide(api,page,spec.aim);
  await show(api,code+'-next',700);
  if(!api.signal.aborted)api.next(page,data.layers[code+'-next']);
}
