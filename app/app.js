'use strict';
(() => {
const D = globalThis.ARAM;
const M = MayhemModel(D);
const {augments:A, items:I, spells:S} = D;
const $ = (selector, parent=document) => parent.querySelector(selector);
const modal = $('#modal'), page=$('#page'), tip=$('#tip');
const ranks = {prismatic:'Kim Cương',gold:'Vàng',silver:'Bạc'};
const bands = {all:'Tất cả',casual:'Giải trí',mid:'Trung bình',high:'Top 5%'};
const styles = {strong:'Kết hợp mạnh',god:'Nổi bật',trap:'Cần cân nhắc',blackTech:'Lối chơi lạ',bug:'Có lỗi',entertainment:'Giải trí'};
const roles= ['Đấu sĩ','Pháp sư','Xạ thủ','Sát thủ','Hỗ trợ','Đỡ đòn'];
const pages={home:['Crosshair','Trợ lý'],ranks:['Trophy','Xếp hạng'],library:['Hexagon','Thư viện lõi'],combos:['Combine','Combo']};
const art = `art/${D.version}`;
const native=window.chrome?.webview;
const mini=location.search.includes('overlay');
const send = message=>native?.postMessage(message);
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (n,size=18, extra='') => `<svg aria-hidden="true" class="ico ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;
const img = (group,id,cls='',alt='')=>`<img draggable="false" alt="${esc(alt)}" class="${cls}" src="${art}/${group}/${id}.${group==='splash'?'jpg':'png'}">`;
const num = n=> Number(n).toLocaleString('vi-VN');
const pct=(v,n=1)=> v==null ? '—' : v>0&&v<0.05 ? '&lt;0,1%' : v.toFixed(n).replace('.',',')+'%';
const date=s=>s.split('-').reverse().join('/');
const chip=(text,cls='')=>`<span class="chip ${cls}">${text}</span>`;
const empty=(s='Không có kết quả phù hợp.')=>`<div class="empty">${icon('Search',22)}${esc(s)}</div>`;
const closeBtn = `<button class="ib close" data-act="close" aria-label="Đóng">${icon('X',20)}</button>`;
const search=(id,placeholder,q='',auto=false)=>`<label class="search">${icon('Search',17)}<input type="search" id="${id}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" value="${esc(q)}" spellcheck="false" autocomplete="off" ${auto?'autofocus':''}></label>`;
const option=(key,label,current)=>`<option value="${esc(key)}" ${current===key?'selected':''}>${esc(label)}</option>`;
const select=(id, items, current, name)=>`<label class="select"><select id="${id}" aria-label="${name}">${Object.entries(items).map(([key,val])=>option(key,val,current)).join('')}</select>${icon('ChevronDown',15)}</label>`;
const link=(href,label)=>`<a target="_blank" rel="noreferrer noopener" href="${esc(href)}">${esc(label)} ${icon('ArrowUpRight',14)}</a>`;
const title=(ico,txt)=>`<h2>${icon(ico,22)}${txt}</h2>`;
const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('vn.'+k))??fallback;}catch{return fallback;}};
const save=(k,v)=>{try{localStorage.setItem('vn.'+k,JSON.stringify(v));}catch{}};
const validHero=id=>M.heroIDs.includes(id)?id:'157';
let band=Object.hasOwn(bands,read('band','all'))?read('band','all'):'all';
let heroId=validHero(read('champion','157')), heroes=M.views[band], hero=heroes[heroId];
let favorites=read('favorites',[]).filter(id=>heroes[id]);
let recent=read('recent',[]).filter(id=>heroes[id]);
let selected=read('compare',[]).filter(id=>A[id]).slice(0,3);
let route='home', popup='', prevDialog=null, noticeTimer, popupWindow, scanBusy=false;
let homeQuery='', rankQuery='', role='', sort='rank', libQuery='', rarity='', tag='', comboQuery='', comboHero='', comboType='';
let dialogRarity='', dialogRole='', expanded={}, compareQuery='', miniTab='prismatic';
let update={kind:'idle', checked:read('checked',''), interval:read('interval','3'), overlay:false, locked:false, keys:true};
let quickHint='', alternatives={}, lastRecognition='', lastSeen=0, lobby=null;
const nth=(row)=> `<span class="ordinal ${row.rank<=3?'top'+row.rank:''}">#${row.rank}</span>`;
const fav=(id)=>`<button class="ib fav ${favorites.includes(id)?'saved':''}" aria-label="${favorites.includes(id)?'Bỏ yêu thích':'Yêu thích'} ${esc(heroes[id].name)}" aria-pressed="${favorites.includes(id)}" data-act="favorite" data-id="${id}">${icon('Star',20)}</button>`;

function toast(msg) {
  clearTimeout(noticeTimer);
  const box=$('#notice');
  (modal.open ? modal : document.body).appendChild(box);
  box.textContent=msg; box.classList.add('visible');
  noticeTimer=setTimeout(()=>box.classList.remove('visible'),2600);
}
function switchHero(id,goHome=true) {
  if (!heroes[id]) return;
  if(id!==heroId) {
    selected=[]; save('compare',[]);
    recent=[id,heroId,...recent.filter(k=>k!==id&&k!==heroId)].slice(0,8);
    save('recent',recent);
  }
  heroId=id; hero=heroes[id]; save('champion',id);
  if(goHome) route='home';
  homeQuery=''; expanded={}; dismiss(); render(); window.scrollTo(0,0);
}
function changeBand(value) {
  if (!Object.hasOwn(bands, value)) return;
  band=value; heroes=M.views[band]; hero=heroes[heroId]; save('band',value); render();
}
function head() {
  if(mini) return `<div class="floatbar"><button class="mini-drag" data-act="drag" aria-label="Kéo cửa sổ"><img src="mark.svg" width="24" alt="">ARAM <b>MAYHEM</b></button>
    <button class="ib" data-act="settings" aria-label="Tuỳ chỉnh">${icon('Settings',16)}</button>
    <button class="ib" data-act="hide" aria-label="Ẩn lớp phủ">${icon('X',18)}</button></div>`;
  return `<div class="wrap top">
    <button class="brand" data-act="route" data-id="home"><img alt="" width="40" height="40" src="mark.svg"> <span>ARAM <b>MAYHEM</b></span></button>
    <nav>${Object.entries(pages).map(([id,[symbol,name]])=>`<button data-act="route" data-id="${id}" ${id===route?'aria-current="page"':''}>${icon(symbol,17)}${name}</button>`).join('')}</nav>
    <div class="controls">
      <button class="patch" data-act="settings" aria-label="Bản ${D.patch} và cập nhật"><i></i>Bản ${D.patch}</button>
      <button class="btn float-btn ${update.overlay?'on':''}" data-act="float" title="${native?'Alt + F8':'Mở cửa sổ nhỏ'}">${icon('PictureInPicture2',18)}<span>${update.overlay?'Ẩn lớp phủ':'Lớp phủ'}</span></button>
      <button class="ib" data-act="settings" aria-label="Cài đặt và nguồn dữ liệu">${icon('Settings',21)}</button>
    </div></div>`;
}
function banner() {
  return `<section class="hero">
    ${img('splash',heroId,'splash')}<div class="veil"></div>
    <div class="hero-info">
      <div class="classline">${icon('Swords',17)} ${hero.roles.map(esc).join('<i></i>')}</div>
      <div class="name"><h1 class="${hero.name.length>11?'long':''}">${esc(hero.name)}</h1>${fav(heroId)}</div>
      <div class="metrics">
        <div><small>Tỉ lệ thắng</small><strong class="mint">${pct(hero.win)}</strong></div>
        <div><small>Tỉ lệ chọn</small><strong>${pct(hero.pick)}</strong></div>
        <div><small>Xếp hạng</small><strong class="rank">${icon('Trophy',20)} #${hero.rank}<em> / ${M.heroIDs.length}</em></strong></div>
        <div class="sample"><small>Số trận</small><strong>${num(hero.games)}</strong></div>
      </div>
    </div>
    <button class="btn primary change" data-act="choose">${icon('Search',18)}Đổi tướng <kbd>/</kbd></button>
    ${band!=='all'?`<button class="band-flag" data-act="settings">Mẫu ${bands[band]} · TQ</button>`:''}
  </section>`;
}
function jewel(tier) {
  const id='gem-'+tier;
  const colors={prismatic:['#92ffff','#bca0ff','#fa82ef'],gold:['#fff7bc','#ffcf5a','#f1932f'],silver:['#fff','#cfdaea','#90a4be']}[tier];
  return `<svg class="gem" width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0.75" y2="1">${colors.map((c,i)=>`<stop offset="${i/2}" stop-color="${c}"/>`).join('')}</linearGradient></defs><g fill="url(#${id})">
  ${tier==='prismatic'?'<path fill-rule="evenodd" d="M16 0 29 8v15L16 32 3 23V8zM16 4 6 10v11l10 7 10-7V10z"/><path d="m16 7 6 9-6 9-6-9zM0 12l5 4-5 4zm32 0-5 4 5 4z"/>':tier==='gold'?'<path fill-rule="evenodd" d="M16 1 29 9v14l-13 8-13-8V9zM16 5 6.5 11v10l9.5 6 9.5-6V11z"/><path d="M16 8 23 12v8l-7 4-7-4v-8z"/>':'<path fill-rule="evenodd" d="m16 1 13 8v14l-13 8-13-8V9zM16 5 6 11v10l10 6 10-6V11z"/><path d="m16 9 6 7-6 7-6-7z"/>'}
  </g></svg>`;
}
function augIcon(id,size='') {
  return `<span class="symbol ${A[id].rarity} ${size}">${img('augments',id)}</span>`;
}
function augRow(id,topRate=0) {
  const a=A[id], p=M.prevalence(hero,id), count=hero.owned[id];
  return `<button class="aug-row ${a.rarity}" data-act="augment" data-id="${id}" data-tip="aug:${id}">
    ${augIcon(id)}
    <span class="row-copy"><b>${esc(a.name)}</b><span class="freq">${p===null?'Chưa có mẫu':pct(p)}
      ${topRate&&p?`<i class="bar"><i style="width:${Math.min(100,100*p/topRate)}%"></i></i>`:''}
    </span></span>${selected.includes(id)?icon('Check',15,'marked'):''}</button>`;
}
function columns() {
  const results=M.searchAugments(homeQuery,'',hero);
  return Object.entries(ranks).map(([tier,label])=>{
    const all=results.filter(id=>A[id].rarity===tier && (homeQuery || hero.owned[id]));
    const shown=expanded[tier]?all:all.slice(0,6);
    return `<section class="tier panel ${tier}"><div class="tier-head">${jewel(tier)}<h3>${label}</h3>
      <span class="count">${all.length}</span></div><div class="tier-body">
      ${shown.map(id=>augRow(id,M.prevalence(hero,all[0]))).join('')||empty('Không tìm thấy lõi')}</div>
      ${all.length>6?`<button class="more" data-act="more" data-id="${tier}">${expanded[tier]?'Thu gọn':'Xem tất cả'} ${icon(expanded[tier]?'ChevronUp':'ChevronDown',16)}</button>`:''}</section>`;
  }).join('');
}
function item(id,small=false) {
  return `<button class="item ${small?'small':''}" aria-label="${esc(I[id].name)}" data-tip="item:${id}" data-act="item" data-id="${id}">${img('items',id)}</button>`;
}
const chain=(ids,small=false)=>ids.map(id=>item(id,small)).join(icon('ChevronRight',16,'arrow'));
const skill=(key)=>{
  const x=hero.skills[key];
  return `<button class="skill" aria-label="${key} · ${esc(x.name)}" data-act="skill" data-tip="skill:${key}" data-id="${key}"><i style="background-image:url('${art}/spells/${x.file}');background-position:-${x.x}px -${x.y}px"></i><b>${key}</b></button>`;
};
const spells=(pair)=>pair.ids.map(k=>`<button class="item small" data-act="sum" data-id="${k}" data-tip="sum:${k}" aria-label="${esc(S[k].name)}">${img('spells',k)}</button>`).join('');
const popularBuild=()=>hero.core.reduce((x,y)=>x.pick>=y.pick?x:y);
function side() {
  const core=popularBuild(), boots=hero.boots.slice(0,2), alt=hero.situational.filter(id=>!core.items.includes(id)).slice(0,5);
  return `<aside class="side">
    <div class="section-h">${title('Swords','Lối lên đồ')}<button class="text-btn" data-act="build">Chi tiết ${icon('ChevronRight',16)}</button></div>
    <div class="build panel">
      <div class="build-section"><h4>Trang bị cốt lõi</h4>
        <div class="line items-line">${chain(core.items)}</div></div>
      <div class="duo build-section"><div><h4>Giày</h4><div class="line">${boots.map(x=>item(x.item,true)).join('')}</div></div>
      <div><h4>Phép bổ trợ</h4><div class="line">${spells(hero.sums[0])}</div></div></div>
      ${alt.length?`<div class="build-section"><h4>Trang bị tình huống</h4><div class="line situational">${alt.map(id=>item(id,true)).join('')}</div></div>`:''}
      <div class="build-section"><h4>Ưu tiên kỹ năng</h4><div class="line skills">${hero.orders[0].max.map(skill).join(icon('ChevronRight',16,'arrow'))}</div></div>
    </div>
  </aside>`;
}
function home() {
  return `${banner()}
    <div class="main-grid">
      <section class="aug-zone">
        <div class="section-h">${title('Layers3','Lõi nâng cấp')}<button class="ib hint" data-act="rates" aria-label="Ý nghĩa tỉ lệ lõi">${icon('Info',16)}</button>
          <div class="actions">${search('quick','Tìm lõi...',homeQuery)}
          <button class="btn compare" data-act="compare">${icon('Scale',18)}So sánh 3 lõi</button></div>
        </div>
        <div id="columns" class="columns">${columns()}</div>
        <p class="info-line">${icon('Info',14)}Tỉ lệ trận ${esc(hero.name)} sở hữu từng lõi khi kết thúc. Nhấn vào lõi để xem hiệu ứng.</p>
      </section>
      ${side()}
    </div>
    ${homeCombos()}`;
}
function homeCombos(){
  const rows=M.searchCombos('',heroId).slice(0,3);
  if(!rows.length) return '';
  return `<section class="related"><div class="section-h">${title('Combine','Combo cho '+esc(hero.name))}
    <button class="text-btn" data-act="related">Xem thêm ${icon('ChevronRight',16)}</button></div>
    <div class="combo-list">${rows.map(comboCard).join('')}</div></section>`;
}

function roleButtons(curr,action) {
  return `<div class="tabs">${['',...roles,'fav'].map(v=>`<button class="${v===curr?'active':''}" data-act="${action}" data-id="${v}">${v==='fav'?icon('Star',15)+'Yêu thích':v||'Tất cả'}</button>`).join('')}</div>`;
}
function collectionHeading(iconName,label,subtitle) {
  return `<div class="collection-head">${title(iconName,label)}<p>${subtitle}</p></div>`;
}
function ranking() {
  return `${collectionHeading('Trophy','Xếp hạng tướng',`${M.heroIDs.length} tướng · Máy chủ Trung Quốc · Chọn một tướng để xem lõi và trang bị.`)}
    <div class="filters">${search('r-query','Tìm tướng...',rankQuery)}
      ${select('sample',bands,band,'Nhóm người chơi')}
      ${select('r-sort',{rank:'Tỉ lệ thắng',pick:'Tỉ lệ chọn',games:'Số trận',name:'Tên A – Z'},sort,'Sắp xếp theo')}</div>
    ${roleButtons(role,'role')}<section class="panel" id="board">${rankRows()}</section>`;
}
function rankRows() {
  const list=M.searchHeroes(rankQuery,role,sort,band,favorites);
  return `<div class="rankline legend"><span>Hạng</span><span>Tướng</span><span>Vai trò</span><span>Thắng</span><span>Chọn</span><span>Số trận</span><span></span></div>
  ${list.map(id=>{
    const h=heroes[id];
    return `<div class="rankline ${heroId===id?'current':''}">${nth(h)}
      <button class="choose-name" data-act="hero" data-id="${id}">${img('portraits',id,'avatar')}${esc(h.name)}</button>
      <div class="roles">${h.roles.join(' · ')}</div>
      <b class="${h.win>=50?'mint':''}">${pct(h.win,2)}</b><span>${pct(h.pick,2)}</span><span>${num(h.games)}</span>${fav(id)}</div>`;
  }).join('')||empty(role==='fav'?'Chưa có tướng yêu thích phù hợp. Nhấn ngôi sao cạnh tên tướng để lưu.':undefined)}`;
}
function library(){
  const tags=Array.from(new Set(Object.values(A).flatMap(a=>a.tags)));
  return `${collectionHeading('Hexagon','Thư viện lõi',`${M.augIDs.length} lõi · Sắp theo tỉ lệ chọn chung của ARAM Mayhem. Chọn một lõi để xem thống kê theo tướng.`)}
    <div class="filters">${search('l-query','Tên tiếng Việt hoặc tiếng Anh...',libQuery)}
      ${select('rarity',{'':'Mọi bậc',...ranks},rarity,'Bậc lõi')}
      ${select('tag',{'':'Mọi hiệu ứng',...Object.fromEntries(tags.map(t=>[t,t]))},tag,'Hiệu ứng')}
      <button data-act="compare" class="btn compare">${icon('Scale')}So sánh 3 lõi</button>
    </div><div id="library" class="library">${libraryRows()}</div>`;
}
function libraryRows() {
  return M.searchAugments(libQuery,rarity,null,tag).map(id=>{
    const a=A[id];
    return `<button data-act="augment" data-id="${id}" class="panel aug-card ${a.rarity}">
    <span class="card-top">${augIcon(id)}<span><b>${esc(a.name)}</b><small>${ranks[a.rarity]} · ${a.tags.join(', ')}</small></span><strong>${pct(a.pick)}</strong></span>
    <span class="desc">${esc(a.description)}</span></button>`;
  }).join('')||empty();
}
function comboCard(c) {
  const h=heroes[c.hero], category=c.tags[0];
  return `<article class="panel combo"><div class="line">
    <button data-act="hero" data-id="${c.hero}" class="choose-name">${img('portraits',c.hero,'avatar')}${esc(h.name)}</button>
    ${chip(styles[category]||'Bộ lõi',category==='trap'||category==='bug'?'warning':'')}</div>
    <div class="combo-icons">${c.ids.map(id=>`<button data-act="augment" data-id="${id}" data-tip="aug:${id}" aria-label="${esc(A[id].name)}">${augIcon(id,'sm')}</button>`).join(icon('Plus',14,'arrow'))}</div>
    <p>${c.ids.map(id=>esc(A[id].name)).join(' + ')}</p>${link(c.url,'Xem nguồn')}</article>`;
}
function combos() {
  const sorted=M.searchHeroes('','','name');
  return `${collectionHeading('Combine','Combo tướng và lõi',`${D.combos.length} gợi ý từ arammayhem.com có đủ lõi trong danh mục hiện tại. Mỗi bộ có thể gồm nhiều lựa chọn thay thế.`)}
    <div class="filters">${search('c-query','Tìm tướng hoặc lõi...',comboQuery)}
      <label class="select"><select aria-label="Tướng" id="c-hero">${option('','Tất cả tướng',comboHero)}${sorted.map(id=>option(id,heroes[id].name,comboHero)).join('')}</select>${icon('ChevronDown',15)}</label>
      ${select('c-type',{'':'Mọi nhóm',multi:'Từ hai lõi',...styles},comboType,'Nhóm combo')}
    </div><div id="combos" class="combo-list">${comboRows()}</div>`;
}
function comboRows() {
  const c=M.searchCombos(comboQuery,comboHero,comboType);
  return c.map(comboCard).join('') || empty('Chưa có combo phù hợp. Thử đổi tướng hoặc nhóm.');
}
function overlay() {
  return `<div class="mini-hero">
    <button class="choose-name" data-act="choose">${img('portraits',heroId,'avatar')}<span>${esc(hero.name)} <small>${pct(hero.win)} thắng · #${hero.rank} · ${bands[band]}</small></span>${icon('ChevronDown',15)}</button>
    <button data-act="build" class="btn">${icon('Sword',16)}Lên đồ</button></div>
    ${lobby?lobbyPanel():''}
    <div class="mini-items">${popularBuild().items.map(id=>item(id,true)).join('')} ${item(hero.boots[0].item,true)}<i></i>${hero.orders[0].max.map(k=>`<b>${k}</b>`).join(icon('ChevronRight',13,'arrow'))}</div>
    <div class="mini-tools"><button class="btn compare" data-act="compare">${icon('Scale',17)}So sánh 3 lõi</button><button class="btn" data-act="upload" title="Chọn ảnh chụp ba thẻ">${icon('ScanLine',17)}Nhập ảnh</button></div>
    <div class="tabs mini-tabs">${Object.entries(ranks).map(([id,name])=>`<button data-act="tier" data-id="${id}" class="${id===miniTab?'active ':''}${id}">${name}</button>`).join('')}</div>
    <div class="mini-list">${M.searchAugments('',miniTab,hero).filter(id=>hero.owned[id]).map(id=>augRow(id)).join('')}</div>
    <div class="mini-footer">${native?'Alt + F8 ẩn · Alt + F9 quét · Alt + F10 khóa chuột':'Tỉ lệ sở hữu cuối trận · Nhấn để xem hiệu ứng'}</div>`;
}
function render(){
  hideTip(); document.body.classList.toggle('mini',mini);
  $('#header').innerHTML=head();
  page.innerHTML=mini?overlay():({home,ranks:ranking,library,combos})[route]();
  $('#footer').innerHTML=mini?'':`<div class="wrap foot"><span>Dữ liệu từ ${link('https://arammayhem.com/data/','arammayhem.com')} và ${link('https://github.com/czgreat/aramhex-data','AramHex')} · Mẫu TQ ${date(D.sample)}</span>
    <button class="text-btn" data-act="settings">Nguồn &amp; cập nhật ${icon('Info',15)}</button></div>
    <div class="wrap riot">ARAM Mayhem VN is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</div>`;
}
function dismiss(){
  hideTip();
  if(modal.open) modal.close();
  popup=''; prevDialog=null;
  document.body.classList.remove('modal-open');
}
function show(kind,label,content,wide=false) {
  hideTip();
  if($('#notice')) document.body.appendChild($('#notice'));
  popup=kind;
  modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="modal-header"><h2 id="dialogTitle">${label}</h2>${closeBtn}</div><div class="modal-content">${content}</div>`;
  if(!modal.open) modal.showModal();
  document.body.classList.add('modal-open');
  $('input[autofocus]',modal)?.focus();
  $('.modal-content',modal).scrollTop=0;
}
function picker() {
  const q=$('#champ-query')?.value||'';
  show('choose','Chọn tướng',`${search('champ-query','Tên tướng hoặc danh hiệu...',q,true)}
    ${roleButtons(dialogRole,'dialog-role')}
    <div id="picker">${pickerRows(q)}</div>`,true);
}
function pickerRows(q='') {
  const list=M.searchHeroes(q,dialogRole,'name',band,favorites);
  const card=id=>`<button class="portrait ${id===heroId?'current':''}" data-act="hero" data-id="${id}" title="${esc(heroes[id].title)} · ${pct(heroes[id].win)}">
    ${img('portraits',id)}<span>${esc(heroes[id].name)}</span></button>`;
  return `${!q&&!dialogRole&&recent.length?`<h4>Gần đây</h4><div class="portrait-grid">${recent.map(card).join('')}</div>`:''}
    <h4>${list.length} tướng</h4><div class="portrait-grid">${list.map(card).join('')||empty(dialogRole==='fav'?'Nhấn ngôi sao bên cạnh tên tướng để lưu.':undefined)}</div>`;
}
function buildDetails() {
  const row=(label,icons,extra='')=>`<div class="build-row"><div><b>${label}</b><small>${extra}</small></div><div class="line">${icons}</div></div>`;
  show('build',`Lối lên đồ · ${esc(hero.name)}`,`
    <h3>Ba trang bị cốt lõi</h3>
    <p class="muted">Mẫu ${hero.allSample?'tất cả người chơi':'top 5%'} của AramHex. Tỉ lệ chọn tính trong các bộ ba hợp lệ.</p>
    ${[...hero.core].sort((a,b)=>b.pick-a.pick).map((x,i)=>row(`Bộ ${i+1} · ${pct(x.pick*100)} chọn`,chain(x.items,true),`${num(x.games)} trận · ${pct(x.win*100)} thắng`)).join('')}
    <h3>Khởi đầu và giày</h3>
    ${hero.start.map(x=>row('Khởi đầu · '+pct(x.pick*100),x.items.map(id=>item(id,true)).join(''))).join('')}
    ${row('Giày',hero.boots.map(x=>item(x.item,true)).join(''))}
    ${hero.destiny.length?row('Vũ Khí Định Mệnh',hero.destiny.map(id=>item(id,true)).join(''),'Tham khảo món huyền thoại đầu tiên'):''}
    <h3>Ưu tiên kỹ năng</h3>
    ${hero.orders.map(x=>row(x.max.join(' › '),x.max.map(skill).join(icon('ChevronRight',14,'arrow')),`${esc(x.style)} · ${pct(x.share*100)} chọn`)).join('')}
    <h3>Phép bổ trợ</h3>${hero.sums.map(x=>row(x.ids.map(id=>esc(S[id].name)).join(' + '),spells(x),`${num(x.games)} trận`)).join('')}`);
}
function explain(key) {
  const [kind,id]=key.split(':');
  if(kind==='aug') {
    const a=A[id];
    return [a.name,`<small class="${a.rarity}">${ranks[a.rarity]} · ${a.tags.join(' / ')}</small><p>${esc(a.description)}</p>`];
  }
  if(kind==='item') {
    const x=I[id];
    return [x.name,`<small class="gold">${num(x.cost)} vàng</small><p>${x.stats.map(esc).join('<br>')}</p>${x.summary?`<p>${esc(x.summary)}</p>`:''}`];
  }
  const x=kind==='sum'?S[id]:hero.skills[id];
  return [x.name,`<p>${esc(x.description)}</p>`];
}
function detail(kind,id){
  if(popup==='build')prevDialog=buildDetails;
  const [name,desc]=explain(kind+':'+id);
  show('detail',esc(name),`<div class="detail">${desc}</div>${prevDialog?'<button class="btn" data-act="back">Quay lại</button>':''}`);
}
function augDetails(id){
  const a=A[id], p=M.prevalence(hero,id);
  const top=M.heroIDs.filter(k=>heroes[k].owned[id]>=3000).sort((a,b)=>M.prevalence(heroes[b],id)-M.prevalence(heroes[a],id)).slice(0,6);
  const links=M.searchCombos('',heroId).filter(c=>c.ids.includes(id));
  show('augment',`${augIcon(id)}${esc(a.name)}`,`<div class="detail">${explain('aug:'+id)[1]}</div>
    <div class="two-info"><div><small>${esc(hero.name)} sở hữu</small><strong>${pct(p,2)}</strong><small>${p===null?'Chưa có dữ liệu':num(hero.owned[id])+' trận'+(hero.owned[id]<3000?' · mẫu nhỏ':'')}</small></div>
      <div><small>Tỉ lệ chọn chung</small><strong>${pct(a.pick,2)}</strong><small>${a.change==null?'Chưa rõ xu hướng':(a.change>0?'+':'')+num(a.change)+' điểm % so với bản trước'}</small></div></div>
    ${id==='3081'&&hero.destiny.length?`<h4>Món đầu tham khảo</h4><div class="line">${hero.destiny.map(id=>item(id)).join('')}</div>`:''}
    <button class="btn primary full" data-act="compare-from" data-id="${id}">${icon('Scale')} ${selected.includes(id)?'Mở so sánh':'Thêm vào so sánh'}</button>
    ${links.length?`<h4>Combo với ${esc(hero.name)}</h4>${links.map(comboCard).join('')}`:''}
    ${top.length?`<h4>Tướng thường sở hữu lõi này</h4><div class="top-heroes">${top.map(k=>`<button class="choose-name" data-act="hero" data-id="${k}">${img('portraits',k,'avatar')}<span>${esc(heroes[k].name)}<small>${pct(M.prevalence(heroes[k],id))}</small></span></button>`).join('')}</div>`:''}
    <p class="muted">Thống kê sở hữu cuối trận theo mẫu ${bands[band].toLowerCase()} của AramHex. Tỉ lệ chọn chung lấy từ arammayhem.com.</p>`);
}

function saveSelections(ids) {
  selected=[...new Set(ids)].filter(k=>A[k]).slice(0,3); save('compare',selected);
  if($('#columns')) $('#columns').innerHTML=columns();
}
function comparison() {
  const result=M.compare(hero,selected);
  const cards=result.map(({id,rate,position,count})=>{
    const a=A[id], matches=M.searchCombos('',heroId).filter(c=>c.ids.includes(id));
    return `<article class="picked ${a.rarity}">
      <button class="ib remove" data-act="remove" data-id="${id}" aria-label="Bỏ ${esc(a.name)}">${icon('X',16)}</button>
      <div class="line">${augIcon(id,'sm')}<b>${esc(a.name)}</b></div>
      <div class="stat">${pct(rate,2)} <small>${position?'#'+position+' nhóm '+ranks[a.rarity]:'Chưa có mẫu'}</small></div>
      ${count>0?`<small>${num(count)} trận${count<3000?' · mẫu nhỏ':''}</small>`:''}
      ${alternatives[id]?.length>1?select('alias-'+id,Object.fromEntries(alternatives[id].map(k=>[k,A[k].name])),id,'Lõi trùng biểu tượng'):''}
      <p>${esc(a.description)}</p>
      ${matches.length?chip(matches.some(c=>c.tags.includes('trap'))?'Có combo cần cân nhắc':matches.length+' combo với '+esc(hero.name)):''}
    </article>`;
  });
  while(cards.length<3) cards.push(`<button class="slot" data-act="focus-query">${icon('Plus',22)}Thêm lõi ${cards.length+1}</button>`);
  show('compare','So sánh lõi · '+esc(hero.name),`<div class="scan-line">
    <button class="btn" data-act="upload">${icon('ImagePlus',16)}Nhập ảnh</button>
    ${native?`<kbd>Alt + F9</kbd>`:''}
    <button class="text-btn" data-act="clear">${icon('RotateCcw',15)}Đặt lại</button></div>
    <p class="muted">${esc(quickHint||'Chọn tối đa ba lõi hoặc dán ảnh bằng Ctrl + V. Tỉ lệ bên dưới tính theo số trận sở hữu lõi khi kết thúc.')}</p>
    <div class="picks">${cards.join('')}</div>
    ${selected.length<3?`<div class="filters small-filters">${search('compare-query','Tìm lõi tiếng Việt hoặc Anh...',compareQuery,!mini)}
      ${select('compare-rarity',{'':'Mọi bậc',...ranks},dialogRarity,'Bậc lõi')}</div><div class="choose-grid" id="compare-list">${compareList()}</div>`:
      `<p class="muted">Hạng sở hữu được tính trong từng bậc lõi của ${esc(hero.name)}. Bạn có thể bỏ một lõi bằng dấu × để đổi lựa chọn.</p>`}`,true);
}
function compareList() {
  return M.searchAugments(compareQuery,dialogRarity,hero).filter(id=>!selected.includes(id)).map(id=>
    `<button data-act="add" data-id="${id}" class="choose-aug">${augIcon(id,'sm')}<b>${esc(A[id].name)}</b>${icon('Plus',15)}</button>`).join('')||empty();
}
function rates() {
  show('rates','Cách đọc thống kê',`<div class="help"><p>Với ${esc(hero.name)}, mỗi tỉ lệ là số trận tướng giữ lõi đó lúc kết thúc chia cho ${num(hero.games)} trận của tướng trong mẫu ${bands[band].toLowerCase()}. Một người chơi có thể sở hữu nhiều lõi.</p>
    <p>Thanh màu so với lõi phổ biến nhất trong cùng cột. Thứ hạng phản ánh độ phổ biến, không cho biết xác suất thắng khi chọn lõi.</p>
    <p>Tỉ lệ thắng và xếp hạng tướng lấy từ AramHex ở máy chủ Trung Quốc. Tỉ lệ chọn tướng và tỉ lệ chọn chung ở Thư viện lõi lấy từ arammayhem.com theo mẫu riêng.</p>
    <button class="btn" data-act="settings">Cài đặt và nguồn dữ liệu</button></div>`);
}
function updateStatus() {
  const texts={idle:'Sẵn sàng',running:'Đang kiểm tra dữ liệu…',latest:'Dữ liệu đã mới nhất',new:'Đã cập nhật dữ liệu',wait:'Đang chờ hai nguồn cùng phiên bản',error:'Cập nhật chưa thành công. Đang giữ dữ liệu cũ.'};
  return `<small>${texts[update.kind]||''}${update.checked?' · '+esc(update.checked):''}</small>`;
}
function preferences() {
  return `<div class="prefs">
    <h3>Thống kê và lớp phủ</h3>
    <div class="setting"><b>Nhóm người chơi</b>${select('band',bands,band,'Nhóm người chơi')}</div>
    <p class="muted">Nhóm do AramHex ước tính trên máy chủ Trung Quốc, áp dụng cho tỉ lệ thắng và hạng tướng, số trận, phép bổ trợ và mức độ sở hữu lõi.</p>
    ${native?`<div class="setting"><b>Tự nhận diện trong LoL</b>${select('auto',{'0':'Tắt','1':'Bật'},update.detect?'1':'0','Tự nhận diện')}</div>
      <p class="muted">Khi bật, ứng dụng định kỳ nhận diện ảnh cửa sổ LoL đang ở phía trước để hiển thị tướng và ba lõi. Bạn vẫn có thể sửa kết quả bằng tay.</p>
      <div class="setting">Bật hoặc ẩn lớp phủ <kbd>Alt + F8</kbd></div>
      <div class="setting">Quét ba lõi trên màn hình <kbd>Alt + F9</kbd></div>
      <div class="setting">Bật hoặc tắt chế độ nhấp xuyên <kbd>Alt + F10</kbd></div>
      <div class="setting"><b>Độ đậm lớp phủ</b>${select('opacity',{'100':'100%','95':'95%','85':'85%','75':'75%','65':'65%'},String(update.opacity||95),'Độ đậm')}</div>
      <p class="muted">Chọn chế độ cửa sổ hoặc không viền trong Liên Minh. Kéo thanh tiêu đề để di chuyển. Khi nhấp xuyên, mọi thao tác chuột sẽ chuyển xuống trò chơi.</p>
      ${!update.keys?'<p class="alert">Có phím tắt đang được ứng dụng khác dùng. Hãy kiểm tra phím tắt rồi mở lại.</p>':''}`:'<p class="muted">Mở ARAM-Mayhem-VN.exe để dùng lớp phủ luôn nổi, phím tắt toàn hệ thống và kiểm tra cập nhật tự động.</p>'}
    <h3>Bản ${D.patch} · Dữ liệu ${date(D.updated)}</h3>
    ${native?'<p class="muted">Kiểm tra dữ liệu và phiên bản ứng dụng lúc khởi động, sau đó theo lịch bên dưới. Bản ứng dụng mới được áp dụng khi mở lại.</p>':''}
    ${update.releaseFailed?'<p class="muted">Chưa kiểm tra được bản phần mềm trên GitHub. Cập nhật dữ liệu vẫn hoạt động riêng.</p>':''}
    ${update.available?'<p class="muted">Đã tải v'+esc(update.available)+'. Mở lại để áp dụng.</p>':''}
    ${native?`<div class="setting">Tự kiểm tra ${select('interval',{'1':'Mỗi giờ','3':'Mỗi 3 giờ','6':'Mỗi 6 giờ','12':'Mỗi 12 giờ','24':'Mỗi ngày','0':'Chỉ thủ công'},String(update.interval),'Lịch kiểm tra')}</div>
    <div class="setting" id="status">${updateStatus()}<button class="btn" data-act="update" ${update.kind==='running'?'disabled':''}>${icon('RefreshCw',15)}Kiểm tra ngay</button></div>`:''}
    <p class="muted">${M.heroIDs.length} tướng · ${M.augIDs.length} lõi · ${D.combos.length} combo · ${num(D.matches)} trận trong mẫu TQ.</p>
    <h3>Nguồn và giấy phép</h3>
    <p>Dữ liệu từ ${link('https://arammayhem.com/data/','arammayhem.com')} (${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}). Đã lọc các combo và bổ sung tên tiếng Việt.</p>
    <p>Thống kê máy chủ Trung Quốc đến ${date(D.sample)} từ ${link('https://github.com/czgreat/aramhex-data','czgreat/aramhex-data')} (${link('https://creativecommons.org/licenses/by-nc/4.0/','CC BY-NC 4.0')}). Dùng cho mục đích phi thương mại. Số lượt sở hữu đã được quy đổi thành phần trăm.</p>
    <p>Tham khảo ${link('https://aramhex.com/','AramHex')} và ${link('https://github.com/czgreat/aramhex','mã nguồn MIT')} cho giày, đồ khởi đầu, kỹ năng. Hình ảnh và dữ liệu tiếng Việt © Riot Games qua Data Dragon ${D.version} và ${link('https://www.communitydragon.org/','CommunityDragon')}. Một số mô tả đã rút gọn.</p>
    <p class="muted">Công cụ độc lập, không được Riot Games bảo trợ. Ảnh quét chỉ được xử lý tạm thời trên thiết bị.</p>
  </div>`;
}
function settings() { show('settings','Cài đặt & dữ liệu',preferences()); }
function showTip(el) {
  if(!el||window.matchMedia('(hover: none)').matches) return;
  const [name,desc]=explain(el.dataset.tip);
  (modal.open?modal:document.body).appendChild(tip);
  tip.innerHTML=`<b>${esc(name)}</b>${desc}`;
  tip.hidden=false;
  const rect=el.getBoundingClientRect(),bounds=modal.open?modal.getBoundingClientRect():{left:0,top:0};
  const x=Math.max(7,Math.min(innerWidth-tip.offsetWidth-7,rect.left+rect.width/2-tip.offsetWidth/2));
  const y=rect.top-tip.offsetHeight-10>5 ? rect.top-tip.offsetHeight-10 : Math.min(innerHeight-tip.offsetHeight-5,rect.bottom+10);
  tip.style.left=x+'px';tip.style.top=y+'px';
}
function hideTip(){ tip.hidden=true; if(tip.parentElement===modal)document.body.appendChild(tip); }
function goTo(p) {
  route=p; dismiss(); render(); window.scrollTo(0,0);
}
async function scanImage(source) {
  if(scanBusy) return;
  saveSelections([]);alternatives={};
  scanBusy=true; quickHint='Đang nhận diện biểu tượng trên thiết bị…'; comparison();
  try {
    const result=await MayhemScanner.recognize(source,hero);
    if(!result.length) throw Error('Không nhận ra ba thẻ. Thử cắt sát cả ba thẻ hoặc nhập tên lõi.');
    alternatives=result.alternatives||{};
    saveSelections(result);
    quickHint=Object.keys(alternatives).length?'Có lõi dùng chung biểu tượng. Hãy chọn đúng tên trong danh sách.':`Nhận được ${selected.length}/3 biểu tượng. Kiểm tra lại tên lõi trên màn hình. Tỉ lệ là số trận sở hữu cuối trận.`;
  }catch(e) {
    quickHint=e.message?.startsWith('Không')?e.message:'Không đọc được ảnh. Hãy thử ảnh khác hoặc nhập tên lõi.';
  }finally{
    scanBusy=false; if(popup==='compare') comparison();
  }
}
function lobbyPanel(){
  const row=(name,ids)=>!ids.length?'':`<div class="bench-row"><small>${name}</small><div>${ids.map(id=>`<button data-act="hero" data-id="${id}" title="${esc(heroes[id].name)}">${img('portraits',id)}<small>${pct(heroes[id].win)}</small></button>`).join('')}</div></div>`;
  return row('Đồng đội',lobby.team)+row('Có thể chọn',lobby.bench);
}
async function processScene(msg){
  if(scanBusy)return;
  scanBusy=true;
  try{
    if(msg.scene==='lobby'){
      const info=await MayhemScanner.champions(msg.value);
      if(info.team.length+info.bench.length<2){
        if(!msg.automatic)toast('Không nhận ra tướng. Nhấn vào tên tướng để chọn.');
        send('miss');return;
      }
      const code=JSON.stringify([info.team,info.bench,info.mine]);
      if(lastRecognition!==code){
        lobby=info;lastRecognition=code;
        if(info.mine&&info.mine!==heroId&&(!popup||popup==='compare'))switchHero(info.mine);
        else render();
      }
      send('found');
    }else{
      const ids=await MayhemScanner.recognize(msg.value,hero,true);
      if(ids.length<2){send('miss');return;}
      const code=ids.join('-');
      if(code!==lastRecognition||Date.now()-lastSeen>9000){
        if(popup&&popup!=='compare')return;
        lobby=null;lastRecognition=code;
        alternatives=ids.alternatives||{};
        quickHint=Object.keys(alternatives).length?'Trùng biểu tượng. Chọn đúng tên theo thẻ trong game.':'Tỉ lệ sở hữu cuối trận. Kiểm tra tên trước khi chọn.';
        saveSelections(ids);render();comparison();
      }
      lastSeen=Date.now();send('found');
    }
  }catch{send('miss');}finally{scanBusy=false;}
}
function floatWindow(){
  if(native) {send('toggle');return;}
  if (popupWindow&&!popupWindow.closed) {popupWindow.close();return;}
  popupWindow=window.open('index.html?overlay','aramFloat','width=392,height=610,popup');
  if(!popupWindow) toast('Trình duyệt đang chặn cửa sổ nhỏ.');
}

const actions={
  route:goTo, close:dismiss, float:floatWindow, rates, settings, build:buildDetails,
  hide:()=>native?send('hide'):window.close(),
  drag:()=>{},back:()=>{const fn=prevDialog;prevDialog=null;fn?.();},
  choose:()=>{dialogRole='';picker();},
  hero:id=>switchHero(id),
  favorite:id=>{
    const added=!favorites.includes(id);
    favorites=added?[...favorites,id]:favorites.filter(k=>k!==id);
    save('favorites',favorites);render();toast(added?'Đã lưu '+heroes[id].name:'Đã bỏ khỏi yêu thích');
  },
  more:id=>{
    expanded[id]=!expanded[id];$('#columns').innerHTML=columns();
    if(!expanded[id])$('.tier.'+id).scrollIntoView({block:'nearest'});
  },
  related:()=>{comboQuery='';comboHero=heroId;comboType='';goTo('combos');},
  role:id=>{role=id;render();},
  'dialog-role':id=>{dialogRole=id;picker();},
  tier:id=>{miniTab=id;render();},
  augment:augDetails, item:id=>detail('item',id), skill:id=>detail('skill',id),sum:id=>detail('sum',id),
  compare:()=>{compareQuery='';dialogRarity='';quickHint='';comparison();},
  'compare-from':id=>{if(!selected.includes(id)) saveSelections([...selected.slice(0,2),id]);actions.compare();},
  add:id=>{saveSelections([...selected,id]);compareQuery='';quickHint='';comparison();},
  remove:id=>{saveSelections(selected.filter(k=>k!==id));quickHint='';comparison();},
  clear:()=>{alternatives={};saveSelections([]);actions.compare();},
  'focus-query':()=>$('#compare-query')?.focus(),
  upload:()=>$('#upload').click(),
  scan:()=>{if(native)send('scan');else actions.upload();},
  update:()=>send('update')
};
document.addEventListener('click',event=>{
  if(event.target===modal) {
    const r=modal.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dismiss();
    return;
  }
  const btn=event.target.closest('[data-act]');
  if(btn){hideTip();actions[btn.dataset.act]?.(btn.dataset.id);}
});
document.addEventListener('mousedown',e=>{if(e.button===0&&e.target.closest('.mini-drag'))send('drag');});
document.addEventListener('input',e=>{
  const v=e.target.value;
  switch(e.target.id){
    case 'quick':homeQuery=v;expanded={};$('#columns').innerHTML=columns();break;
    case 'r-query':rankQuery=v;$('#board').innerHTML=rankRows();break;
    case 'l-query':libQuery=v;$('#library').innerHTML=libraryRows();break;
    case 'c-query':comboQuery=v;$('#combos').innerHTML=comboRows();break;
    case 'champ-query':$('#picker').innerHTML=pickerRows(v);break;
    case 'compare-query':compareQuery=v;$('#compare-list').innerHTML=compareList();break;
  }
});
document.addEventListener('change',e=>{
  const v=e.target.value;
  if(e.target.id.startsWith('alias-')){
    const old=e.target.id.slice(6);
    if(selected.includes(v)){e.target.value=old;toast('Lõi này đã có trong danh sách.');return;}
    alternatives[v]=alternatives[old];saveSelections(selected.map(id=>id===old?v:id));comparison();return;
  }
  switch(e.target.id){
    case 'auto':send('auto:'+v);break;
    case 'sample':case 'band':changeBand(v);break;
    case 'r-sort':sort=v;$('#board').innerHTML=rankRows();break;
    case 'rarity':rarity=v;$('#library').innerHTML=libraryRows();break;
    case 'tag':tag=v;$('#library').innerHTML=libraryRows();break;
    case 'c-hero':comboHero=v;$('#combos').innerHTML=comboRows();break;
    case 'c-type':comboType=v;$('#combos').innerHTML=comboRows();break;
    case 'compare-rarity':dialogRarity=v;$('#compare-list').innerHTML=compareList();break;
    case 'interval':update.interval=v;save('interval',v);send('interval:'+v);break;
    case 'opacity':update.opacity=v;send('opacity:'+v);break;
    case 'upload':if(e.target.files[0])scanImage(e.target.files[0]);e.target.value='';break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Enter'){
    const target={'champ-query':'#picker .portrait','compare-query':'#compare-list .choose-aug',quick:'#columns .aug-row',
      'l-query':'#library .aug-card','r-query':'#board .choose-name'}[e.target.id];
    if(target){e.preventDefault();$(target)?.click();} return;
  }
  if(e.target.matches('input,select')||modal.open)return;
  if(e.key==='/'){e.preventDefault();actions.choose();}
  if(e.key.toLowerCase()==='c')actions.compare();
  if(mini&&e.key==='Escape')actions.hide();
});
modal.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
document.addEventListener('mouseover',e=>{const el=e.target.closest('[data-tip]');if(el&&!el.contains(e.relatedTarget))showTip(el);});
document.addEventListener('mouseout',e=>{const el=e.target.closest('[data-tip]');if(el&&!el.contains(e.relatedTarget))hideTip();});
document.addEventListener('scroll',hideTip,true);
window.addEventListener('blur',hideTip);
window.addEventListener('paste',e=>{
  const image=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));
  if(image){e.preventDefault();scanImage(image);}
});
window.addEventListener('storage',e=>{
  if(!['vn.champion','vn.band','vn.favorites','vn.compare','vn.recent'].includes(e.key))return;
  heroId=validHero(read('champion','157'));band=read('band','all');
  heroes=M.views[band];hero=heroes[heroId];
  favorites=read('favorites',[]);selected=read('compare',[]).filter(k=>A[k]);recent=read('recent',[]);
  if(e.key==='vn.champion')dismiss();else if(popup==='compare')comparison();
  render();
});
native?.addEventListener('message',e=>{
  const msg=e.data;
  if(msg.type==='state'){
    update={...update,...msg};
    if(msg.checked)save('checked',msg.checked);
    $('#header').innerHTML=head();
    if(popup==='settings'){
      const panel=$('.modal-content');
      const y=panel.scrollTop; panel.innerHTML=preferences();panel.scrollTop=y;
    }
    if(mini&&msg.locked!==undefined){
      document.body.classList.toggle('locked',msg.locked);
      if($('.mini-footer'))$('.mini-footer').textContent=msg.locked?'Đang nhấp xuyên · Alt + F10 để thao tác':'Alt + F8 ẩn · Alt + F9 quét · Alt + F10 nhấp xuyên';
    }
  }
  if(msg.type==='capture') {
    if(msg.scene==='lobby'||msg.automatic) processScene(msg);
    else {lobby=null;scanImage(msg.value);}
  }
  if(msg.type==='reset'){lastRecognition='';lobby=null;if(popup==='compare')dismiss();render();}
  if(msg.type==='toast')toast(msg.text);
  if(msg.type==='updated')location.reload();
});
render();send('ready');
})();
