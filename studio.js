'use strict';
const $=id=>document.getElementById(id);
 // Drafts are JSON data. Copy containers, retaining immutable image strings instead of recreating them.
 const copy=x=>Array.isArray(x)?x.map(copy):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,copy(v)])):x;
 const original=copy(window.MARCELLAMADE_DATA);
const optionalColors={galleryButtonBg:'',galleryButtonText:'',galleryButtonBorder:'',wordmarkBase:'',wordmarkAccent:'',headerBg:'',headerText:'',introBg:'',heroText:'',galleryBg:'',galleryText:'',collectionsBg:'',collectionsText:'',archiveBg:'',archiveText:'',collectionPageBg:'',collectionPageText:'',aboutBg:'#e6e8df',aboutText:'',contactBg:'',contactColor:'',footerBg:'',footerText:'',pageBg:'',pageText:''};
const defaultFilters=[{id:'Painting',label:'Paintings'},{id:'Mixed media',label:'Mixed media'}];
const sizeControls=[
['galleryButtonScale','Gallery button size',70,170,100,'home'],['heroScale','Large homepage wordmark',60,140,100,'home'],['brandScale','Header & footer wordmark',70,150,100,'home'],
['galleryScale','Gallery & collections headings',65,150,100,'work'],['aboutScale','About heading',65,150,100,'about'],['contactScale','Contact heading',65,150,100,'contact'],['pageScale','Custom page headings',65,150,100,''],
['bodyScale','Paragraph text',75,150,100,'about'],['navScale','Navigation links',75,150,100,'home'],['filterScale','Gallery filter labels',75,150,100,'work'],['artScale','Artwork titles & captions',75,150,100,'work']
];
const lineControls=[['dividerWidth','Section dividers',0,6,1,'home'],['underlineWidth','Active filter underline',0,8,2,'work']];
const weightControls=[['wordmarkWeight','Wordmark', 'home'],['headingWeight','Section headings','about'],['bodyWeight','Body text','about'],['filterWeight','Filter labels','work']];
const numericDefaults=Object.fromEntries([...sizeControls,...lineControls].map(([k,,, ,v])=>[k,v]));
const weightDefaults=Object.fromEntries(weightControls.map(([k])=>[k,'']));
original.theme={galleryDisplay:'natural',listingDisplay:'framed',...optionalColors,...numericDefaults,...weightDefaults,...original.theme};
original.filters=Array.isArray(original.filters)?original.filters:copy(defaultFilters);
original.allFilterLabel=typeof original.allFilterLabel==='string'?original.allFilterLabel:'All';
original.collectionsTitle=typeof original.collectionsTitle==='string'?original.collectionsTitle:'Explore collections';
original.archiveTitle=typeof original.archiveTitle==='string'?original.archiveTitle:'Artwork archive';
const cleanArchiveLabel=value=>{const label=typeof value==='string'?value.trim().replace(/\s*(?:-->|->|→)\s*$/,''):'';return !label||/^(?:view full artwork archive|explore (?:the )?(?:full )?gallery)$/i.test(label)?'The full gallery':label};
original.archiveLinkLabel=cleanArchiveLabel(original.archiveLinkLabel);
original.featuredIds=Array.isArray(original.featuredIds)?original.featuredIds:null;
original.collectionSettings=Array.isArray(original.collectionSettings)?original.collectionSettings:[];
const categoriesFor=a=>Array.isArray(a.categories)?a.categories:(a.category?[a.category]:[]);
const cleanSeries=x=>typeof x==='string'?x.trim().slice(0,100):'';
const cleanMat=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:'';
const defaultMat=index=>({1:'#d9ddd0',2:'#e8d9ce'}[index]||'#e3dfd3');
function categoryText(a,filters=data.filters){return categoriesFor(a).map(id=>filters.find(f=>f.id===id)?.label).filter(Boolean).join(', ')}

