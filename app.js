'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,content)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(content!==undefined)node.textContent=content;return node};
let data=window.MARCELLAMADE_DATA,filter=null,seriesFilter="",gallerySort="manual",archivePage=1,collectionKey=null,lastRoute="",studioArtworkOrder=false,pendingArtworkFocus="";
const fonts={Georgia:'Georgia, serif','Times New Roman':'"Times New Roman", serif',Palatino:'Palatino, "Palatino Linotype", serif',Garamond:'Garamond, Georgia, serif',Arial:'Arial, sans-serif',Verdana:'Verdana, sans-serif',Trebuchet:'"Trebuchet MS", sans-serif',Courier:'"Courier New", monospace'};
const defaultFilters=[{id:'Painting',label:'Paintings'},{id:'Mixed media',label:'Mixed media'}];
function filtersFor(){return Array.isArray(data.filters)?data.filters:defaultFilters}
function categoriesFor(a){return Array.isArray(a.categories)?a.categories:(a.category?[a.category]:[])}
function categoryText(a){return categoriesFor(a).map(id=>filtersFor().find(f=>f.id===id)?.label).filter(Boolean).join(', ')}
function seriesName(a){return typeof a.series==='string'?a.series.trim():''}
function seriesKey(a){return seriesName(a).toLocaleLowerCase()}
function collectionGroups(){
 const groups=new Map();
 for(const a of data.artworks){const key=seriesKey(a);if(!groups.has(key))groups.set(key,{key,name:seriesName(a)||'Other works',artworks:[]});groups.get(key).artworks.push(a)}
 const saved=Array.isArray(data.collectionSettings)?data.collectionSettings:[];
 const ordered=[];for(const c of saved){if(groups.has(c.key)){const group=groups.get(c.key);ordered.push({...group,description:typeof c.description==='string'?c.description:'',coverId:c.coverId,background:c.background,textColor:c.textColor});groups.delete(c.key)}}
 return [...ordered,...groups.values()];
}
function collectionHash(key){return '#collection='+encodeURIComponent(key)}
function currentCollection(){return collectionKey===null?null:collectionGroups().find(c=>c.key===collectionKey)||null}
function validColor(v){return /^#[0-9a-f]{6}$/i.test(v)}
function framed(a,view='listing'){if(view==='gallery')return data.theme.galleryDisplay==='framed';return a.displayMode==='framed'||(a.displayMode!=='natural'&&data.theme.listingDisplay!=='natural')}
function applyPalette(node,background,textColor){
 if(validColor(background))node.style.setProperty('--local-bg',background);else node.style.removeProperty('--local-bg');
 if(validColor(textColor))node.style.setProperty('--local-text',textColor);else node.style.removeProperty('--local-text');
}
function matColor(a){return /^#[0-9a-f]{6}$/i.test(a.matColor)?a.matColor:({1:'#d9ddd0',2:'#e8d9ce'}[data.artworks.indexOf(a)]||'#e3dfd3')}
const collator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
function renderGalleryControls(){
 const list=new Map();for(const a of data.artworks){const key=seriesKey(a);if(key&&!list.has(key))list.set(key,seriesName(a))}
 if(seriesFilter&&!list.has(seriesFilter))seriesFilter='';
 const select=$('seriesFilter');select.replaceChildren();
 const all=el('option',null,'All series');all.value='';select.append(all);
 for(const [key,name] of [...list].sort((a,b)=>collator.compare(a[1],b[1]))){const o=el('option',null,name);o.value=key;select.append(o)}
 select.value=seriesFilter;$('seriesControl').hidden=!list.size||collectionKey!==null;$('gallerySort').value=gallerySort;
}
function sortArtwork(items){
 const year=a=>{const m=String(a.year||'').match(/\b\d{4}\b/);return m?Number(m[0]):null};
 const title=(a,b)=>collator.compare(a.title,b.title);
 if(gallerySort==='title-asc')return items.sort(title);
 if(gallerySort==='title-desc')return items.sort((a,b)=>title(b,a));
 if(gallerySort==='series')return items.sort((a,b)=>!seriesKey(a)&&!seriesKey(b)?title(a,b):!seriesKey(a)?1:!seriesKey(b)?-1:collator.compare(seriesName(a),seriesName(b))||title(a,b));
 if(gallerySort==='year-desc'||gallerySort==='year-asc')return items.sort((a,b)=>{const x=year(a),y=year(b);return x===null&&y===null?0:x===null?1:y===null?-1:(gallerySort==='year-desc'?y-x:x-y)});
 return items;
}
$('seriesFilter').onchange=e=>{seriesFilter=e.target.value;archivePage=1;render()};
$('gallerySort').onchange=e=>{gallerySort=e.target.value;archivePage=1;render()};
function boldText(node,value){node.replaceChildren();const text=String(value??'');let pos=0;for(const m of text.matchAll(/\*\*([^*]+?)\*\*/g)){node.append(document.createTextNode(text.slice(pos,m.index)),el('strong',null,m[1]));pos=m.index+m[0].length}node.append(document.createTextNode(text.slice(pos)));return node}
function renderFilters(){const bar=document.querySelector('.filters');bar.hidden=collectionKey!==null;if(bar.hidden){filter=null;bar.replaceChildren();return}const categories=filtersFor();if(filter!==null&&!categories.some(f=>f.id===filter))filter=null;bar.replaceChildren();for(const f of [{id:null,label:data.allFilterLabel||'All'},...categories]){const b=el('button','filter'+(f.id===filter?' active':''),f.label);b.type='button';b.setAttribute('aria-pressed',String(f.id===filter));b.onclick=()=>{filter=f.id;archivePage=1;for(const button of bar.children){const selected=button===b;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected))}render()};bar.append(b)}}
function imageSafe(src){return typeof src==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src)}
function apply(){const theme=data.theme;for(const k of ['paper','ink','green','accent'])if(/^#[0-9a-f]{6}$/i.test(theme[k]))document.documentElement.style.setProperty('--'+k,theme[k]);const sectionColors={headerBg:'header-bg',headerText:'header-text',introBg:'intro-bg',heroText:'hero-text',galleryBg:'gallery-bg',galleryText:'gallery-text',collectionsBg:'collections-bg',collectionsText:'collections-text',archiveBg:'archive-bg',archiveText:'archive-text',collectionPageBg:'collection-page-bg',collectionPageText:'collection-page-text',aboutBg:'about-bg',aboutText:'about-text',contactBg:'contact-bg',contactColor:'contact-color',footerBg:'footer-bg',footerText:'footer-text',pageBg:'page-bg',pageText:'page-text',wordmarkBase:'wordmark-base',wordmarkAccent:'wordmark-accent',galleryButtonBg:'gallery-button-bg',galleryButtonText:'gallery-button-text',galleryButtonBorder:'gallery-button-border'};for(const [k,prop] of Object.entries(sectionColors)){const v=theme[k]===undefined&&k==='aboutBg'?'#e6e8df':theme[k];if(/^#[0-9a-f]{6}$/i.test(v))document.documentElement.style.setProperty('--'+prop,v);else document.documentElement.style.removeProperty('--'+prop)}document.documentElement.style.setProperty('--heading',fonts[theme.heading]||fonts.Georgia);document.documentElement.style.setProperty('--body',fonts[theme.body]||fonts.Arial);const numeric={heroScale:['hero-scale',60,140,100,100],brandScale:['brand-scale',70,150,100,100],galleryScale:['gallery-scale',65,150,100,100],aboutScale:['about-scale',65,150,100,100],contactScale:['contact-scale',65,150,100,100],pageScale:['page-scale',65,150,100,100],bodyScale:['body-scale',75,150,100,100],navScale:['nav-scale',75,150,100,100],filterScale:['filter-scale',75,150,100,100],artScale:['art-scale',75,150,100,100],galleryButtonScale:['gallery-button-scale',70,170,100,100],dividerWidth:['divider-width',0,6,1,1],underlineWidth:['underline-width',0,8,2,1]};for(const [key,[prop,min,max,fallback,div]] of Object.entries(numeric)){const v=Number.isFinite(theme[key])?Math.max(min,Math.min(max,theme[key])):fallback;document.documentElement.style.setProperty('--'+prop,div===100?String(v/100):v+'px')}for(const [key,prop] of [['headingWeight','heading-weight'],['bodyWeight','body-weight'],['wordmarkWeight','wordmark-weight'],['filterWeight','filter-weight']]){const v=theme[key];if(['400','500','600','700','800'].includes(v))document.documentElement.style.setProperty('--'+prop,v);else document.documentElement.style.removeProperty('--'+prop)}document.title=data.brand+' | '+data.name;
const suffix=data.brandAccent||'';const base=data.brand.endsWith(suffix.replace(/\.$/,''))&&suffix?data.brand.slice(0,-suffix.replace(/\.$/,'').length):data.brand;
for(const node of [$('heroTitle'),...document.querySelectorAll('.brand')]){node.replaceChildren(document.createTextNode(base));if(suffix)node.append(el('span',null,suffix))}
$('artistName').textContent=data.name;$('subtitle').textContent=data.subtitle;boldText($('introText'),data.intro);boldText($('bio'),data.bio);const portrait=$('aboutPortrait'),photo=$('aboutPhoto');if(imageSafe(data.aboutImage)){photo.src=data.aboutImage;photo.alt=data.aboutImageAlt||'Portrait of '+data.name;portrait.hidden=false}else{portrait.hidden=true;photo.removeAttribute('src');photo.alt=''}
const h=$('aboutTitle');const split=data.aboutTitle.match(/^(Hi, I['’]m) (.+)$/i)?.slice(1) || [data.aboutTitle];h.replaceChildren();if(split.length>1){h.append(document.createTextNode(split[0]),el('br'),el('i',null,split.slice(1).join(' ')))}else{h.textContent=data.aboutTitle}
$('contactTitle').textContent=data.contactTitle;boldText($('contactText'),data.contactText);$('copyright').textContent='© '+data.name;
let url='';try{const u=new URL(data.instagram);if(u.protocol==='https:'&&['www.instagram.com','instagram.com'].includes(u.hostname))url=u.href}catch{}
document.querySelectorAll('a[href*="instagram.com"], a[data-social]').forEach(a=>{a.dataset.social='1';a.hidden=!url;if(url)a.href=url});
$('nav').replaceChildren();for(const [label,href] of [['Collections','#work'],['Gallery','#archive'],['About','#about'],...data.pages.map(p=>[p.title,'#page-'+p.id]),['Contact','#contact']]){const a=el('a',null,label);a.href=href;$('nav').append(a)}
renderHome();route()}
function artTile(a,view='listing'){
 const tile=el('article','tile'),art=el('button','art');art.type='button';if(framed(a,view)){art.classList.add('framed');art.style.backgroundColor=matColor(a)}else art.classList.add('natural');art.setAttribute('aria-label','View '+a.title);
 const i=el('img');if(imageSafe(a.image))i.src=a.image;i.alt=a.title;i.loading='lazy';art.append(i);art.addEventListener('click',()=>showDetail(a));tile.append(art);
 const info=el('div');info.append(el('h3','arttitle',a.title),el('p','artmeta',[categoryText(a),a.year,seriesName(a)].filter(Boolean).join(' · ')));tile.append(info);return tile;
}
let coverGroups=[],coverIndex=0,selectedCoverKey=null,swipeStart=null,suppressCoverClick=0;
const stage=$('collectionGrid');
function renderHome(){
 $('collectionsTitle').textContent=data.collectionsTitle||'Explore collections';
 const label=String(data.archiveLinkLabel||'').trim().replace(/\s*(?:-->|->|→)\s*$/,'');
 const buttonLabel=!label||/^(?:view full artwork archive|explore (?:the )?(?:full )?gallery)$/i.test(label)?'The full gallery':label;
 $('archiveLink').replaceChildren(document.createTextNode(buttonLabel),el('span','gallery-button-arrow','→'));
 $('archiveLink').lastChild.setAttribute('aria-hidden','true');
 coverGroups=collectionGroups();
 const preferred=coverGroups.findIndex(c=>c.key===selectedCoverKey);
 coverIndex=preferred<0?0:preferred;
 stage.replaceChildren();$('collectionDots').replaceChildren();
 for(const [index,c] of coverGroups.entries()){
  const cover=c.artworks.find(a=>a.id===c.coverId)||c.artworks[0],card=el('a','collection-card');card.href=collectionHash(c.key);
  const art=el('div','collection-image');if(framed(cover)){art.classList.add('framed');art.style.backgroundColor=matColor(cover)}else art.classList.add('natural');
  const img=el('img');if(imageSafe(cover.image))img.src=cover.image;img.alt=cover.title;img.draggable=false;art.append(img);card.append(art);
  card.addEventListener('click',event=>{
   if(Date.now()<suppressCoverClick){event.preventDefault();return}
   if(index!==coverIndex){event.preventDefault();setCover(index)}
  });
  stage.append(card);
  const dot=el('button','collection-dot');dot.type='button';dot.setAttribute('aria-label','Show '+c.name);dot.onclick=()=>setCover(index);$('collectionDots').append(dot);
 }
 const has=coverGroups.length>0;
 stage.hidden=!has;$('collectionCaption').hidden=!has;$('collectionDots').hidden=coverGroups.length<2;$('collectionScrollControls').hidden=coverGroups.length<2;$('collectionEmpty').hidden=has;
 if(has)setCover(coverIndex);
}
function setCover(index){
 const count=coverGroups.length;if(!count)return;
 coverIndex=(index%count+count)%count;const current=coverGroups[coverIndex];selectedCoverKey=current.key;
 for(const [i,card] of [...stage.children].entries()){
  let offset=(i-coverIndex+count)%count;if(offset>Math.floor(count/2))offset-=count;
  const distance=Math.abs(offset),visible=distance<=2,active=offset===0;
  card.style.setProperty('--shift',(Math.sign(offset)*(distance===1?80:distance===2?139:190))+'%');
  card.style.setProperty('--cover-scale',distance===0?1:distance===1?.75:.54);
  card.style.setProperty('--tilt',offset===0?'0deg':(offset<0?32:-32)+'deg');
  card.style.setProperty('--depth',String(5-distance));card.style.setProperty('--cover-opacity',distance===0?'1':distance===1?'.95':'.70');
  card.classList.toggle('is-current',active);card.classList.toggle('is-outside',!visible);
  card.tabIndex=active?0:-1;card.setAttribute('aria-hidden',String(!active));card.setAttribute('aria-label',(active?'Open ':'Show ')+coverGroups[i].name);
 }
 for(const [i,dot] of [...$('collectionDots').children].entries())dot.setAttribute('aria-pressed',String(i===coverIndex));
 const title=$('collectionCaptionLink');title.textContent=current.name;title.href=collectionHash(current.key);
 $('collectionCaptionMeta').textContent=current.artworks.length+(current.artworks.length===1?' artwork':' artworks');
}
$('collectionsPrev').onclick=()=>setCover(coverIndex-1);$('collectionsNext').onclick=()=>setCover(coverIndex+1);
$('collections').addEventListener('keydown',event=>{
 if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();setCover(coverIndex+(event.key==='ArrowRight'?1:-1));if(stage.contains(document.activeElement)&&document.activeElement!==stage)stage.children[coverIndex]?.focus({preventScroll:true})}
});
stage.addEventListener('pointerdown',event=>{if(event.button!==0)return;swipeStart={x:event.clientX,y:event.clientY,id:event.pointerId}});
window.addEventListener('pointerup',event=>{
 if(!swipeStart||swipeStart.id!==event.pointerId)return;
 const dx=event.clientX-swipeStart.x,dy=event.clientY-swipeStart.y;swipeStart=null;
 if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25){suppressCoverClick=Date.now()+450;setCover(coverIndex+(dx<0?1:-1))}
});
window.addEventListener('pointercancel',()=>swipeStart=null);stage.addEventListener('dragstart',event=>event.preventDefault());
function render(){
 const grid=$('grid');grid.replaceChildren();const group=currentCollection(),key=group?group.key:seriesFilter;
 const visible=sortArtwork(data.artworks.filter(a=>(filter===null||categoriesFor(a).includes(filter))&&(group?seriesKey(a)===key:!key||seriesKey(a)===key)));
 const pages=Math.max(1,Math.ceil(visible.length/12));archivePage=Math.min(Math.max(1,archivePage),pages);
 for(const a of visible.slice((archivePage-1)*12,archivePage*12))grid.append(artTile(a));
 if(!visible.length)grid.append(el('p','empty',data.artworks.length?'No artwork matches these filters.':'New work coming soon.'));
 $('archivePagination').hidden=pages<=1;$('pageStatus').textContent='Page '+archivePage+' of '+pages;$('previousPage').disabled=archivePage<=1;$('nextPage').disabled=archivePage>=pages;
}
for(const [id,delta] of [['previousPage',-1],['nextPage',1]])$(id).onclick=()=>{archivePage+=delta;render();$('archive').scrollIntoView({block:'start'})};
function showDetail(a){const d=$('detailcontent');d.replaceChildren();const i=el('img');if(imageSafe(a.image))i.src=a.image;i.alt=a.title;d.append(i,el('h2',null,a.title),el('p','artmeta',[categoryText(a),a.year,seriesName(a),a.medium].filter(Boolean).join(' · ')));if(a.description)d.append(boldText(el('p'),a.description));$('detail').showModal()}
function route(){
 const hash=location.hash,page=data.pages.find(p=>hash==='#page-'+p.id),isCollection=hash.startsWith('#collection=');
 let key=null;if(isCollection){try{key=decodeURIComponent(hash.slice(12))}catch{key=null}}
 const group=isCollection?collectionGroups().find(c=>c.key===key):null;
 const archive=hash==='#archive'||isCollection,changed=hash!==lastRoute,wasSeparate=!$('archive').hidden||!$('extraPage').hidden;
 if(changed){filter=null;seriesFilter='';gallerySort='manual';archivePage=1;lastRoute=hash}
 // Studio arranges the underlying gallery order, not the public chronological view.
 if(hash==='#archive'&&studioArtworkOrder){
  if(gallerySort!=='manual'||filter!==null||seriesFilter){archivePage=1;filter=null;seriesFilter=''}
  gallerySort='manual';
  if(pendingArtworkFocus){const index=data.artworks.findIndex(a=>a.id===pendingArtworkFocus);if(index>=0)archivePage=Math.floor(index/12)+1;pendingArtworkFocus=''}
 }
 collectionKey=group?group.key:null;if(group){const idx=coverGroups.findIndex(c=>c.key===group.key);if(idx>=0)setCover(idx)}
 const extra=$('extraPage');for(const section of document.querySelectorAll('main > section'))section.hidden=section.id==='archive'?!archive:section.id==='extraPage'?!page:!!page||archive;
 if(archive){
  $('archive').classList.toggle('collection-page',!!group);
  applyPalette($('archive'),group?.background,group?.textColor);
  $('archiveTitle').textContent=group?.name||data.archiveTitle||'Artwork archive';
  $('archiveBack').textContent=group?'Back to collections':'Back to home';$('archiveBack').href=group?'#collections':'#home';
  const description=$('collectionDescription');description.hidden=!group?.description;if(group?.description)boldText(description,group.description);
  renderFilters();renderGalleryControls();render();if(changed){document.querySelector('.filters').scrollLeft=0;window.scrollTo(0,0)}
 }else if(page){
  applyPalette(extra,page.background,page.textColor);extra.replaceChildren(el('h2',null,page.title),boldText(el('p'),page.body));if(imageSafe(page.image)){const img=el('img');img.src=page.image;img.alt=page.title;extra.append(img)}if(changed)window.scrollTo(0,0);
 }else if(changed&&wasSeparate){requestAnimationFrame(()=>{if(hash){document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'})}else window.scrollTo(0,0)})}

}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());window.addEventListener('hashchange',route);
const inPreview=new URLSearchParams(location.search).get('preview')==='1'&&window.parent!==window;
const parentOrigin=location.origin==='null'?'*':location.origin;
if(inPreview){
 window.addEventListener('keydown',event=>{
  if(!(event.metaKey||event.ctrlKey)||event.altKey)return;
  const key=event.key.toLowerCase();if(key!=='z'&&key!=='y')return;
  event.preventDefault();
  window.parent.postMessage({type:'marcellamade-history',direction:key==='y'||event.shiftKey?'redo':'undo'},parentOrigin);
 });
 window.addEventListener('message',event=>{
 if(event.source!==window.parent||(location.origin!=='null'&&event.origin!==location.origin)||event.data?.type!=='marcellamade-preview')return;
 data=event.data.data;
 const previouslyManual=studioArtworkOrder;
 studioArtworkOrder=event.data.manualArtworkOrder===true;
 pendingArtworkFocus=studioArtworkOrder&&typeof event.data.focusArtworkId==='string'?event.data.focusArtworkId:'';
 if(previouslyManual&&!studioArtworkOrder&&location.hash==='#archive'){gallerySort='manual';archivePage=1}
 const target=event.data.section;
 if(target&&location.hash!=='#'+target)location.hash='#'+target;
 apply();
 if(target)document.getElementById(target)?.scrollIntoView({block:'start'});
 window.parent.postMessage({type:'marcellamade-applied',sequence:event.data.sequence},parentOrigin);
});}
apply();
// The customized palette, typography, text and current route are ready for the first paint.
document.documentElement.dataset.siteState='ready';
if(inPreview)window.parent.postMessage({type:'marcellamade-ready'},parentOrigin);
