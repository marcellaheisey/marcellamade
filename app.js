'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,content)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(content!==undefined)node.textContent=content;return node};
let data=window.MARCELLAMADE_DATA,filter=null,seriesFilter="",gallerySort="manual";
const fonts={Georgia:'Georgia, serif','Times New Roman':'"Times New Roman", serif',Palatino:'Palatino, "Palatino Linotype", serif',Garamond:'Garamond, Georgia, serif',Arial:'Arial, sans-serif',Verdana:'Verdana, sans-serif',Trebuchet:'"Trebuchet MS", sans-serif',Courier:'"Courier New", monospace'};
const defaultFilters=[{id:'Painting',label:'Paintings'},{id:'Mixed media',label:'Mixed media'}];
function filtersFor(){return Array.isArray(data.filters)?data.filters:defaultFilters}
function categoriesFor(a){return Array.isArray(a.categories)?a.categories:(a.category?[a.category]:[])}
function categoryText(a){return categoriesFor(a).map(id=>filtersFor().find(f=>f.id===id)?.label).filter(Boolean).join(', ')}
function seriesName(a){return typeof a.series==='string'?a.series.trim():''}
function seriesKey(a){return seriesName(a).toLocaleLowerCase()}
function matColor(a){return /^#[0-9a-f]{6}$/i.test(a.matColor)?a.matColor:({1:'#d9ddd0',2:'#e8d9ce'}[data.artworks.indexOf(a)]||'#e3dfd3')}
const collator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
function renderGalleryControls(){
 const list=new Map();for(const a of data.artworks){const key=seriesKey(a);if(key&&!list.has(key))list.set(key,seriesName(a))}
 if(seriesFilter&&!list.has(seriesFilter))seriesFilter='';
 const select=$('seriesFilter');select.replaceChildren();
 const all=el('option',null,'All series');all.value='';select.append(all);
 for(const [key,name] of [...list].sort((a,b)=>collator.compare(a[1],b[1]))){const o=el('option',null,name);o.value=key;select.append(o)}
 select.value=seriesFilter;$('seriesControl').hidden=!list.size;$('gallerySort').value=gallerySort;
}
function sortArtwork(items){
 const year=a=>{const m=String(a.year||'').match(/\b\d{4}\b/);return m?Number(m[0]):null};
 const title=(a,b)=>collator.compare(a.title,b.title);
 if(gallerySort==='title-asc')return items.sort(title);
 if(gallerySort==='title-desc')return items.sort((a,b)=>title(b,a));
 if(gallerySort==='series')return items.sort((a,b)=>!seriesKey(a)&&!seriesKey(b)?title(a,b):!seriesKey(a)?1:!seriesKey(b)?-1:collator.compare(seriesName(a),seriesName(b))||title(a,b));
 if(gallerySort==='year-desc'||gallerySort==='year-asc')return items.sort((a,b)=>{const x=year(a),y=year(b);return x===null&&y===null?title(a,b):x===null?1:y===null?-1:(gallerySort==='year-desc'?y-x:x-y)||title(a,b)});
 return items;
}
$('seriesFilter').onchange=e=>{seriesFilter=e.target.value;render()};
$('gallerySort').onchange=e=>{gallerySort=e.target.value;render()};
function boldText(node,value){node.replaceChildren();const text=String(value??'');let pos=0;for(const m of text.matchAll(/\*\*([^*]+?)\*\*/g)){node.append(document.createTextNode(text.slice(pos,m.index)),el('strong',null,m[1]));pos=m.index+m[0].length}node.append(document.createTextNode(text.slice(pos)));return node}
function renderFilters(){const bar=document.querySelector('.filters');const categories=filtersFor();if(filter!==null&&!categories.some(f=>f.id===filter))filter=null;bar.replaceChildren();for(const f of [{id:null,label:data.allFilterLabel||'All'},...categories]){const b=el('button','filter'+(f.id===filter?' active':''),f.label);b.type='button';b.setAttribute('aria-pressed',String(f.id===filter));b.onclick=()=>{filter=f.id;renderFilters();render()};bar.append(b)}}
function imageSafe(src){return typeof src==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src)}
function apply(){const theme=data.theme;for(const k of ['paper','ink','green','accent'])if(/^#[0-9a-f]{6}$/i.test(theme[k]))document.documentElement.style.setProperty('--'+k,theme[k]);const sectionColors={headerBg:'header-bg',headerText:'header-text',introBg:'intro-bg',heroText:'hero-text',galleryBg:'gallery-bg',aboutBg:'about-bg',contactBg:'contact-bg',footerBg:'footer-bg',pageBg:'page-bg',wordmarkBase:'wordmark-base',wordmarkAccent:'wordmark-accent'};for(const [k,prop] of Object.entries(sectionColors)){const v=theme[k]===undefined&&k==='aboutBg'?'#e6e8df':theme[k];if(/^#[0-9a-f]{6}$/i.test(v))document.documentElement.style.setProperty('--'+prop,v);else document.documentElement.style.removeProperty('--'+prop)}document.documentElement.style.setProperty('--heading',fonts[theme.heading]||fonts.Georgia);document.documentElement.style.setProperty('--body',fonts[theme.body]||fonts.Arial);const numeric={heroScale:['hero-scale',60,140,100,100],brandScale:['brand-scale',70,150,100,100],galleryScale:['gallery-scale',65,150,100,100],aboutScale:['about-scale',65,150,100,100],contactScale:['contact-scale',65,150,100,100],pageScale:['page-scale',65,150,100,100],bodyScale:['body-scale',75,150,100,100],navScale:['nav-scale',75,150,100,100],filterScale:['filter-scale',75,150,100,100],artScale:['art-scale',75,150,100,100],dividerWidth:['divider-width',0,6,1,1],underlineWidth:['underline-width',0,8,2,1]};for(const [key,[prop,min,max,fallback,div]] of Object.entries(numeric)){const v=Number.isFinite(theme[key])?Math.max(min,Math.min(max,theme[key])):fallback;document.documentElement.style.setProperty('--'+prop,div===100?String(v/100):v+'px')}for(const [key,prop] of [['headingWeight','heading-weight'],['bodyWeight','body-weight'],['wordmarkWeight','wordmark-weight'],['filterWeight','filter-weight']]){const v=theme[key];if(['400','500','600','700','800'].includes(v))document.documentElement.style.setProperty('--'+prop,v);else document.documentElement.style.removeProperty('--'+prop)}document.title=data.brand+' | '+data.name;
const suffix=data.brandAccent||'';const base=data.brand.endsWith(suffix.replace(/\.$/,''))&&suffix?data.brand.slice(0,-suffix.replace(/\.$/,'').length):data.brand;
for(const node of [$('heroTitle'),...document.querySelectorAll('.brand')]){node.replaceChildren(document.createTextNode(base));if(suffix)node.append(el('span',null,suffix))}
$('artistName').textContent=data.name;$('subtitle').textContent=data.subtitle;boldText($('introText'),data.intro);$('galleryTitle').textContent=data.galleryTitle;boldText($('bio'),data.bio);const portrait=$('aboutPortrait'),photo=$('aboutPhoto');if(imageSafe(data.aboutImage)){photo.src=data.aboutImage;photo.alt=data.aboutImageAlt||'Portrait of '+data.name;portrait.hidden=false}else{portrait.hidden=true;photo.removeAttribute('src');photo.alt=''}
const h=$('aboutTitle');const split=data.aboutTitle.match(/^(Hi, I['’]m) (.+)$/i)?.slice(1) || [data.aboutTitle];h.replaceChildren();if(split.length>1){h.append(document.createTextNode(split[0]),el('br'),el('i',null,split.slice(1).join(' ')))}else{h.textContent=data.aboutTitle}
$('contactTitle').textContent=data.contactTitle;boldText($('contactText'),data.contactText);$('copyright').textContent='© '+data.name;
let url='';try{const u=new URL(data.instagram);if(u.protocol==='https:'&&['www.instagram.com','instagram.com'].includes(u.hostname))url=u.href}catch{}
document.querySelectorAll('a[href*="instagram.com"], a[data-social]').forEach(a=>{a.dataset.social='1';a.hidden=!url;if(url)a.href=url});
$('nav').replaceChildren();for(const [label,href] of [['Work','#work'],['About','#about'],...data.pages.map(p=>[p.title,'#page-'+p.id]),['Contact','#contact']]){const a=el('a',null,label);a.href=href;$('nav').append(a)}
renderFilters();renderGalleryControls();render();route()}
function render(){const grid=$('grid');grid.replaceChildren();const visible=sortArtwork(data.artworks.filter(a=>(filter===null||categoriesFor(a).includes(filter))&&(!seriesFilter||seriesKey(a)===seriesFilter)));visible.forEach(a=>{const tile=el('article','tile'),art=el('button','art');art.type='button';art.style.backgroundColor=matColor(a);art.setAttribute('aria-label','View '+a.title);const i=el('img');if(imageSafe(a.image))i.src=a.image;i.alt=a.title;art.append(i);art.addEventListener('click',()=>showDetail(a));tile.append(art);const info=el('div');info.append(el('h3','arttitle',a.title),el('p','artmeta',[categoryText(a),a.year,seriesName(a)].filter(Boolean).join(' · ')));tile.append(info);grid.append(tile)});if(!visible.length){const msg=el('p','empty',data.artworks.length?'No artwork matches these filters.':'New work coming soon.');grid.append(msg)}}
function showDetail(a){const d=$('detailcontent');d.replaceChildren();const i=el('img');if(imageSafe(a.image))i.src=a.image;i.alt=a.title;i.style.backgroundColor=matColor(a);d.append(i,el('h2',null,a.title),el('p','artmeta',[categoryText(a),a.year,seriesName(a),a.medium].filter(Boolean).join(' · ')));if(a.description)d.append(boldText(el('p'),a.description));$('detail').showModal()}
function route(){const hash=location.hash;const page=data.pages.find(p=>hash==='#page-'+p.id);const extra=$('extraPage'),wasPage=!extra.hidden;document.querySelectorAll('main > section:not(#extraPage)').forEach(s=>s.hidden=!!page);extra.hidden=!page;if(page){extra.replaceChildren(el('h2',null,page.title),boldText(el('p'),page.body));if(imageSafe(page.image)){const img=el('img');img.src=page.image;img.alt=page.title;extra.append(img)}window.scrollTo(0,0)}else if(wasPage && hash){requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView())}}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());window.addEventListener('hashchange',route);
const inPreview=new URLSearchParams(location.search).get('preview')==='1'&&window.parent!==window;
const parentOrigin=location.origin==='null'?'*':location.origin;
if(inPreview){window.addEventListener('message',event=>{
 if(event.source!==window.parent||(location.origin!=='null'&&event.origin!==location.origin)||event.data?.type!=='marcellamade-preview')return;
 data=event.data.data;apply();
 if(event.data.section){
  const hash='#'+event.data.section;
  if(location.hash!==hash)location.hash=hash;
  else document.getElementById(event.data.section)?.scrollIntoView({block:'start'});
 }
 window.parent.postMessage({type:'marcellamade-applied',sequence:event.data.sequence},parentOrigin);
});}
apply();
if(inPreview)window.parent.postMessage({type:'marcellamade-ready'},parentOrigin);