original.aboutImage=typeof original.aboutImage==='string'?original.aboutImage:'';original.aboutImageAlt=typeof original.aboutImageAlt==='string'?original.aboutImageAlt:'';
let data=copy(original),active='content',db,saveTimer,previewReady=false,editing=null,previewSequence=0,previewTimer,previewSection,previewArtworkId="",initialized=false;
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('MarcellamadeStudio',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function dbGet(){return new Promise((resolve,reject)=>{const r=db.transaction('drafts').objectStore('drafts').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function dbPut(value){return new Promise((resolve,reject)=>{const t=db.transaction('drafts','readwrite');t.objectStore('drafts').put(copy(value),'current');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
const HISTORY_LIMIT=50,undoStack=[],redoStack=[];
 let lastSnapshot=null,lastGroup=null,lastChangeAt=0;
 function sameDraft(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&sameDraft(a[k],b[k]));
 }
 function refreshHistory(){
  $('undoEdit').disabled=!undoStack.length;$('redoEdit').disabled=!redoStack.length;$('arrangeUndo').disabled=!undoStack.length;$('arrangeRedo').disabled=!redoStack.length;
  $('undoEdit').title='Undo (Command/Ctrl+Z)'+(undoStack.length?' — '+undoStack.length+' available':'');
  $('redoEdit').title='Redo (Command/Ctrl+Shift+Z)'+(redoStack.length?' — '+redoStack.length+' available':'');
 }
 function rememberChange(section,group){
  const now=Date.now();
  if(lastSnapshot===null){lastSnapshot=copy(data);return}
  if(sameDraft(lastSnapshot,data))return;
  if(!group||group!==lastGroup||now-lastChangeAt>1400||!undoStack.length){
   undoStack.push({snapshot:lastSnapshot,section});if(undoStack.length>HISTORY_LIMIT)undoStack.shift();
  }
  redoStack.length=0;lastSnapshot=copy(data);lastGroup=group||null;lastChangeAt=now;refreshHistory();
 }
 function travelHistory(redo=false){
  if(!initialized||$('itemDialog').open)return;
  const source=redo?redoStack:undoStack,destination=redo?undoStack:redoStack;
  if(!source.length)return;
  const entry=source.pop();destination.push({snapshot:copy(data),section:entry.section});
  if(destination.length>HISTORY_LIMIT)destination.shift();
  data=copy(entry.snapshot);lastSnapshot=copy(data);lastGroup=null;lastChangeAt=0;
  fill();refreshHistory();saveDraft(entry.section);
 }
 $('undoEdit').onclick=()=>travelHistory();$('redoEdit').onclick=()=>travelHistory(true);
 window.addEventListener('keydown',event=>{
  if(!(event.metaKey||event.ctrlKey)||event.altKey||$('itemDialog').open)return;
  const key=event.key.toLowerCase();if(key!=='z'&&key!=='y')return;
  event.preventDefault();travelHistory(key==='y'||event.shiftKey);
 });
 window.addEventListener('focusout',event=>{if(event.target.matches('input,textarea,select'))lastGroup=null});
 function update(section,group){rememberChange(section,group);saveDraft(section)}
 function saveDraft(section){$('saveStatus').textContent='Saving draft…';clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{try{if(!db)throw Error();await dbPut(data);$('saveStatus').textContent='Draft saved on this device'}catch{$('saveStatus').textContent='Draft not saved — download your data'}},220);preview(section)}
const previewOrigin=location.origin==='null'?'*':location.origin;
const previewFrame=$('preview');
function preview(section){
 if(section)previewSection=section;
 if(!initialized||!previewReady)return;
 const sequence=++previewSequence;
 $('previewStatus').textContent='Updating…';
 clearTimeout(previewTimer);
 previewFrame.contentWindow.postMessage({type:'marcellamade-preview',data:copy(data),section:previewSection||(active==='artwork'?'archive':undefined),manualArtworkOrder:active==='artwork',focusArtworkId:previewArtworkId,sequence},previewOrigin);
 previewTimer=setTimeout(()=>{if(sequence===previewSequence)$('previewStatus').textContent='Preview not responding — click Refresh';},1600);
}
window.addEventListener('message',event=>{
 if(event.source!==previewFrame.contentWindow||(location.origin!=='null'&&event.origin!==location.origin))return;
 if(event.data?.type==='marcellamade-history'){travelHistory(event.data.direction==='redo');return}
 if(event.data?.type==='marcellamade-ready'){previewReady=true;preview();}
 if(event.data?.type==='marcellamade-applied'&&event.data.sequence===previewSequence){
  clearTimeout(previewTimer);previewSection=undefined;previewArtworkId='';$('previewStatus').textContent='Up to date';
 }
});
previewFrame.addEventListener('load',()=>{previewReady=true;preview()});
$('refreshPreview').onclick=()=>{
 clearTimeout(previewTimer);previewReady=false;$('previewStatus').textContent='Refreshing…';
 const url=new URL('index.html',location.href);url.searchParams.set('preview','1');url.searchParams.set('v','20261231-12');url.searchParams.set('reload',Date.now());previewFrame.src=url.href;
};
function fill(){document.querySelectorAll('[data-field]').forEach(n=>n.value=data[n.dataset.field]??'');document.querySelectorAll('[data-theme]').forEach(n=>n.value=data.theme[n.dataset.theme]);refreshColors();refreshTypography();refreshAboutPhoto();renderFilterEditor();renderList('artworks');renderList('pages');renderCuration();if($('arrangeDialog').open)renderArranger();preview()}
document.querySelectorAll('[data-field]').forEach(n=>n.addEventListener('input',()=>{data[n.dataset.field]=n.value;const field=n.dataset.field;update(['bio','aboutTitle','aboutImageAlt'].includes(field)?'about':['contactTitle','contactText','instagram'].includes(field)?'contact':field==='collectionsTitle'?'work':field==='archiveLinkLabel'?'home':field==='archiveTitle'||field==='allFilterLabel'?'archive':'home','field:'+field)}));
document.querySelectorAll('[data-theme]').forEach(n=>n.addEventListener('change',()=>{data.theme[n.dataset.theme]=n.value;update(n.dataset.theme==='galleryDisplay'?'work':n.dataset.theme==='listingDisplay'?'archive':undefined)}));
const colorGroups=[
['colors',{paper:'Background',ink:'Body text',green:'Headings & buttons',accent:'Accent'}],
['wordmarkColors',{wordmarkBase:'Marcellamade',wordmarkAccent:'Accent letters'}],
['bannerColors',{headerBg:'Top banner background',headerText:'Top banner links',introBg:'Homepage banner background',heroText:'Homepage banner text'}],
['buttonColors',{galleryButtonBg:'Button fill',galleryButtonText:'Button text & arrow',galleryButtonBorder:'Button border'}],
['sectionColors',{galleryBg:'Gallery base background',galleryText:'Gallery base text',collectionsBg:'Explore collections background',collectionsText:'Explore collections text',archiveBg:'Archive background',archiveText:'Archive text',collectionPageBg:'Collection pages background',collectionPageText:'Collection pages text',aboutBg:'About background',aboutText:'About text',contactBg:'Contact background',contactColor:'Contact text',footerBg:'Footer background',footerText:'Footer text',pageBg:'Additional pages background',pageText:'Additional pages text'}]
];
const inheritedColor=k=>{
 const t=data.theme;
 if(k==='galleryButtonBg')return t.introBg||t.paper;
 if(k==='galleryButtonText')return t.heroText||t.ink;
 if(k==='galleryButtonBorder')return t.galleryButtonText||t.heroText||t.ink;
 if(k==='wordmarkBase')return t.green;if(k==='wordmarkAccent')return t.accent;
 if(k==='archiveBg'||k==='collectionsBg')return t.galleryBg||t.paper;
 if(k==='collectionPageBg')return t.archiveBg||t.galleryBg||t.paper;
 if(k==='archiveText'||k==='collectionsText')return t.galleryText||t.ink;
 if(k==='collectionPageText')return t.archiveText||t.galleryText||t.ink;
 return ['headerText','heroText','galleryText','aboutText','contactColor','footerText','pageText'].includes(k)?t.ink:t.paper
};
function refreshColors(){document.querySelectorAll('[data-color]').forEach(i=>{const k=i.dataset.color;i.value=data.theme[k]||inheritedColor(k)});document.querySelectorAll('[data-color-reset]').forEach(b=>{const k=b.dataset.colorReset;b.disabled=!data.theme[k];b.textContent=data.theme[k]?'Use global':'Using global'})}
for(const [group,entries] of colorGroups)for(const [k,label] of Object.entries(entries)){const row=make('div','colorrow'),l=make('label',null,label),controls=make('div','color-controls'),i=make('input');i.type='color';i.id='color-'+k;l.htmlFor=i.id;i.dataset.color=k;i.value=data.theme[k]||inheritedColor(k);i.setAttribute('aria-label',label+' color');i.oninput=i.onchange=()=>{data.theme[k]=i.value;refreshColors();update(sectionForColor(k),'color:'+k)};controls.append(i);if(group!=='colors'){const reset=make('button','color-reset','Use global');reset.type='button';reset.dataset.colorReset=k;reset.onclick=()=>{data.theme[k]='';refreshColors();update(sectionForColor(k))};controls.append(reset)}row.append(l,controls);$(group).append(row)}
function refreshTypography(){document.querySelectorAll('[data-type-number]').forEach(n=>{n.value=data.theme[n.dataset.typeNumber]??numericDefaults[n.dataset.typeNumber];n.parentElement.querySelector('output').textContent=n.value+(n.dataset.unit||'')});document.querySelectorAll('[data-type-weight]').forEach(n=>n.value=data.theme[n.dataset.typeWeight]||'')}
for(const [group,controls,unit] of [['buttonSize',sizeControls.filter(([key])=>key==='galleryButtonScale'),'%'],['fontSizes',sizeControls.filter(([key])=>key!=='galleryButtonScale'),'%'],['lineWeights',lineControls,'px']])for(const [key,label,min,max,def,section] of controls){const row=make('div','typography-row'),top=make('div','slider-heading'),lab=make('label',null,label),input=make('input'),output=make('output');input.type='range';input.min=min;input.max=max;input.step=1;input.id='type-'+key;input.dataset.typeNumber=key;input.dataset.unit=unit;input.value=data.theme[key]??def;lab.htmlFor=input.id;output.textContent=input.value+unit;top.append(lab,output);row.append(top,input);input.oninput=()=>{data.theme[key]=Number(input.value);output.textContent=input.value+unit;update(section||undefined,'slider:'+key)};$(group).append(row)}
for(const [key,label,section] of weightControls){const row=make('label',null,label),sel=make('select');sel.dataset.typeWeight=key;for(const [v,t] of [['','Original'],['400','Regular'],['500','Medium'],['600','Semibold'],['700','Bold'],['800','Extra bold']]){const o=make('option',null,t);o.value=v;sel.append(o)}sel.value=data.theme[key]||'';sel.onchange=()=>{data.theme[key]=sel.value;update(section)};row.append(sel);$('fontWeights').append(row)}
$('resetTypography').onclick=()=>{for(const [key,value] of Object.entries({...numericDefaults,...weightDefaults}))data.theme[key]=value;refreshTypography();update()};
function installBold(input){const parent=input.parentElement;const button=make('button','bold-format','B  Bold selected text');button.type='button';button.addEventListener('mousedown',e=>e.preventDefault());button.onclick=()=>{const start=input.selectionStart,end=input.selectionEnd;if(start===null||end===null)return;const selected=input.value.slice(start,end);if(!selected.trim()){input.focus();return}const wrapped='**'+selected+'**';input.setRangeText(wrapped,start,end,'select');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(start+2,end+2)};parent.append(button)}
document.querySelectorAll('textarea[data-field]').forEach(installBold);
function renderFilterEditor(){const list=$('filterList');list.replaceChildren();data.filters.forEach((f,i)=>{const row=make('div','filter-edit'),input=make('input');input.type='text';input.value=f.label;input.maxLength=80;input.setAttribute('aria-label','Filter '+(i+1)+' name');input.oninput=()=>{if(input.value.trim()){f.label=input.value.trim();renderList('artworks');update('archive','filter:'+f.id)}};input.onblur=()=>{input.value=f.label};const buttons=make('div','itembuttons');for(const [label,fn,disabled] of [['Up',()=>moveFilter(i,-1),i===0],['Down',()=>moveFilter(i,1),i===data.filters.length-1],['Remove',()=>removeFilter(i),false]]){const b=make('button',null,label);b.type='button';b.disabled=disabled;b.onclick=fn;buttons.append(b)}row.append(input,buttons);list.append(row)});if(!data.filters.length)list.append(make('p','lead','No categories yet. All artwork is still visible.'))}
function moveFilter(i,delta){const arr=data.filters;[arr[i],arr[i+delta]]=[arr[i+delta],arr[i]];renderFilterEditor();update('archive')}
function removeFilter(i){const f=data.filters[i];if(!confirm('Remove the filter "'+f.label+'"? Artwork will remain in your gallery.'))return;data.filters.splice(i,1);for(const a of data.artworks){a.categories=categoriesFor(a).filter(id=>id!==f.id);a.category=a.categories[0]||''}renderFilterEditor();renderList('artworks');update('archive')}
$('addFilter').onclick=()=>{const input=$('newFilterName'),name=input.value.trim();if(!name)return;data.filters.push({id:uid(),label:name});input.value='';renderFilterEditor();update('archive')};
$('newFilterName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('addFilter').click()}});
function sectionForColor(k){
 if(k.startsWith('collectionPage')){const group=studioGroups()[0];return group?'collection='+encodeURIComponent(group.key):'archive'}
 if(k==='pageBg'||k==='pageText')return data.pages[0]?'page-'+data.pages[0].id:undefined;
 return {galleryButtonBg:'home',galleryButtonText:'home',galleryButtonBorder:'home',headerBg:'top',headerText:'top',introBg:'home',heroText:'home',galleryBg:'work',galleryText:'work',collectionsBg:'collections',collectionsText:'collections',archiveBg:'archive',archiveText:'archive',aboutBg:'about',aboutText:'about',contactBg:'contact',contactColor:'contact',footerBg:'contact',footerText:'contact',wordmarkBase:'home',wordmarkAccent:'home'}[k]
}
$('resetTheme').onclick=()=>{data.theme=copy(original.theme);fill();update()};
function tab(name){active=name;document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('selected',b.dataset.tab===name);b.setAttribute('aria-selected',String(b.dataset.tab===name))});document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==name);if(name==='artwork')preview('archive');else if(name==='curation'){renderCuration();preview('work')}else if(name==='content'||name==='design')preview('home');}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));$('publishTop').onclick=()=>tab('publish');
function view(mobile){$('previewFrame').classList.toggle('mobile',mobile);for(const [id,on] of [['mobile',mobile],['desktop',!mobile]]){$(id).classList.toggle('selected',on);$(id).setAttribute('aria-pressed',String(on))}}$('mobile').onclick=()=>view(true);$('desktop').onclick=()=>view(false);
const seriesKey=a=>cleanSeries(a.series).toLocaleLowerCase();
function studioGroups(){
 const groups=new Map();for(const a of data.artworks){const key=seriesKey(a);if(!groups.has(key))groups.set(key,{key,name:cleanSeries(a.series)||'Other works',artworks:[]});groups.get(key).artworks.push(a)}
 const result=[];for(const c of data.collectionSettings||[]){if(groups.has(c.key)){const group=groups.get(c.key);result.push({...group,...c});groups.delete(c.key)}}return [...result,...groups.values()];
}
function smallButton(text,action,disabled=false){const b=make('button',null,text);b.type='button';b.disabled=disabled;b.onclick=action;return b}
function selectArtwork(list,selected,placeholder){const sel=make('select');const blank=make('option',null,placeholder);blank.value='';sel.append(blank);for(const a of list){const o=make('option',null,a.title);o.value=a.id;sel.append(o)}sel.value=selected||'';return sel}
function collectionRecord(c){return {key:c.key,description:c.description||'',coverId:c.coverId||'',background:cleanMat(c.background),textColor:cleanMat(c.textColor)}}
function saveCollection(group,delta=0,section='collections',historyGroup){
 const arr=studioGroups().map(collectionRecord);const index=arr.findIndex(c=>c.key===group.key);arr[index]=collectionRecord(group);
 if(delta){[arr[index],arr[index+delta]]=[arr[index+delta],arr[index]]}data.collectionSettings=arr;update(section,historyGroup)
}
function palettePicker(label,value,fallback,change){
 const row=make('div','colorrow'),l=make('label',null,label),controls=make('div','color-controls'),input=make('input'),reset=make('button','color-reset','Use default');
 input.type='color';input.setAttribute('aria-label',label);let selected=cleanMat(value);input.value=selected||fallback;reset.type='button';
 const refresh=()=>{reset.disabled=!selected;reset.textContent=selected?'Use default':'Using default'};
 input.oninput=input.onchange=()=>{selected=input.value;refresh();change(selected)};
 reset.onclick=()=>{selected='';input.value=fallback;refresh();change('')};l.append(input);controls.append(reset);row.append(l,controls);refresh();return row
}
function renderCuration(){
 const collections=$('collectionEditor');collections.replaceChildren();const groups=studioGroups();
 if(!groups.length)collections.append(make('p','lead','No collections yet. Add series tags to your artwork.'));
 groups.forEach((c,index)=>{
  const row=make('div','curation-collection'),heading=make('div','panel-heading'),title=make('b',null,c.name),buttons=make('div','itembuttons');buttons.append(smallButton('Up',()=>{saveCollection(c,-1);renderCuration()},index===0),smallButton('Down',()=>{saveCollection(c,1);renderCuration()},index===groups.length-1));heading.append(title,buttons);
  const cover=c.artworks.find(a=>a.id===c.coverId)||c.artworks[0],img=make('img','collection-thumb');img.alt='Collection cover';img.src=cover.image;
  const coverLabel=make('label',null,'Cover for '+c.name),sel=selectArtwork(c.artworks,c.coverId,'First artwork (automatic)');sel.onchange=()=>{c.coverId=sel.value;img.src=(c.artworks.find(a=>a.id===sel.value)||c.artworks[0]).image;saveCollection(c)};coverLabel.append(sel);
  const descLabel=make('label',null,'Description for '+c.name),desc=make('textarea');desc.rows=3;desc.value=c.description||'';desc.placeholder='Optional: what inspired this collection?';desc.oninput=()=>{c.description=desc.value;saveCollection(c,0,'collection='+encodeURIComponent(c.key),'description:'+c.key)};descLabel.append(desc);
  const t=data.theme,palette=make('div','collection-palette'),route='collection='+encodeURIComponent(c.key);
  palette.append(palettePicker('Page background for '+c.name,c.background,t.collectionPageBg||t.archiveBg||t.galleryBg||t.paper,v=>{c.background=v;saveCollection(c,0,route,'collection-bg:'+c.key)}),palettePicker('Page text for '+c.name,c.textColor,t.collectionPageText||t.archiveText||t.galleryText||t.ink,v=>{c.textColor=v;saveCollection(c,0,route,'collection-text:'+c.key)}));
  row.append(heading,img,coverLabel,descLabel,palette,smallButton('Preview collection',()=>preview('collection='+encodeURIComponent(c.key))));collections.append(row);
 });
}
$('viewArchive').onclick=()=>preview('archive');
function renderList(key){const list=$(key==='artworks'?'artList':'pageList');list.replaceChildren();const entries=data[key];if(!entries.length){list.append(make('div','empty-list',key==='artworks'?'No artwork yet. Add your first piece.':'No additional pages yet.'));return}entries.forEach((item,index)=>{const row=make('div','listitem');if(item.image){const i=make('img');i.src=item.image;i.alt='';row.append(i)}const info=make('div','info');info.append(make('b',null,item.title));info.append(make('small',null,key==='artworks'?[categoryText(item),item.year,cleanSeries(item.series)].filter(Boolean).join(' · '):'Custom page'));const buttons=make('div','itembuttons');const btn=(label,fn,disabled=false)=>{const b=make('button',null,label);b.type='button';b.disabled=disabled;b.onclick=fn;buttons.append(b)};btn('Edit',()=>showItem(key,index));btn('Up',()=>move(key,index,-1),index===0);btn('Down',()=>move(key,index,1),index===entries.length-1);if(key==='artworks')btn('Move…',()=>openArranger(item.id));if(key==='pages')btn('View',()=>preview('page-'+item.id));btn('Remove',()=>{if(!confirm('Remove "'+item.title+'" from your draft?'))return;data[key].splice(index,1);renderList(key);if(key==='artworks'){if(Array.isArray(data.featuredIds))data.featuredIds=data.featuredIds.filter(id=>id!==item.id);renderCuration()}update(key==='artworks'?'archive':'home')});info.append(buttons);row.append(info);list.append(row)})}
function move(key,index,delta){moveTo(key,index,index+delta)}
function moveTo(key,index,to){
 const arr=data[key];if(!Number.isInteger(index)||!Number.isInteger(to)||to<0||to>=arr.length||!arr[index]||index===to)return false;
 const [moved]=arr.splice(index,1);arr.splice(to,0,moved);renderList(key);
 if(key==='artworks'){previewArtworkId=moved.id;renderCuration();if($('arrangeDialog').open)renderArranger()}
 update(key==='artworks'?'archive':undefined);return true;
}
let draggingArtworkId=null;
function clearArrangeDrag(){draggingArtworkId=null;$('arrangeGrid').querySelectorAll('.dragging,.drop-target').forEach(n=>n.classList.remove('dragging','drop-target'))}
function revealArrangedArtwork(id,focus=false){
 const card=[...$('arrangeGrid').children].find(n=>n.dataset.artworkId===id);
 if(card){card.scrollIntoView({block:'nearest'});if(focus)card.querySelector('input')?.focus({preventScroll:true})}
}
function arrangeMove(id,to){
 const index=data.artworks.findIndex(a=>a.id===id);if(index<0)return;
 const title=data.artworks[index].title;
 if(moveTo('artworks',index,to)){$('arrangeStatus').textContent=title+' moved to position '+(to+1)+'.';revealArrangedArtwork(id)}
}
function renderArranger(){
 const grid=$('arrangeGrid'),query=$('arrangeSearch').value.trim().toLocaleLowerCase(),total=data.artworks.length;
 grid.replaceChildren();clearArrangeDrag();
 const entries=data.artworks.map((a,index)=>({a,index})).filter(({a})=>[a.title,a.year,cleanSeries(a.series),categoryText(a)].join(' ').toLocaleLowerCase().includes(query));
 $('arrangeCount').textContent=query?entries.length+' of '+total+' artworks':total+' artwork'+(total===1?'':'s');
 if(!entries.length){grid.append(make('p','empty-list',total?'No matching artwork.':'Add artwork before arranging it.'));return}
 for(const {a,index} of entries){
  const card=make('article','arrange-card');card.dataset.artworkId=a.id;
  const handle=make('div','arrange-handle');handle.draggable=true;handle.title='Drag to a new position';
  const image=make('img');image.src=a.image;image.alt='';image.draggable=false;image.loading='lazy';handle.append(image);
  const badge=make('span','arrange-position',String(index+1));handle.append(badge);
  const title=make('div','arrange-card-title',a.title);title.title=a.title;
  const meta=make('small','arrange-card-meta',[cleanSeries(a.series),a.year].filter(Boolean).join(' · '));
  const form=make('form','arrange-move'),number=make('input'),go=make('button',null,'Move');number.type='number';number.min='1';number.max=String(total);number.step='1';number.value=String(index+1);number.required=true;number.inputMode='numeric';number.setAttribute('aria-label','New position for '+a.title);go.type='submit';go.setAttribute('aria-label','Move '+a.title+' to new position');
  form.append(number,go);form.onsubmit=event=>{event.preventDefault();if(form.reportValidity())arrangeMove(a.id,Number(number.value)-1)};
  handle.addEventListener('dragstart',event=>{draggingArtworkId=a.id;card.classList.add('dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',a.id)});
  handle.addEventListener('dragend',clearArrangeDrag);
  card.addEventListener('dragover',event=>{if(draggingArtworkId&&draggingArtworkId!==a.id){event.preventDefault();event.dataTransfer.dropEffect='move';grid.querySelectorAll('.drop-target').forEach(n=>{if(n!==card)n.classList.remove('drop-target')});card.classList.add('drop-target')}});
  card.addEventListener('dragleave',event=>{if(!card.contains(event.relatedTarget))card.classList.remove('drop-target')});
  card.addEventListener('drop',event=>{if(!draggingArtworkId)return;event.preventDefault();const id=draggingArtworkId;clearArrangeDrag();arrangeMove(id,data.artworks.findIndex(x=>x.id===a.id))});
  card.append(handle,title,meta,form);grid.append(card);
 }
}
function openArranger(id){
 $('arrangeSearch').value='';$('arrangeStatus').textContent='';renderArranger();refreshHistory();$('arrangeDialog').showModal();
 if(id)revealArrangedArtwork(id,true);
}
$('arrangeArt').onclick=()=>openArranger();
$('arrangeDone').onclick=()=>$('arrangeDialog').close();
$('arrangeSearch').oninput=()=>{$('arrangeStatus').textContent='';renderArranger()};
$('arrangeUndo').onclick=()=>{travelHistory();$('arrangeStatus').textContent='Order change undone.'};
$('arrangeRedo').onclick=()=>{travelHistory(true);$('arrangeStatus').textContent='Order change redone.'};
$('arrangeDialog').addEventListener('close',clearArrangeDrag);
function field(id,label,type,value,options){const l=make('label',null,label),input=make(type==='textarea'?'textarea':type==='select'?'select':'input');input.id=id;if(type==='select')options.forEach(v=>{const o=make('option',null,v);o.value=v;input.append(o)});else if(type==='textarea')input.rows=5;else input.type=type; if(type!=='file')input.value=value||'';l.append(input);$('itemFields').append(l);if(type==='textarea')installBold(input);return input}
function artworkMatFields(old,index,photoInput){
 const defaultColor=defaultMat(index??data.artworks.length);
 const modeLabel=make('label',null,'Image presentation in listings'),mode=make('select');mode.id='itemDisplayMode';
 for(const [value,title] of [['','Use listing setting'],['natural','Original proportions — no mat'],['framed','Colored mat']]){const o=make('option',null,title);o.value=value;mode.append(o)}
 mode.value=old?.displayMode||'';modeLabel.append(mode);$('itemFields').append(modeLabel);
 const wrap=make('div','mat-editor'),label=make('label',null,'Artwork background color'),input=make('input'),reset=make('button','secondary','Use default'),row=make('div','mat-color-row'),preview=make('div','mat-preview'),image=make('img'),placeholder=make('span',null,'Artwork preview');
 input.type='color';input.id='itemMatColor';label.htmlFor=input.id;input.value=cleanMat(old?.matColor)||defaultColor;input.dataset.custom=cleanMat(old?.matColor)?'yes':'no';
 reset.type='button';image.alt='Artwork background preview';image.hidden=!old?.image;placeholder.hidden=!!old?.image;if(old?.image)image.src=old.image;
 function refresh(){const frame=(mode.value||data.theme.listingDisplay)==='framed';preview.style.backgroundColor=frame?input.value:'transparent';preview.classList.toggle('natural',!frame);row.hidden=!frame;label.hidden=!frame;reset.disabled=input.dataset.custom!=='yes'}
 mode.onchange=refresh;
 input.oninput=input.onchange=()=>{input.dataset.custom='yes';refresh()};
 reset.onclick=()=>{input.dataset.custom='no';input.value=defaultColor;refresh()};
 photoInput.addEventListener('change',()=>{const file=photoInput.files[0];if(!file)return;const url=URL.createObjectURL(file);image.onload=()=>URL.revokeObjectURL(url);image.onerror=()=>{URL.revokeObjectURL(url);image.hidden=true;placeholder.hidden=false};image.src=url;image.hidden=false;placeholder.hidden=true});
 row.append(input,reset);preview.append(image,placeholder);wrap.append(label,row,preview,make('small','lead','Colored mats are optional. Natural proportions preserve the entire image without an added border.'));$('itemFields').append(wrap);refresh();
}
function seriesField(old){
 const input=field('itemSeries','Series tag (optional)','text',cleanSeries(old?.series));input.placeholder='e.g. Italy Series';input.maxLength=100;input.setAttribute('list','seriesSuggestions');
 const list=make('datalist');list.id='seriesSuggestions';const names=new Map();
 for(const a of data.artworks){const name=cleanSeries(a.series);if(name&&!names.has(name.toLocaleLowerCase()))names.set(name.toLocaleLowerCase(),name)}
 for(const name of [...names.values()].sort((a,b)=>a.localeCompare(b))){const o=make('option');o.value=name;list.append(o)}
 input.parentElement.append(list);
}
function showItem(key,index){const old=index===null?null:data[key][index];editing={key,index,old};$('dialogTitle').textContent=(old?'Edit ':'Add ')+(key==='artworks'?'artwork':'page');$('itemError').textContent='';$('itemFields').replaceChildren();field('itemTitle','Title','text',old?.title).required=true;
if(old?.image&&key!=='artworks'){const i=make('img','thumb');i.src=old.image;i.alt='Current image';$('itemFields').append(i)}const img=field('itemPhoto',key==='artworks'?'Artwork image':'Page image (optional)','file','');img.accept='image/*';if(key==='artworks'&&!old?.image)img.required=true;
if(key==='artworks'){artworkMatFields(old,index,img);seriesField(old);const group=make('fieldset','category-checks'),legend=make('legend',null,'Gallery filters');group.append(legend);const selected=old?categoriesFor(old):data.filters.slice(0,1).map(f=>f.id);data.filters.forEach(f=>{const l=make('label','category-check'),input=make('input');input.type='checkbox';input.value=f.id;input.name='itemCategory';input.checked=selected.includes(f.id);l.append(input,document.createTextNode(f.label));group.append(l)});if(!data.filters.length)group.append(make('p','lead','Add filters from the Gallery tab.'));$('itemFields').append(group);field('itemYear','Year','text',old?.year);field('itemMedium','Medium / dimensions','text',old?.medium);field('itemDescription','Description','textarea',old?.description)}else{field('itemBody','Page content','textarea',old?.body);const pagePalette=make('div','page-palette');pagePalette.dataset.background=cleanMat(old?.background);pagePalette.dataset.textColor=cleanMat(old?.textColor);pagePalette.id='pagePalette';pagePalette.append(palettePicker('Page background',old?.background,data.theme.pageBg||data.theme.paper,v=>pagePalette.dataset.background=v),palettePicker('Page text',old?.textColor,data.theme.pageText||data.theme.ink,v=>pagePalette.dataset.textColor=v));$('itemFields').append(pagePalette);if(old?.image){const l=make('label',null,'Remove current image');const c=make('input');c.type='checkbox';c.id='removeImage';l.append(c);$('itemFields').append(l)}}$('itemDialog').showModal()}
$('newArt').onclick=()=>showItem('artworks',null);$('newPage').onclick=()=>showItem('pages',null);$('closeDialog').onclick=()=>$('itemDialog').close();
function refreshAboutPhoto(){const has=typeof data.aboutImage==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data.aboutImage);const thumb=$('aboutThumb');thumb.hidden=!has;if(has){thumb.src=data.aboutImage}else thumb.removeAttribute('src');$('aboutAltLabel').hidden=!has;$('aboutRemove').hidden=!has}
$('aboutUpload').onchange=async e=>{const file=e.target.files[0];if(!file)return;const status=$('aboutImageStatus');status.textContent='Reading photo…';e.target.disabled=true;try{data.aboutImage=await readPhoto(file);refreshAboutPhoto();update('about');status.textContent='Photo added to desktop and mobile previews.'}catch(err){status.textContent=err.message}finally{e.target.disabled=false;e.target.value=''}};
$('aboutRemove').onclick=()=>{if(!confirm('Remove the artist photo from your draft?'))return;data.aboutImage='';refreshAboutPhoto();update('about');$('aboutImageStatus').textContent='Photo removed.'};
function readPhoto(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Could not read the image.'));reader.onload=()=>{const img=new Image();img.onerror=()=>reject(Error('Try a JPEG, PNG or WebP image.'));img.onload=()=>{const canvas=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',0.86))};img.src=reader.result};reader.readAsDataURL(file)})}
$('itemForm').onsubmit=async e=>{e.preventDefault();const submit=e.submitter;submit.disabled=true;try{const {key,index,old}=editing;const title=$('itemTitle').value.trim();if(!title)throw Error('Please enter a title.');const file=$('itemPhoto').files[0];let image=old?.image||'';if($('removeImage')?.checked)image='';if(file)image=await readPhoto(file);let item={id:old?.id||uid(),title,image};if(key==='artworks'){if(!image)throw Error('Please upload an image.');const categories=[...document.querySelectorAll('input[name=itemCategory]:checked')].map(n=>n.value);const name=cleanSeries($('itemSeries').value);const canonical=data.artworks.find(a=>cleanSeries(a.series).toLocaleLowerCase()===name.toLocaleLowerCase());Object.assign(item,{category:categories[0]||'',categories,series:canonical?cleanSeries(canonical.series):name,displayMode:$('itemDisplayMode').value,matColor:$('itemMatColor').dataset.custom==='yes'?cleanMat($('itemMatColor').value):'',year:$('itemYear').value.trim(),medium:$('itemMedium').value.trim(),description:$('itemDescription').value.trim()})}else Object.assign(item,{body:$('itemBody').value,background:$('pagePalette').dataset.background,textColor:$('pagePalette').dataset.textColor});if(index===null)data[key].push(item);else data[key][index]=item;renderList(key);if(key==='artworks')renderCuration();$('itemDialog').close();update(key==='artworks'?'archive':'page-'+item.id)}catch(err){$('itemError').textContent=err.message}finally{submit.disabled=false}};
function valid(value){if(!value||value.version!==1||!Array.isArray(value.artworks)||!Array.isArray(value.pages)||!value.theme)throw Error('This is not a Marcellamade website data file.');const obj=copy(original);for(const k of Object.keys(original))if(typeof original[k]==='string'&&typeof value[k]==='string')obj[k]=value[k];for(const k of ['paper','ink','green','accent'])if(/^#[0-9a-f]{6}$/i.test(value.theme[k]))obj.theme[k]=value.theme[k];for(const k of Object.keys(optionalColors))if(value.theme[k]===''||/^#[0-9a-f]{6}$/i.test(value.theme[k]))obj.theme[k]=value.theme[k];for(const k of ['galleryDisplay','listingDisplay'])if(['natural','framed'].includes(value.theme[k]))obj.theme[k]=value.theme[k];for(const k of ['heading','body'])if(typeof value.theme[k]==='string')obj.theme[k]=value.theme[k];for(const [k,,min,max,def] of [...sizeControls,...lineControls])if(Number.isFinite(value.theme[k]))obj.theme[k]=Math.max(min,Math.min(max,value.theme[k]));for(const [k] of weightControls)if(['','400','500','600','700','800'].includes(value.theme[k]))obj.theme[k]=value.theme[k];const image=x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(x)?x:'';const str=x=>typeof x==='string'?x:'';obj.filters=Array.isArray(value.filters)?value.filters.filter(f=>f&&typeof f.id==='string'&&typeof f.label==='string'&&f.label.trim()).map(f=>({id:f.id,label:f.label})):copy(defaultFilters);obj.allFilterLabel=typeof value.allFilterLabel==='string'?value.allFilterLabel:'All';obj.aboutImage=image(value.aboutImage);obj.aboutImageAlt=str(value.aboutImageAlt);obj.artworks=value.artworks.filter(x=>x&&str(x.title)&&image(x.image)).map(x=>({id:str(x.id)||uid(),title:str(x.title),image:image(x.image),category:categoriesFor(x).filter(id=>obj.filters.some(f=>f.id===id))[0]||'',categories:categoriesFor(x).filter(id=>obj.filters.some(f=>f.id===id)),year:str(x.year),medium:str(x.medium),description:str(x.description),series:cleanSeries(x.series),matColor:cleanMat(x.matColor),displayMode:['natural','framed'].includes(x.displayMode)?x.displayMode:''}));obj.featuredIds=Array.isArray(value.featuredIds)?[...new Set(value.featuredIds.filter(id=>typeof id==='string'&&obj.artworks.some(a=>a.id===id)))].slice(0,6):null;
obj.collectionSettings=Array.isArray(value.collectionSettings)?value.collectionSettings.filter(c=>c&&typeof c.key==='string').map(c=>({key:c.key.toLocaleLowerCase(),coverId:str(c.coverId),description:str(c.description),background:cleanMat(c.background),textColor:cleanMat(c.textColor)})):[];
obj.archiveLinkLabel=cleanArchiveLabel(obj.archiveLinkLabel);
obj.pages=value.pages.filter(x=>x&&str(x.title)).map(x=>({id:/^[a-zA-Z0-9-]+$/.test(x.id)?x.id:uid(),title:str(x.title),image:image(x.image),body:str(x.body),background:cleanMat(x.background),textColor:cleanMat(x.textColor)}));return obj}
$('export').onclick=()=>{const content='window.MARCELLAMADE_DATA = '+JSON.stringify(data,null,2).replace(/</g,'\\u003c')+';\n';const blob=new Blob([content],{type:'text/javascript'});if(blob.size>24*1024*1024){$('publishStatus').textContent='This file may exceed GitHub’s browser upload limit. Reduce artwork images or use Git to upload.'}else $('publishStatus').textContent='Downloaded. Replace site-data.js in your GitHub repository to publish.';const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download='site-data.js';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)};
$('import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const text=await file.text();const raw=text.trim().replace(/^window\.MARCELLAMADE_DATA\s*=\s*/,'').replace(/;\s*$/,'');const next=valid(JSON.parse(raw));if(!confirm('Replace your current draft with the imported data?'))return;data=next;fill();update();$('publishStatus').textContent='Imported website data.'}catch(err){$('publishStatus').textContent=err.message}finally{e.target.value=''}};
$('reset').onclick=()=>{if(!confirm('Discard your current draft and restore the data that came with the website?'))return;data=copy(original);fill();update();$('publishStatus').textContent='Restored published data.'};
(async()=>{try{db=await openDB();const draft=await dbGet();if(draft)data=valid(draft);else{try{const old=JSON.parse(localStorage.getItem('marcellamade-preview-v1')||'[]');if(Array.isArray(old)&&old.length){data.artworks=valid({...original,artworks:old}).artworks;await dbPut(data)}}catch{}}$('saveStatus').textContent='Draft saved on this device'}catch{$('saveStatus').textContent='Local draft storage unavailable — download your edits'}initialized=true;lastSnapshot=copy(data);refreshHistory();fill();previewReady=true;preview()})();
