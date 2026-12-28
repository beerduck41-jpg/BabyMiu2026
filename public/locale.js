const load = url => fetch(url).then(response => {
  if (!response.ok) throw new Error('无法加载语言资源 '+url);
  return response.json();
});
const requested = new URLSearchParams(location.search).get('lang');
const [fallback, suggestion, assets] = await Promise.all([
  load('./locales/zh-CN.json?v=20261228-20'),
  requested === 'en-US' ? load('./locales/en-US.json') : null,
  load('./text-assets.json'),
]);
const current = suggestion?.status === 'active' ? suggestion : fallback;
document.documentElement.lang = current.locale;
export const textAssets = assets;
const layout = current.locale !== fallback.locale ? await load('./layout/'+current.locale+'.json') : null;
export const word = id => current.controls[id] ?? fallback.controls[id] ?? id;
export const entry = (page,id) => current.pages[page]?.[id] ?? fallback.pages[page]?.[id] ?? '';

export async function renderCopy(parent, asset, page, only, fitParent = false) {
  const response = await fetch('./art/'+asset+'Text.svg');
  if (!response.ok) throw new Error('无法加载文字图层 '+asset);
  const markup = await response.text();
  if (!parent.isConnected) return;
  const raw = new DOMParser().parseFromString(markup,'image/svg+xml').documentElement;
  const svg = document.importNode(raw,true);
  svg.classList.add('layer','full','type-overlay');
  if(fitParent)svg.classList.add('fit-type');
  svg.setAttribute('aria-hidden','true');
  const readable=document.createElement('div');
  readable.className='sr';
  function isRequested(id) { return !only || only.includes(id); }
  for (const group of [...svg.children]) {
    const id=group.id;
    if(!id)continue;
    if(!isRequested(id)){group.remove();continue;}
    const value=entry(page,id);
    const row=document.createElement('span');row.textContent=value;readable.append(row);
    if(current.locale!==fallback.locale && value!==fallback.pages[page]?.[id]){
      const box=layout.pages?.[page]?.[id];
      if(!box?.frame)continue;
      group.remove();
      const edit=document.createElement('div');
      edit.className='locale-copy';
      edit.dataset.elementId=id;
      edit.style.cssText='position:absolute;pointer-events:none';
      const [x,y,w,h]=box.frame;
      Object.assign(edit.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',
       fontFamily:box.fontFamily,fontSize:box.fontSize+'px',lineHeight:box.lineHeight+'px',
       letterSpacing:(box.letterSpacing ?? ((box.tracking ?? 0) * box.fontSize / 1000))+'px',
       textAlign:box.align,whiteSpace:box.wrap});
      edit.textContent=value;parent.append(edit);
    }
  }
  parent.append(svg,readable);
}
