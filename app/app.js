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
const journal=MayhemHistory(D,localStorage);
let watchingHistory=false;
const pages={home:['Crosshair','Trợ lý'],ranks:['Trophy','Xếp hạng'],library:['Hexagon','Thư viện lõi'],combos:['Combine','Combo'],history:['History','Lịch sử']};
const art = `art/${D.version}`;
const native=window.chrome?.webview;
const mini=location.search.includes('overlay');
const send = message=>native?.postMessage(message);
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (n,size=18, extra='') => `<svg aria-hidden="true" class="ico ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;
const img = (group,id,cls='',alt='')=>`<img draggable="false" alt="${esc(alt)}" class="${cls}" src="${art}/${group}/${id}.${group==='splash'?'jpg':'png'}">`;
const numbers=new Intl.NumberFormat('vi-VN');
const num=n=>numbers.format(n);
const pct=(v,n=1)=> v==null ? '—' : v>0&&v<0.05 ? '&lt;0,1%' : v.toFixed(n).replace('.',',')+'%';
const orders={win:'Tỉ lệ thắng',score:'Δ hiệu chỉnh',games:'Số trận'};
const libOrders={win:'Tỉ lệ thắng',games:'Số trận / lượt',pick:'Tỉ lệ chọn chung',change:'Biến động bản'};
const grade=h=>`<span class="grade grade-${M.grade(h.rank)}" title="Bậc tướng theo thứ hạng">${M.grade(h.rank)}</span>`;
const augTier=r=>{
  const g=M.augGrade(r);
  return g?`<span class="grade mini-grade grade-${g}" title="Bậc lõi trong cùng độ hiếm">${g}</span>`:'';
};
const delta=(v,n=1)=>{
  if(v==null) return '';
  const x=Number(v.toFixed(n));
  return `<span class="delta ${x>0?'gain':x<0?'loss':''}" title="Chênh lệch theo điểm phần trăm">${x>0?'+':''}${x.toFixed(n).replace('.',',')} pp</span>`;
};
const gamesLabel=r=>r.fallback?`Tất cả · ${num(r.allCount)} trận`:r.count?num(r.count)+' trận':'Chưa có mẫu';
const fmtTime=sec=>{
  const s=Math.max(0,Math.floor(sec||0));
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
};
const spellOrder=pair=>M.orderSpells(pair.ids,flashSlot);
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
let selected=read('compare',[]).filter(id=>A[id]).slice(0,4);
let held=read('held',[]).filter(id=>A[id]).slice(0,4);
const uiDefaults={badge:'quick',bench:'full',favoriteSound:false,contrast:false};
let ui={...uiDefaults,...read('ui',{})};
function setUI(key,value){
  ui[key]=value;save('ui',ui);
  if(handState)sendLabels(handState.ids,handState.frame,handState.fraction);
  render();
}
let flashSlot=read('flash','F')==='D'?'D':'F';
let route='home', popup='', prevDialog=null, noticeTimer, popupWindow, scanBusy=false;
let homeQuery='', rankQuery='', role='', sort=read('sort','rank'), libQuery='', rarity='', tag='', comboQuery='', comboHero='', comboType='';
let order=Object.hasOwn(orders,read('order','win'))?read('order','win'):'win', libraryScope='all';
let libSort=Object.hasOwn(libOrders,read('libSort','win'))?read('libSort','win'):'win';
let libMin=Number(read('libMin',0))||0, libPos=!!read('libPos',false);
let dialogRarity='', dialogRole='', expanded={}, compareQuery='', miniTab=Object.hasOwn({...ranks,ability:''},read('miniTab','prismatic'))?read('miniTab','prismatic'):'prismatic';
let update={kind:'idle', checked:read('checked',''), interval:read('interval','3'), overlay:false, locked:false, keys:true, badKeys:[],
  shortcuts:[8,9,10],lcuEnabled:true, lcuConnected:false, liveConnected:false, autoHide:true, minimizeToTray:false, overlaySize:'md', overlayCorner:'tr',
  autoSpells:false, flashSlot:'F', debug:false, phase:'', gameTime:0, gameMode:''};
let quickHint='', alternatives={}, lastRecognition='', lastSeen=0, lobby=null, liveData=null, lastLiveTick=0, lastAutoSpellHero='';
let liveTimer=null;
const hotkey=i=>'Alt + F'+update.shortcuts[i];
const keyHints=()=>hotkey(0)+' ẩn · '+hotkey(1)+' quét · '+hotkey(2)+' nhấp xuyên';
const keyChoices=Object.fromEntries([5,6,7,8,9,10,11].map(key=>[key,'Alt + F'+key]));
const nth=(row)=> `<span class="ordinal ${row.rank<=3?'top'+row.rank:''}">#${row.rank}</span>`;
const fav=(id)=>`<button class="ib fav ${favorites.includes(id)?'saved':''}" aria-label="${favorites.includes(id)?'Bỏ yêu thích':'Yêu thích'} ${esc(heroes[id].name)}" aria-pressed="${favorites.includes(id)}" data-act="favorite" data-id="${id}">${icon('Star',20)}</button>`;

function toast(msg) {
  clearTimeout(noticeTimer);
  const box=$('#notice');
  (modal.open ? modal : document.body).appendChild(box);
  box.textContent=msg; box.classList.add('visible');
  noticeTimer=setTimeout(()=>box.classList.remove('visible'),2600);
}
function switchHero(id,goHome=true,keepHeld=false) {
  if (!heroes[id]) return;
  if(id!==heroId) {
    clearHand();unresolved.clear();buildSet=rememberedSet(id);recentHand=null;selected=[];save('compare',[]);
    if(!keepHeld){held=[]; save('held',[]);}
    recent=[id,heroId,...recent.filter(k=>k!==id&&k!==heroId)].slice(0,8);
    save('recent',recent);
  }
  heroId=id; hero=heroes[id]; save('champion',id);
  if(goHome) route='home';
  homeQuery=''; expanded={}; dismiss(); render(); window.scrollTo(0,0);
}
function toggleHeld(id) {
  if(!A[id]) return;
  if(held.includes(id)) held=held.filter(k=>k!==id);
  else if(held.length<4) held=[...held,id];
  else {toast('Đã đánh dấu đủ 4 lõi. Bỏ bớt một lõi để thêm.');return;}
  save('held',held);
  if(popup==='augment') augDetails(id);
  else if(popup==='compare') comparison();
  render();
}
function phasePill() {
  if(!native) return '';
  if(update.liveConnected) return `<button class="live-pill on" data-act="settings" title="Đang nhận dữ liệu Live Client Data"><i></i>Trong trận · ${fmtTime(liveData?.gameTime||update.gameTime)}</button>`;
  if(update.phase==='ChampSelect') return `<button class="live-pill select-phase" data-act="settings" title="Đã kết nối sảnh chọn tướng LCU"><i></i>Chọn tướng</button>`;
  if(update.lcuConnected) return `<button class="live-pill idle" data-act="settings" title="Đã kết nối League Client"><i></i>LCU sẵn sàng</button>`;
  return '';
}
function changeBand(value) {
  if (!Object.hasOwn(bands, value)) return;
  if(band!==value)clearHand();
  band=value; heroes=M.views[band]; hero=heroes[heroId]; save('band',value); render();
}
function head() {
  if(mini) return `<div class="floatbar"><button class="mini-drag" data-act="drag" aria-label="Kéo cửa sổ"><img src="mark.svg" width="24" alt="">ARAM <b>MAYHEM</b></button>
    ${select('sample',bands,band,'Nhóm người chơi')}
    <button class="ib" data-act="opacity-cycle" title="Đổi nền trong suốt">${icon('Contrast',15)}</button>
    <button class="ib" data-act="settings" aria-label="Tuỳ chỉnh">${icon('Settings',16)}</button>
    <button class="ib" data-act="hide" aria-label="Ẩn lớp phủ">${icon('X',18)}</button></div>`;
  return `<div class="wrap top">
    <button class="brand" data-act="route" data-id="home"><img alt="" width="40" height="40" src="mark.svg"> <span>ARAM <b>MAYHEM</b></span></button>
    <nav>${Object.entries(pages).map(([id,[symbol,name]])=>`<button data-act="route" data-id="${id}" ${id===route?'aria-current="page"':''}>${icon(symbol,17)}${name}</button>`).join('')}</nav>
    <div class="controls">
      ${phasePill()}
      ${native?`<button class="patch fast-toggle" aria-pressed="${!!update.detect}" data-act="quick-scan" title="Tự quét thẻ khi LoL ở phía trước"><i></i>${update.detect?'Đang tự quét':'Bật tự quét'}</button>`:
        `<button class="patch" data-act="settings" aria-label="Bản ${D.patch} và cập nhật"><i></i>Bản ${D.patch}</button>`}
      <button class="btn float-btn ${update.overlay?'on':''}" data-act="float" title="${native?hotkey(0):'Mở cửa sổ nhỏ'}">${icon('PictureInPicture2',18)}<span>${update.overlay?'Ẩn lớp phủ':'Lớp phủ'}</span></button>
      <button class="ib" data-act="settings" aria-label="Cài đặt và nguồn dữ liệu">${icon('Settings',21)}</button>
    </div></div>`;
}
function banner() {
  return `<section class="hero">
    ${img('splash',heroId,'splash')}<div class="veil"></div>
    <div class="hero-info">
      <div class="classline">${icon('Swords',17)} ${hero.roles.map(esc).join('<i></i>')} ${grade(hero)}</div>
      <div class="name"><h1 class="${hero.name.length>11?'long':''}">${esc(hero.name)}</h1>${fav(heroId)}</div>
      <div class="metrics">
        <div><small>Tỉ lệ thắng</small><strong class="mint">${pct(hero.win)}</strong></div>
        <div title="Số lượt chơi tướng trên tổng lượt chơi của mọi tướng trong mẫu"><small>Tỉ lệ chọn</small><strong>${pct(hero.pick,2)}</strong></div>
        <div><small>Xếp hạng</small><strong class="rank">${icon('Trophy',20)} #${hero.rank}<em> / ${M.heroIDs.length}</em></strong></div>
        <div class="sample" title="${num(hero.wins)} trận thắng"><small>Số trận</small><strong>${num(hero.games)}</strong></div>
      </div>
    </div>
    <button class="btn primary change" data-act="choose">${icon('Search',18)}Đổi tướng <kbd>/</kbd></button>
    <div class="band-flag">TQ ${select('sample',bands,band,'Nhóm người chơi')}</div>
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
function augRow(id) {
  const a=A[id], r=M.stats(hero,id), isHeld=held.includes(id);
  return `<button class="aug-row ${a.rarity} ${isHeld?'held-row':''}" data-act="augment" data-id="${id}" data-tip="aug:${id}">
    ${augIcon(id)}
    <span class="row-copy"><b>${a.slot?esc(a.slot)+' · ':''}${esc(a.name)}${isHeld?' <span class="held-dot" title="Đã cầm trong trận">✓</span>':''}</b>
      <span class="freq">${r.position?augTier(r):'<b>Chưa có mẫu cho tướng</b>'}${r.position?`<b>#${r.position}</b> · `:''}<span class="${r.count&&r.count<3000?'low':''}">${r.position?gamesLabel(r):''}</span>${selected.includes(id)?icon('Check',13,'marked'):''}</span>
    </span>
    <span class="rate"><strong>${pct(r.rate)}</strong>${delta(order==='score'?r.score:r.delta)}</span></button>`;
}
function columns() {
  const results=M.searchAugments(homeQuery,'',hero,'',order);
  return Object.entries(ranks).map(([tier,label])=>{
    const all=results.filter(id=>A[id].rarity===tier && (homeQuery || hero.augStats[id]));
    const shown=expanded[tier]?all:all.slice(0,6);
    return `<section class="tier panel ${tier}"><div class="tier-head">${jewel(tier)}<h3>${label}</h3>
      <span class="count">${all.length}</span><small>Thắng</small></div><div class="tier-body">
      ${shown.map(augRow).join('')||empty('Không tìm thấy lõi')}</div>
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
const spells=(pair)=>spellOrder(pair).map(k=>`<button class="item small" data-act="sum" data-id="${k}" data-tip="sum:${k}" aria-label="${esc(S[k].name)}">${img('spells',k)}</button>`).join('');
const buildRates=x=>`<b class="mint">${pct(x.win*100)} thắng</b> · ${pct(x.pick*100)} chọn${x.games?' · '+num(x.games)+' trận':''}`;
function enemyBar() {
  const list=liveData?.enemies;
  if(!list?.length) return '';
  const info=M.analyzeEnemies(list,hero);
  if(!info.tags.length&&!info.suggested.length) return '';
  return `<div class="build-section counter-box"><h4>Khắc chế đội địch</h4>
    <div class="counter-tags">${info.tags.map(t=>chip(esc(t.label),t.kind==='gw'?'warning':'')).join('')}</div>
    ${info.suggested.length?`<div class="line situational counter-items">${info.suggested.map(s=>`<div class="counter-item">${item(s.id,true)}<small>${esc(s.reason)}</small></div>`).join('')}</div>`:''}</div>`;
}
function inhibStrip() {
  const active=(liveData?.inhibitors||[]).filter(x=>x.remaining>0);
  if(!active.length) return '';
  return `<div class="inhib-strip">${active.map(x=>`<span class="inhib ${x.team}">${x.team==='ally'?'Nhà lính ta':'Nhà lính địch'}: <b>${fmtTime(x.remaining)}</b></span>`).join('')}</div>`;
}
function heldStrip() {
  const mc=M.matchCombos(heroId,held);
  if(!held.length&&!mc.complete.length) return '';
  return `<div class="held-strip">
    <div class="held-head"><span>Đang cầm (${held.length}/4)</span>
      <button class="text-btn" data-act="clear-held">Xóa</button></div>
    <div class="held-chips">${held.map(id=>`<button class="held-chip ${A[id].rarity}" data-act="toggle-held" data-id="${id}" title="Bỏ đánh dấu ${esc(A[id].name)}">${augIcon(id,'xs')}<span>${esc(A[id].name)}</span>${icon('X',12)}</button>`).join('')}</div>
    ${mc.complete.length?`<div class="held-combo good">Đủ combo: ${mc.complete.slice(0,2).map(c=>c.ids.map(id=>esc(A[id].name)).join(' + ')).join(' · ')}</div>`:''}
    ${mc.almost.length?`<div class="held-combo">Thiếu 1 lõi: ${mc.almost.slice(0,2).map(x=>`<b>${esc(A[x.missingId].name)}</b>`).join(' · ')}</div>`:''}
  </div>`;
}
function side() {
  const core=hero.core[0], boots=hero.boots.slice(0,2), alt=hero.situational.filter(id=>!core.items.includes(id)).slice(0,5);
  return `<aside class="side">
    <div class="section-h">${title('Swords','Lối lên đồ')}<button class="text-btn" data-act="build">Chi tiết ${icon('ChevronRight',16)}</button></div>
    <div class="build panel">
      <div class="build-section"><h4>Trang bị cốt lõi</h4>
        <div class="line items-line">${chain(core.items)}</div><small class="build-stat">${buildRates(core)}</small></div>
      <div class="duo build-section"><div><h4>Giày</h4><div class="line">${boots.map(x=>item(x.item,true)).join('')}</div><small class="build-stat">${boots.map(x=>pct(x.win*100)).join(' · ')}</small></div>
      <div><h4>Phép bổ trợ <small>(${flashSlot})</small></h4><div class="line">${spells(hero.sums[0])}</div><small class="build-stat">${pct(hero.sums[0].win*100)} thắng</small></div></div>
      ${enemyBar()}
      ${alt.length?`<div class="build-section"><h4>Trang bị tình huống</h4><div class="line situational">${alt.map(id=>item(id,true)).join('')}</div></div>`:''}
      <div class="build-section"><h4>Ưu tiên kỹ năng <small>${pct(hero.orders[0].share*100)} chọn</small></h4><div class="line skills">${hero.orders[0].max.map(skill).join(icon('ChevronRight',16,'arrow'))}</div></div>
      ${native?`<div class="build-section build-actions">
        ${update.phase==='ChampSelect'&&update.lcuConnected?`<button class="btn" data-act="apply-spells">${icon('Sparkles',15)}Đặt phép</button>`:''}
        <button class="btn" data-act="export-items">${icon('Download',15)}Xuất Item Set</button>
      </div>`:''}
    </div>
  </aside>`;
}
function home() {
  return `${banner()}
    ${inhibStrip()}
    ${heldStrip()}
    ${lobby?`<section class="panel home-lobby">${lobbyPanel()}</section>`:''}
    <div class="main-grid">
      <section class="aug-zone">
        <div class="section-h">${title('Layers3','Lõi nâng cấp')}<button class="ib hint" data-act="rates" aria-label="Ý nghĩa tỉ lệ lõi">${icon('Info',16)}</button>
          <div class="actions">${select('order',orders,order,'Sắp xếp lõi')}${search('quick','Tìm lõi...',homeQuery)}
          <button class="btn compare" data-act="compare">${icon('Scale',18)}So sánh lõi</button></div>
        </div>
        <div id="columns" class="columns">${columns()}</div>
        <p class="info-line">${icon('Info',14)}Chênh lệch ${order==='score'?'đã hiệu chỉnh ':''}so với tỉ lệ thắng của ${esc(hero.name)} tính bằng điểm phần trăm (pp). Mẫu dưới 3.000 trận xếp sau.</p>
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
function matchHistory(){
  const v=journal.view(),s=v.stats;
  const statuses={
    offline:'Mở League Client và đăng nhập để xem lịch sử.',
    loading:'Đang lấy các trận gần đây từ client…',
    playing:'Đợi kết thúc trận để đồng bộ. Dữ liệu đã tải vẫn xem được.',
    unavailable:'Client chưa trả lịch sử. Thử lại sau khi kết thúc trận.',
    storage:'Không truy cập được bộ nhớ trên máy. Hãy thử lại.',
    ok:'Đã đồng bộ từ client'
  };
  const ratio=rate=>rate==null?'—':pct(rate);
  const stamp=ms=>new Date(ms).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const tags={win:'Thắng',loss:'Thua',unknown:'Chưa rõ',aborted:'Đã hủy'};
  const record=r=>`<article class="game-record ${r.result}">
    <div class="match-outcome"><b>${tags[r.result]}</b><small>${fmtTime(r.seconds)} · ${stamp(r.start)}</small></div>
    <button class="personal-hero" data-act="hero" data-id="${r.champion}">${img('portraits',r.champion)}<span>${esc(heroes[r.champion].name)}<small>#${r.id}</small></span></button>
    <div class="record-score"><b>${r.k} <i>/</i> <em>${r.d}</em> <i>/</i> ${r.a}</b>
      <small>${num(r.damage)} sát thương · ${num(r.cs)} lính</small></div>
    <div class="record-build"><div>${r.items.length?r.items.map(k=>item(k,true)).join(''):'<small>Chưa có trang bị</small>'}</div>
      <div>${r.augments.length?r.augments.map(k=>`<button class="record-aug" data-act="record-augment" data-id="${r.champion}-${k}" title="${esc(A[k].name)}">${augIcon(k,'xs')}<span>${esc(A[k].name)}</span></button>`).join(''):'<small>Chưa có dữ liệu lõi</small>'}</div></div>
  </article>`;
  const most=(rows,byHero)=>rows.slice(0,5).map(g=>
    `<button class="history-rank" data-act="${byHero?'hist-hero':'augment'}" data-id="${g.id}">
      ${byHero?img('portraits',g.id):augIcon(g.id,'xs')}
      <span>${esc(byHero?heroes[g.id].name:A[g.id].name)}<small>${g.total} trận</small></span><b>${ratio(g.rate)}</b></button>`).join('');
  const blank=!v.connected?'Chờ tài khoản':!v.count?'Chưa có trận Hỗn Loạn':'Không có trận phù hợp';
  return `<section class="history-room">
    <div class="history-bar"><div><h2>${icon('History',22)} Lịch sử trận</h2>
      <p>${v.name?`<strong>${esc(v.name)}</strong> · `:''}${statuses[v.status]}</p></div>
      <div>${v.connected?`<button class="btn" data-act="hist-store">${v.persist?'Xóa bản lưu trên máy':'Lưu trên máy này'}</button>`:''}
      <button class="btn primary" data-act="hist-refresh" ${v.status==='loading'?'disabled':''}>${icon('RefreshCw',15)}Đồng bộ</button></div>
    </div>
    <div class="history-account">${icon('Shield',15)}<span>${v.persist?'Đang lưu tối đa 100 trận cho tài khoản này. Chỉ dùng trên máy cá nhân.':'Chỉ giữ trong phiên. Lịch sử không đi kèm tệp cấu hình.'}</span></div>
    ${v.count?`<div class="history-filters">
      ${select('hist-champ',{'':'Tất cả tướng',...Object.fromEntries(v.championIds.map(id=>[id,heroes[id].name]))},v.hero,'Tướng')}
      ${select('hist-result',{'':'Mọi kết quả',...tags},v.filter,'Kết quả')}
      <span>${v.rows.length} / ${v.count} trận</span></div>`:''}
    ${v.rows.length?`${s.total?`<div class="history-score">
      <section><span>Tỉ lệ thắng</span><strong class="mint">${ratio(s.rate)}</strong>
        <small>${s.win} thắng · ${s.loss} thua</small></section>
      <section><span>KDA</span><strong>${s.kda.toFixed(2).replace('.',',')}</strong><small>${s.k} / ${s.d} / ${s.a} tổng</small></section>
      <section><span>Sát thương / trận</span><strong>${num(Math.round(s.damage/s.total))}</strong><small>Lên tướng địch</small></section>
      <section><span>Thời lượng TB</span><strong>${fmtTime(s.time/s.total)}</strong>
        <div class="match-sequence" aria-label="Kết quả 12 trận gần nhất">${v.rows.filter(r=>r.result!=='aborted').slice(0,12).map(r=>`<i class="${r.result}" title="${tags[r.result]}"></i>`).join('')}</div></section>
    </div>`:''}
    ${v.rows.length>s.total?`<p>${v.rows.length-s.total} trận đã hủy được loại khỏi thống kê.</p>`:''}
    <div class="history-columns"><div><h3>Trận gần đây</h3>${v.rows.map(record).join('')}</div>
    <aside><h3>Tướng hay chơi</h3><div class="history-list">${most(v.champions,true)||'<p>Chưa có trận hoàn tất.</p>'}</div>
      <h3>Lõi hay chọn</h3><div class="history-list">${most(v.augs,false)||'<p>Client chưa cung cấp dữ liệu lõi.</p>'}</div>
      <p>Tỉ lệ thắng tính riêng trên những trận biết kết quả. Dữ liệu cá nhân không ảnh hưởng đến tier chung.</p></aside></div>`:
      `<div class="history-blank">${icon('History',38)}<b>${blank}</b>
        <p>${v.connected?'Công cụ lọc ARAM Hỗn Loạn trong tối đa 20 trận gần nhất do client trả về.':'Dùng bản Windows và bật kết nối LoL trong Cài đặt. Bảng sẽ hiện theo Riot ID đang đăng nhập.'}</p>
        <button class="btn" data-act="${v.count?'hist-reset':'settings'}">${v.count?'Bỏ bộ lọc':'Mở cài đặt'}</button></div>`}
  </section>`;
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
      <button class="choose-name" data-act="hero" data-id="${id}">${img('portraits',id,'avatar')}${esc(h.name)} ${grade(h)}</button>
      <div class="roles">${h.roles.join(' · ')}</div>
      <b class="${h.win>=50?'mint':''}">${pct(h.win,2)}</b><span>${pct(h.pick,2)}</span><span>${num(h.games)}</span>${fav(id)}</div>`;
  }).join('')||empty(role==='fav'?'Chưa có tướng yêu thích phù hợp. Nhấn ngôi sao cạnh tên tướng để lưu.':undefined)}`;
}
function library(){
  const tags=Array.from(new Set(Object.values(A).flatMap(a=>a.tags)));
  return `${collectionHeading('Hexagon','Thư viện lõi',`${M.augIDs.length} lõi · Tỉ lệ thắng và số lượt sở hữu tại máy chủ Trung Quốc. Chọn một lõi để xem từng nhóm người chơi.`)}
    <div class="filters">${search('l-query','Tên tiếng Việt hoặc tiếng Anh...',libQuery)}
      ${select('scope',{all:'Mọi tướng',hero:hero.name+' · '+bands[band]},libraryScope,'Thống kê theo')}
      ${select('l-sort',libOrders,libSort,'Sắp xếp lõi')}
      ${select('rarity',{'':'Mọi bậc',...ranks},rarity,'Bậc lõi')}
      ${select('tag',{'':'Mọi hiệu ứng',...Object.fromEntries(tags.map(t=>[t,t]))},tag,'Hiệu ứng')}
      ${select('l-min',{'0':'Mọi mẫu','3000':'≥ 3.000 trận'},String(libMin),'Cỡ mẫu')}
      ${libraryScope==='hero'?select('l-pos',{'0':'Mọi Δ','1':'Chỉ +pp > 0'},libPos?'1':'0','Chênh lệch'):''}
      <button data-act="compare" class="btn compare">${icon('Scale')}So sánh lõi</button>
    </div><div id="library" class="library">${libraryRows()}</div>`;
}
function libraryRows() {
  const local=libraryScope==='hero';
  return M.searchAugments(libQuery,rarity,local?hero:null,tag,libSort,{minGames:libMin,positiveOnly:local&&libPos}).map(id=>{
    const a=A[id], r=local?M.stats(hero,id):M.overall[id];
    return `<button data-act="augment" data-id="${id}" class="panel aug-card ${a.rarity}">
    <span class="card-top">${augIcon(id)}<span><b>${esc(a.name)}</b><small>${ranks[a.rarity]} · ${a.tags.join(', ')}</small></span><strong>${pct(r.rate)}<small>Thắng</small></strong></span>
    <span class="desc">${esc(a.description)}</span>
    <span class="lib-stats">${local?augTier(r)+gamesLabel(r):r.count?num(r.count)+' lượt':'Chưa có mẫu'}<span>${local?delta(r.delta):'Chọn chung '+pct(a.pick)+(a.change!=null?' · '+delta(a.change,2):'')}</span></span></button>`;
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
let miniFill=0;
function miniRows(){
  cancelAnimationFrame(miniFill);
  const ids=M.searchAugments('',miniTab,hero,'',order).filter(id=>hero.augStats[id]);
  // Render the first screen immediately. Complete the list once its first frame is on screen.
  if(lobby&&ids.length>9){
    const current=hero,tab=miniTab;
    miniFill=requestAnimationFrame(()=>{
      const box=$('.mini-list[data-partial]');
      if(!box||current!==hero||tab!==miniTab)return;
      box.removeAttribute('data-partial');
      box.insertAdjacentHTML('beforeend',ids.slice(9).map(augRow).join(''));
    });
    return `<div class="mini-list" data-partial>${ids.slice(0,9).map(augRow).join('')}</div>`;
  }
  return `<div class="mini-list">${ids.map(augRow).join('')}</div>`;
}
function rememberedSet(id){
  const saved=read('sets',{})[id];
  const found=heroes[id]?.core.findIndex(x=>x.items.join(',')===saved);
  return found>=0&&found<3?found:0;
}
let pane='augments',buildSet=rememberedSet(heroId),recentHand=null,shortWindow=false;
function recentChoices(){
  if(!recentHand||recentHand.heroId!==heroId||held.length>=4)return '';
  const available=recentHand.choices.filter(k=>!held.includes(k));
  if(!available.length)return '';
  return `<div class="recent-choice"><b>Đã chọn lõi nào?</b><div>${available.map(id=>
    `<button data-act="remember-pick" data-id="${id}" title="${esc(A[id].name)}">${augIcon(id,'xs')}<span>${esc(A[id].name)}</span></button>`).join('')}</div>
    <button data-act="skip-pick" aria-label="Bỏ qua">${icon('X',13)}</button></div>`;
}
function noteChoices(ids){
  if(!mini||!ids.slots)return;
  const choices=ids.slots.filter(s=>!s.uncertain).map(s=>s.id);
  const key=heroId+':'+choices.join(',');
  if(recentHand?.key===key)return;
  recentHand={heroId,choices,key};
  const box=$('#recent-choice');
  if(box)box.innerHTML=recentChoices();
}
function purchaseText(plan){
  if(!plan.next)return 'Đã đủ ba món chính';
  if(plan.buy)return `Có thể mua · ${esc(I[plan.buy.id].name)} · ${num(plan.buy.cost)} vàng`;
  const more=Number.isFinite(liveData?.gold)?plan.remaining-liveData.gold:null;
  return `Tiếp · ${esc(I[plan.next].name)}${more>0?' · thiếu '+num(more)+' vàng':''}`;
}
const viewLabels={lobby:'Sảnh',build:'Lên đồ',augments:'Lõi'};
function loadout(){
  const core=hero.core[buildSet]||hero.core[0];
  const plan=M.shopping(core.items,liveData?.inventory,liveData?.gold);
  const gear=(id,i)=>`<button class="gear-step ${plan.owned[i]?'bought':id===plan.next?'next-item':''}" data-act="item" data-id="${id}" data-tip="item:${id}">
    ${img('items',id)}<small>${plan.owned[i]?'✓':i+1}</small><span>${esc(I[id].name)}</span></button>`;
  const small=(id)=>`<button class="gear-chip" data-act="item" data-id="${id}" data-tip="item:${id}">
    ${img('items',id)}<span>${esc(I[id].name)}</span></button>`;
  const boots=hero.boots.slice(0,2).map(x=>x.item);
  const extras=hero.situational.filter(id=>!core.items.includes(id)&&!boots.includes(id)).slice(0,4);
  const counters=liveData?.enemies?.length?M.analyzeEnemies(liveData.enemies,hero).suggested:[];
  const path=`<div class="gear-path">${core.items.map(gear).join('')}</div>`;
  const orderRow=`<div class="gear-order"><span>Nâng tối đa</span>${hero.orders[0].max.map(key=>`<button data-act="skill" data-id="${key}" data-tip="skill:${key}">${key}</button>`).join(icon('ChevronRight',12))}<small>${pct(hero.orders[0].share*100)} chọn</small></div>`;
  const compact=ui.shortBuild;
  const owned=liveData?.inventory||[];
  const special=held.includes('3081')&&hero.destiny.length&&!owned.some(id=>hero.destiny.includes(id));
  return `<div class="loadout ${compact?'short-build':''}">
    <div class="gear-head"><h3>Trang bị chính</h3><div><button data-act="short-build" aria-pressed="${!!compact}">${compact?'Mở rộng':'Gọn'}</button>${hero.core.slice(0,3).map((x,i)=>`<button data-act="build-set" data-id="${i}" aria-pressed="${i===buildSet}">Bộ ${i+1}</button>`).join('')}</div></div>
    ${path}
    <div class="next-buy" title="Ước tính từ công thức và giá trang bị trong dữ liệu. Giá thực tế có thể khác.">${icon('CircleCheck',15)}<b>${purchaseText(plan)}</b></div>
    ${special?`<div class="special-build">Vũ Khí Định Mệnh ${hero.destiny.map(k=>item(k,true)).join('')}</div>`:''}
    ${compact?orderRow:''}
    <div class="gear-stats"><strong>${pct(core.win*100)} thắng</strong> · ${pct(core.pick*100)} chọn · ${num(core.games)} trận</div>
    <div class="gear-pair">
      <section><h4>Khởi đầu</h4><div>${hero.start[0].items.map(id=>item(id,true)).join('')}</div></section>
      <section><h4>Giày</h4><div>${boots.map(id=>item(id,true)).join('')}</div></section>
      <section><h4>Phép bổ trợ</h4><div>${spells(hero.sums[0])}</div></section>
    </div>
    ${compact?'':orderRow}
    ${counters.length?`<section class="gear-response"><h4>Đối phó đội địch</h4><div>${counters.slice(0,3).map(s=>`<div>${item(s.id,true)}<small>${esc(s.reason)}</small></div>`).join('')}</div></section>`:''}
    ${extras.length?`<section class="gear-extra"><h4>Theo tình huống</h4><div>${extras.map(small).join('')}</div></section>`:''}
    <div class="gear-actions"><button class="btn" data-act="build">Tất cả trang bị</button>${native?`<button class="btn" data-act="export-items">${icon('Download',15)}Xuất bộ ${buildSet+1}</button>`:''}</div>
  </div>`;
}
function spellPanel(){
  // The game flags ability upgrades separately. Only fixed-slot upgrades are assigned to a key.
  const list=M.searchAugments('','',hero,'',order).filter(id=>A[id].ability&&M.stats(hero,id).position);
  const keys=['Q','W','E','R'];
  const fixed=keys.map(key=>{
    const keyRows=Object.keys(A).filter(id=>A[id].slot===key).sort((a,b)=>
      Number(!!M.stats(hero,b).position)-Number(!!M.stats(hero,a).position)||Number(b)-Number(a));
    return `<section class="power-row"><div class="power-key">${skill(key)}<small>${esc(hero.skills[key].name)}</small></div>
      <div>${keyRows.map(id=>{
        const a=A[id],r=M.stats(hero,id);
        return `<button class="power-stat" data-act="augment" data-id="${id}" title="${esc(a.name)} · ${gamesLabel(r)}">
          ${augIcon(id,'xs')}<b>${esc(a.name)}</b>
          ${r.position?`${augTier(r)}<strong>${pct(r.rate)}</strong>`:'<small>Thiếu mẫu</small>'}</button>`;
      }).join('')}</div></section>`;
  }).join('');
  return `<div class="mini-list spell-panel">${fixed}<h4>Cường hóa khác của ${esc(hero.name)}</h4>${list.filter(id=>!A[id].slot).map(augRow).join('')}</div>`;
}
function overlay(){
  const tabs=lobby?['lobby','build','augments']:['build','augments'];
  if(!tabs.includes(pane))pane=lobby?'lobby':'build';
  const info=`<div class="mini-hero">
    <button class="choose-name" data-act="choose">${img('portraits',heroId,'avatar')}<span>${esc(hero.name)} ${grade(hero)}<small>${pct(hero.win)} thắng · #${hero.rank} · ${num(hero.games)} trận</small></span>${icon('ChevronDown',15)}</button>
    <button class="btn" data-act="compare">${icon('Scale',15)}So sánh</button></div>
    <div class="pane-tabs">${tabs.map(k=>`<button data-act="pane" data-id="${k}" aria-pressed="${pane===k}">${viewLabels[k]}</button>`).join('')}</div>
    <div id="mini-clock">${inhibStrip()}</div>${lobby?'':'<div id="recent-choice">'+recentChoices()+'</div>'}`;
  const footer=`<div class="mini-footer">${native?update.locked?'Đang nhấp xuyên · '+hotkey(2)+' để thao tác':keyHints():'Tỉ lệ thắng · Chênh lệch theo điểm phần trăm'}</div>`;
  if(pane==='lobby')return info+`<div id="mini-lobby" class="${ui.bench==='slim'?'slim':''}">${lobbyPanel()}</div>`+footer;
  if(pane==='build')return info+loadout()+footer;
  return info+`${miniTab==='ability'?'':heldStrip()+`<div class="mini-tools">${select('order',orders,order,'Sắp xếp lõi')}<button data-act="upload" class="btn">${icon('ScanLine',15)}Nhập ảnh</button></div>`}
    <div class="tabs mini-tabs">${Object.entries({...ranks,ability:'Q W E R'}).map(([id,name])=>`<button data-act="tier" data-id="${id}" class="${id===miniTab?'active ':''}${id}">${name}</button>`).join('')}</div>
    ${miniTab==='ability'?spellPanel():miniRows()}`+footer;
}
function render(){
  if(!mini&&watchingHistory!==(route==='history')){
    watchingHistory=route==='history';
    journal.receive({type:'identity',key:'',name:''});
    send(watchingHistory?'history:open':'history:close');
  }
  const scrollBox=mini&&$('.loadout,.spell-panel'),y=scrollBox?.scrollTop;
  hideTip(); document.body.classList.toggle('mini',mini);
  $('#header').innerHTML=head();
  page.innerHTML=mini?overlay():({home,ranks:ranking,library,combos,history:matchHistory})[route]();
  if(scrollBox&&y) {const current=$('.'+scrollBox.classList[0]);if(current)current.scrollTop=y;}
  if(mini){
    const small=!!(ui.shortBuild&&pane==='build'&&!lobby);
    if(small!==shortWindow){shortWindow=small;send('shortWindow:'+(small?'1':'0'));}
  }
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
    ${img('portraits',id)}<span>${esc(heroes[id].name)}</span><small>${pct(heroes[id].win)} · #${heroes[id].rank}</small></button>`;
  return `${!q&&!dialogRole&&recent.length?`<h4>Gần đây</h4><div class="portrait-grid">${recent.map(card).join('')}</div>`:''}
    <h4>${list.length} tướng</h4><div class="portrait-grid">${list.map(card).join('')||empty(dialogRole==='fav'?'Nhấn ngôi sao bên cạnh tên tướng để lưu.':undefined)}</div>`;
}
const buildRow=(label,icons,extra='')=>`<div class="build-row"><div><b>${label}</b><small>${extra}</small></div><div class="line">${icons}</div></div>`;
const itemPerformance=x=>`${pct(x.win*100)} thắng · ${num(x.games)} trận · ${delta(x.win*100-M.views.all[heroId].win)}`;
function firstItems() {
  return hero.destiny.length?`<h4>Vũ Khí Định Mệnh · Món đầu tiên</h4>
    ${hero.destiny.map(id=>buildRow(esc(I[id].name),item(id,true),itemPerformance(hero.firstStats[id]))).join('')}`:'';
}
function buildDetails() {
  show('build',`Lối lên đồ · ${esc(hero.name)}`,`
    <h3>Ba trang bị cốt lõi</h3>
    <p class="muted">Mẫu ${hero.allSample?'tất cả người chơi':'top 5%'} của AramHex. Tỉ lệ chọn tính trong các bộ ba hợp lệ.</p>
    ${hero.core.map((x,i)=>buildRow(`Bộ ${i+1} · ${pct(x.win*100)} thắng`,chain(x.items,true),`${num(x.games)} trận · ${pct(x.pick*100)} chọn`)).join('')}
    <h3>Phép bổ trợ · ${bands[band]}</h3>
    ${hero.sums.map(x=>buildRow(x.ids.map(id=>esc(S[id].name)).join(' + '),spells(x),buildRates(x))).join('')}
    <h3>Ưu tiên kỹ năng</h3>
    ${hero.orders.map(x=>buildRow(x.max.join(' › '),x.max.map(skill).join(icon('ChevronRight',14,'arrow')),`${esc(x.style)} · ${pct(x.share*100)} chọn${x.games?' · '+num(x.games)+' trận':''}`)).join('')}
    <h3>Khởi đầu và giày</h3>
    ${hero.start.map(x=>buildRow('Khởi đầu',x.items.map(id=>item(id,true)).join(''),buildRates(x))).join('')}
    ${hero.boots.map(x=>buildRow(esc(I[x.item].name),item(x.item,true),buildRates(x))).join('')}
    <h3>Trang bị · Tất cả người chơi</h3>
    <p class="muted">Chênh lệch so với ${pct(M.views.all[heroId].win)} thắng của ${esc(hero.name)}. Đội đang dẫn trước thường hoàn thành nhiều trang bị hơn.</p>
    ${hero.situational.map(id=>buildRow(esc(I[id].name),item(id,true),itemPerformance(hero.itemStats[id]))).join('')}
    ${firstItems()}`);
}
function explain(key) {
  const [kind,id]=key.split(':');
  if(kind==='aug') {
    const a=A[id], r=M.stats(hero,id);
    const rates=r.rate==null?'Chưa có số liệu':`${pct(r.rate,2)} thắng · ${gamesLabel(r)} · ${delta(r.delta)}`;
    return [a.name,`<small class="${a.rarity}">${ranks[a.rarity]}${a.tags.length?' · '+a.tags.join(' / '):''}</small>
      <p>${esc(a.description)}</p>`,rates];
  }
  if(kind==='item') {
    const x=I[id], stats=hero.itemStats[id], shoe=hero.boots.find(b=>b.item===id);
    return [x.name,`<small class="gold">${num(x.cost)} vàng</small><p>${x.stats.map(esc).join('<br>')}</p>${x.summary?`<p>${esc(x.summary)}</p>`:''}
      ${stats?`<p>${esc(hero.name)} · Tất cả<br>${itemPerformance(stats)}</p>`:shoe?`<p>${buildRates(shoe)}</p>`:''}`];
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
  const a=A[id], r=M.stats(hero,id), all=M.overall[id];
  const top=M.heroIDs.filter(k=>heroes[k].augStats[id]?.games>=3000)
    .sort((a,b)=>heroes[b].augStats[id].win-heroes[a].augStats[id].win).slice(0,6);
  const links=M.searchCombos('',heroId).filter(c=>c.ids.includes(id));
  const table=Object.entries(bands).map(([key,label])=>{
    const h=M.views[key][heroId], s=M.stats(h,id);
    return `<tr class="${key===band?'current':''}"><td>${label}</td><td>${pct(h.win)}</td>
      <td>${s.count?pct(s.rate):'—'}</td><td>${s.count?delta(s.delta):'—'}</td><td>${s.count?num(s.count):'—'}</td></tr>`;
  }).join('');
  const sample=r.fallback?M.views.all[heroId]:hero;
  show('augment',`${augIcon(id)}${esc(a.name)}`,`<div class="detail">${explain('aug:'+id)[1]}</div>
    <div class="two-info"><div><small>${esc(hero.name)} · ${r.fallback?'Tất cả':bands[band]}</small>
      <strong class="mint">${pct(r.rate,2)}</strong>
      <small>${r.rate==null?'Chưa có dữ liệu':num(r.fallback?r.allWins:r.wins)+' thắng / '+num(r.count||r.allCount)+' trận'}</small></div>
      <div><small>Hạng ${ranks[a.rarity]}</small><strong>${r.position?'#'+r.position+' / '+r.total:'—'}</strong>
      <small>Δ hiệu chỉnh ${delta(r.score,2)||'—'}</small></div></div>
    ${r.rate==null?`<p class="muted">${id==='1337'?'Lõi được thay thế sau khi hoàn thành nhiệm vụ nên không có dữ liệu cuối trận đáng tin cậy.':'Chưa có thống kê cho tướng này.'}</p>`:
      `<p class="muted">${r.fallback?'Nhóm này chưa có mẫu. Số liệu phía trên dùng tất cả người chơi. ':''}${pct(M.prevalence(sample,id),2)} số trận của ${esc(hero.name)} kết thúc với lõi này.${(r.count||r.allCount)<3000?' Mẫu nhỏ, chỉ nên tham khảo.':''}</p>`}
    <table class="band-table"><thead><tr><th>Nhóm</th><th>Tướng</th><th>Có lõi</th><th>Chênh lệch</th><th>Trận</th></tr></thead><tbody>${table}</tbody></table>
    <div class="dialog-actions">
      <button class="btn primary" data-act="compare-from" data-id="${id}">${icon('Scale')} ${selected.includes(id)?'Mở so sánh':'So sánh'}</button>
      <button class="btn ${held.includes(id)?'on':''}" data-act="toggle-held" data-id="${id}">${icon(held.includes(id)?'Check':'Plus',15)} ${held.includes(id)?'Đã cầm':'Đánh dấu cầm'}</button>
    </div>
    <p class="muted">Mọi tướng · ${all.count?`${pct(all.rate,2)} thắng trên ${num(all.count)} lượt sở hữu`:'Chưa có mẫu'}. Tỉ lệ chọn chung theo arammayhem.com là ${pct(a.pick,2)}${a.change!=null?' ('+delta(a.change,2)+' so với bản trước)':''}.</p>
    ${id==='3081'?firstItems():''}
    ${top.length?`<h4>Tỉ lệ thắng cao nhất · Từ 3.000 trận có lõi</h4><div class="top-heroes">${top.map(k=>{
      const x=heroes[k].augStats[id];
      return `<button class="choose-name" data-act="hero" data-id="${k}">${img('portraits',k,'avatar')}<span>${esc(heroes[k].name)}<small>${pct(x.win*100)} · ${num(x.games)} trận</small></span></button>`;
    }).join('')}</div>`:''}
    ${links.length?`<h4>Combo với ${esc(hero.name)}</h4>${links.map(comboCard).join('')}`:''}`);
}

let unresolved=new Set();
function saveSelections(ids) {
  unresolved=ids.slots?new Set(ids.slots.filter(s=>s.uncertain).map(s=>s.id)):new Set([...unresolved].filter(id=>ids.includes(id)));
  selected=[...new Set(ids)].filter(k=>A[k]).slice(0,4); save('compare',selected.filter(id=>!unresolved.has(id)));
  if($('#columns')) $('#columns').innerHTML=columns();
}
function adviceFor(result) {
  const best=result.find(r=>r.verdict==='best');
  const weak=result.length>=3&&result.every(r=>r.score!=null&&r.score<-.5);
  const verdicts={best:weak?'Tốt nhất nhóm':best?.allCount<1000?'Tham khảo':'Ưu tiên',ok:'Có thể chọn',reroll:'Nên đổi',unknown:'Thiếu dữ liệu'};
  return {best,weak,verdicts};
}
function comparison() {
  const result=M.compare(hero,selected);
  if(unresolved.size)for(const r of result)r.verdict='unknown';
  const {best,weak,verdicts}=adviceFor(result);
  if(unresolved.size)verdicts.unknown='Tham khảo';
  const cards=result.map(r=>{
    const {id,rate,position,count,score,verdict}=r;
    const combo=M.synergy(heroId,held,id);
    const a=A[id], matches=M.searchCombos('',heroId).filter(c=>c.ids.includes(id));
    if(unresolved.has(id)){
      return `<article class="picked pending-title"><button class="ib remove" data-act="remove" data-id="${id}" aria-label="Bỏ thẻ">${icon('X',16)}</button>
        <b>Chọn đúng tên trên thẻ</b>
        ${select('alias-'+id,{'':'Chưa xác định',...Object.fromEntries((alternatives[id]||[id]).map(k=>[k,(A[k].slot?A[k].slot+' · ':'')+A[k].name]))},'','Chọn tên lõi')}
        </article>`;
    }
    const warning=r.thin==='too_few'?'Mẫu quá ít so với nhóm':r.allCount&&r.allCount<1000?'Mẫu ít, chỉ tham khảo':count&&count<1000?'Ít trận trong nhóm':'';
    return `<article class="picked ${a.rarity} ${verdict}">
      <div class="picked-top"><button class="ib hold-mini ${held.includes(id)?'on':''}" data-act="toggle-held" data-id="${id}" title="${held.includes(id)?'Bỏ đánh dấu đã cầm':'Đánh dấu đã chọn trong trận'}" aria-label="Đánh dấu ${esc(a.name)}">${icon(held.includes(id)?'Check':'Plus',14)}</button><button class="ib remove" data-act="remove" data-id="${id}" aria-label="Bỏ ${esc(a.name)}">${icon('X',16)}</button></div>
      <div class="line">${augIcon(id,'sm')}<b>${esc(a.name)}</b></div>
      <div class="stat"><strong>${pct(rate)}</strong> <small>thắng</small> ${delta(r.delta)}
      <span class="verdict">${combo||verdicts[verdict]}</span></div>
      <div class="pick-data"><span>${augTier(r)}${gamesLabel(r)}</span>${position?`<b>${ranks[a.rarity]} #${position}/${r.total}</b>`:''}</div>
      ${warning?`<div class="sample-warning">${warning}</div>`:''}
      ${alternatives[id]?.length>1?select('alias-'+id,Object.fromEntries(alternatives[id].map(k=>[k,A[k].name])),id,'Lõi trùng biểu tượng'):''}
      <details ${mini?'':'open'}><summary>Hiệu ứng${score!=null?' · Δ hiệu chỉnh '+delta(score,2):''}</summary>
        <p>${esc(a.description)}</p>
        ${id==='3081'?firstItems():''}
        ${matches.length?chip(matches.some(c=>c.tags.includes('trap'))?'Có combo cần cân nhắc':matches.length+' combo với '+esc(hero.name)):''}
      </details>
    </article>`;
  });
  while(cards.length<3) cards.push(`<button class="slot" data-act="focus-query">${icon('Plus',22)}Thêm lõi ${cards.length+1}</button>`);
  const advice=unresolved.size?'':weak?'Tất cả đều dưới mức trung bình. Có thể đổi lượt này.':best&&best.allCount<1000?'Các lõi có ít mẫu. Chỉ nên tham khảo.':'';
  show('compare','So sánh lõi · '+esc(hero.name),`<div class="scan-line">
    <button class="btn" data-act="upload">${icon('ImagePlus',16)}Nhập ảnh</button>
    ${native&&!mini?`<kbd>${hotkey(1)}</kbd>`:''}
    <span class="baseline">${bands[band]} · <b>${pct(hero.win)} thắng</b></span>
    <button class="text-btn" data-act="clear">${icon('RotateCcw',15)}Đặt lại</button></div>
    ${quickHint||!selected.length?`<p class="muted">${esc(quickHint||'Chọn tối đa bốn lõi hoặc dán ảnh bằng Ctrl + V.')}</p>`:''}
    ${advice?`<p class="sample-warning">${advice}</p>`:''}
    <div class="picks ${selected.length===4?'four':''}">${cards.join('')}</div>
    ${selected.length===3&&!fourth?`<button class="text-btn add-fourth" data-act="fourth">${icon('Plus',14)} Thêm lõi thứ tư</button>`:''}
    ${selected.length<3||(selected.length===3&&fourth)?`<div class="filters small-filters">${search('compare-query','Tìm lõi tiếng Việt hoặc Anh...',compareQuery,!mini)}
      ${select('compare-rarity',{'':'Mọi bậc',...ranks},dialogRarity,'Bậc lõi')}</div><div class="choose-grid" id="compare-list">${compareList()}</div>`:
      mini?'':`<p class="muted">Mỗi lõi được xếp hạng trong cùng bậc của ${esc(hero.name)}. Gợi ý dựa trên chênh lệch đã hiệu chỉnh theo cỡ mẫu.</p>`}`,true);
}
function compareList() {
  return M.searchAugments(compareQuery,dialogRarity,hero).filter(id=>!selected.includes(id)).map(id=>{
    const r=M.stats(hero,id);
    return `<button data-act="add" data-id="${id}" class="choose-aug">${augIcon(id,'sm')}<b>${esc(A[id].name)}<small>${pct(r.rate)} · ${gamesLabel(r)}</small></b>${icon('Plus',15)}</button>`;
  }).join('')||empty();
}
function rates() {
  show('rates','Cách đọc thống kê',`<div class="help">
    <p><b>Thắng</b> là số trận thắng chia cho số trận ${esc(hero.name)} còn giữ lõi khi kết thúc. Mốc so sánh là ${pct(hero.win,2)} thắng trên ${num(hero.games)} trận của tướng trong nhóm ${bands[band]}. Tỉ lệ sở hữu trong phần chi tiết tính trên tất cả trận của tướng.</p>
    <p><b>Chênh lệch</b> tính bằng điểm phần trăm (pp). Tỉ lệ thắng 55% so với mốc 50% cho chênh lệch +5 pp. Đây là thống kê quan sát trên máy chủ Trung Quốc.</p>
    <p><b>Δ hiệu chỉnh</b> giảm ảnh hưởng của mẫu nhỏ bằng cách bổ sung 300 trận ở mức trung bình của tướng. Khi lọc nhóm, công cụ kết hợp kết quả nhóm với mẫu tổng thể theo số trận. Tỉ lệ thắng hiển thị giữ nguyên số liệu quan sát.</p>
    <p><b>Hạng lõi</b> so sánh các lõi cùng bậc trên một tướng. Mẫu tất cả dùng tỉ lệ thắng, từng nhóm dùng Δ hiệu chỉnh. Danh sách ưu tiên mẫu từ 3.000 trận. Hạng vẫn tính cả mẫu nhỏ.</p>
    <p><b>So sánh</b> ưu tiên Δ hiệu chỉnh cao nhất. Nếu có lõi đạt 1.000 trận, các lõi dưới 1.000 trận hoặc dưới 10% số trận của lõi nhiều mẫu nhất sẽ không được ưu tiên. Ngưỡng này dùng tất cả người chơi. Gợi ý đổi khi Δ dưới −0,5 pp, kém lựa chọn đầu ít nhất 2 pp hoặc mẫu dưới 10%.</p>
    <p><b>Bậc tướng</b> S, A, B, C, D lần lượt ứng với nhóm đầu 10%, 30%, 60%, 85% và phần còn lại. Tỉ lệ chọn tướng tính trên tổng số lượt chơi của mọi tướng.</p>
    <button class="btn" data-act="settings">Cài đặt và nguồn dữ liệu</button></div>`);
}
function updateStatus() {
  const texts={idle:'Sẵn sàng',running:'Đang kiểm tra dữ liệu…',latest:'Dữ liệu đã mới nhất',new:'Đã cập nhật dữ liệu',wait:'Đang chờ hai nguồn cùng phiên bản',error:'Cập nhật chưa thành công. Đang giữ dữ liệu cũ.'};
  return `<small>${texts[update.kind]||''}${update.checked?' · '+esc(update.checked):''}</small>`;
}
// Portable settings exclude match history, capture and automatic actions.
function profile(){
  const {overlaySize,overlayCorner,lobbyCorner,shortcuts,opacity,cards,hold,period,positionLock}=update;
  return {format:'aram-vn-1',band,favorites,ui:{badge:ui.badge,contrast:ui.contrast,shortBuild:!!ui.shortBuild,bench:ui.bench},
    sets:read('sets',{}),display:{overlaySize,overlayCorner,lobbyCorner,shortcuts,opacity,cards,hold,period,positionLock,flashSlot}};
}
function importProfile(json){
  try{
    const p=JSON.parse(json),d=p.display;
    if(p.format!=='aram-vn-1'||!Object.hasOwn(bands,p.band)||!Array.isArray(p.favorites)||
       !['quick','large','details'].includes(p.ui.badge)||!['slim','full'].includes(p.ui.bench)||
       !['sm','md','lg'].includes(d.overlaySize)||!['tr','tl','br','free'].includes(d.overlayCorner)||
       !['smart','both','panel'].includes(d.cards)||!['F','D'].includes(d.flashSlot)||
       !Number.isInteger(d.opacity)||d.opacity<65||d.opacity>100||
       !Array.isArray(d.shortcuts)||d.shortcuts.length!==3||new Set(d.shortcuts).size!==3||
       !d.shortcuts.every(n=>Number.isInteger(n)&&n>=5&&n<=11))throw Error();
    const sets={};
    for(const id of M.heroIDs){
      if(heroes[id].core.slice(0,3).some(x=>x.items.join(',')===p.sets?.[id]))sets[id]=p.sets[id];
    }
    const display={overlaySize:d.overlaySize,overlayCorner:d.overlayCorner,opacity:d.opacity,
      cards:d.cards,flashSlot:d.flashSlot,shortcuts:d.shortcuts,positionLock:d.positionLock===true,
      lobbyCorner:['tr','tl','br'].includes(d.lobbyCorner)?d.lobbyCorner:'same',
      period:[40,60,120].includes(d.period)?d.period:60,hold:d.hold===true};
    favorites=[...new Set(p.favorites.filter(k=>typeof k==='string'&&M.heroIDs.includes(k)))];
    ui={...ui,badge:p.ui.badge,bench:p.ui.bench,contrast:p.ui.contrast===true,shortBuild:p.ui.shortBuild===true};
    save('favorites',favorites);save('ui',ui);save('sets',sets);
    buildSet=rememberedSet(heroId);
    changeBand(p.band);
    send('profileApply:'+JSON.stringify(display));toast('Đã nhập cấu hình.');
  }catch{toast('Tệp không đúng định dạng cấu hình ARAM Mayhem VN.');}
}
function netSetup(){
  return `<section class="net-mode">
    <div><b>Chơi ở quán net</b><button class="btn primary" data-act="net-start">Thiết lập nhanh</button></div>
    <p>Bật tự quét và kết nối LoL, khóa bảng gọn vào góc phải, tắt tự đặt phép và phím lưu ảnh.</p>
    <div class="checks"><span>Chữ · ${window.MayhemTitleModel?'Tích hợp':'Kiểm tra lại'}</span><span>Phím · ${update.keys?'Sẵn sàng':'Bị trùng'}</span>
      <span>${update.liveConnected?'Trong trận':update.lcuConnected?'Đã nối client':'Chờ LoL'}</span>
      ${update.screen?`<span>${esc(update.screen)}</span>`:''}</div>
    <p id="scan-ms">${measurementText()}</p>
    <div class="save-prefs"><button class="btn" data-act="profile-save">${icon('Download',14)}Xuất cấu hình</button>
    <button class="btn" data-act="profile-open">${icon('Upload',14)}Nhập cấu hình</button></div>
    <small>Mang theo tướng yêu thích, bộ đồ, nhóm thống kê, phím và giao diện. Tệp không chứa lịch sử trận hay ảnh.</small>
  </section>`;
}
function preferences() {
  return `<div class="prefs">${native?netSetup():''}
    <h3>Thống kê và lối chơi</h3>
    <div class="setting"><b>Nhóm người chơi</b>${select('band',bands,band,'Nhóm người chơi')}</div>
    <div class="setting"><b>Vị trí Tốc Biến</b>${select('flash',{F:'Phím F',D:'Phím D'},flashSlot,'Vị trí Tốc Biến')}</div>
    <p class="muted">Nhóm do AramHex ước tính trên máy chủ Trung Quốc, áp dụng cho tỉ lệ thắng và hạng tướng, số trận, phép bổ trợ và thống kê lõi.</p>
    ${native?`<h3>Kết nối LoL &amp; lớp phủ</h3>
      <div class="setting"><b>Kết nối LCU / Live API</b>${select('lcu',{'1':'Bật','0':'Tắt'},update.lcuEnabled?'1':'0','Kết nối LCU')}</div>
      <p class="muted">${update.liveConnected?'Đang đọc trận đấu trực tiếp (127.0.0.1:2999).':update.lcuConnected?update.events?'Đang nhận sự kiện trực tiếp từ League Client.':'Đã kết nối League Client · '+esc(update.phase||'Sẵn sàng'):'Chưa phát hiện League Client. Vẫn có thể tra cứu hoặc quét ảnh.'}</p>
      <div class="setting"><b>Tự hiện bảng chọn tướng</b>${select('auto-lobby',{'0':'Tắt','1':'Bật'},update.autoLobby===false?'0':'1','Tự hiện bảng chọn tướng')}</div>
      <div class="setting"><b>Tự nhập phép bổ trợ</b>${select('auto-spells',{'0':'Tắt','1':'Bật'},update.autoSpells?'1':'0','Tự nhập phép')}</div>
      <div class="setting"><b>Tự nhận diện thẻ lõi</b>${select('auto',{'0':'Tắt','1':'Bật'},update.detect?'1':'0','Tự nhận diện')}</div>
      <div class="setting"><b>Số liệu trên thẻ</b>${select('cards',{smart:'Gọn trong trận',both:'Nhãn và bảng',panel:'Chỉ bảng'},update.cards||'smart','Số liệu trên thẻ')}</div>
      <p class="muted">Chế độ gọn tự hiện nhãn ngay dưới biểu tượng từng lõi. Quét thủ công để mở thêm bảng so sánh. Nhãn luôn cho phép nhấp xuyên và ẩn khi rời game.</p>
      <div class="setting"><b>Nhãn tier</b>${select('badge',{'quick':'Gọn','large':'Chữ lớn','details':'Đầy đủ'},ui.badge,'Kiểu nhãn tier')}</div>
      <div class="setting"><b>Viền tương phản cao</b>${select('contrast',{'0':'Tắt','1':'Bật'},ui.contrast?'1':'0','Tương phản cao')}</div>
      <p class="muted">Giữ Shift để xem thêm số trận và thứ hạng trên thẻ. Thả phím để thu lại.</p>
      <div class="setting"><b>Sảnh chọn tướng</b>${select('bench',{full:'Tiêu chuẩn',slim:'Thu gọn'},ui.bench,'Kiểu sảnh')}</div>
      <div class="setting"><b>Âm báo tướng yêu thích</b>${select('favorite-sound',{'0':'Tắt','1':'Bật'},ui.favoriteSound?'1':'0','Âm báo')}</div>
      <div class="setting"><b>Bổ sung Windows OCR</b>${select('ocr',{'1':'Bật','0':'Tắt'},update.ocr===false?'0':'1','OCR trên máy')}</div>
      <p class="muted">Bộ đọc tên Việt và Anh tích hợp chạy ngoại tuyến. ${update.ocrLanguages?'Windows OCR có thể hỗ trợ khi chưa rõ tên ('+esc(update.ocrLanguages)+').':'Máy này dùng bộ đọc tích hợp.'} Dùng ${hotkey(1)} để sửa tên.</p>
      <div class="setting"><b>Phím lưu mẫu lỗi</b>${select('examples',{'0':'Tắt','1':'Bật'},update.examples?'1':'0','Phím lưu mẫu lỗi')}</div>
      <p class="muted">Khi bật, nhấn Alt + Shift + F9 trong trận để lưu vùng biểu tượng và tên thẻ trên máy. Ảnh có thể chứa lớp phủ. Hãy xóa ảnh trước khi rời máy dùng chung.</p>
      <button class="btn" data-act="examples">Mở thư mục mẫu lỗi</button>
      <div class="setting"><b>Tự ẩn khi Alt+Tab</b>${select('auto-hide',{'1':'Bật','0':'Tắt'},update.autoHide?'1':'0','Tự ẩn khi mất focus')}</div>
      <div class="setting"><b>Thu gọn xuống khay khi đóng</b>${select('tray',{'0':'Tắt','1':'Bật'},update.minimizeToTray?'1':'0','Thu gọn khay hệ thống')}</div>
      <div class="setting"><b>Kích thước lớp phủ</b>${select('ov-size',{sm:'Gọn (340×500)',md:'Vừa (390×625)',lg:'Lớn (440×720)'},update.overlaySize||'md','Kích thước lớp phủ')}</div>
      <div class="setting"><b>Vị trí lớp phủ</b>${select('ov-corner',{tr:'Góc trên phải',tl:'Góc trên trái',br:'Góc dưới phải',free:'Tự do'},update.overlayCorner||'tr','Vị trí lớp phủ')}</div>
      <div class="setting"><b>Độ đậm lớp phủ</b>${select('opacity',{'100':'100%','95':'95%','85':'85%','75':'75%','65':'65%'},String(update.opacity||95),'Độ đậm')}</div>
      <div class="setting"><b>Góc riêng cho sảnh</b>${select('lobby-corner',{same:'Theo lớp phủ',tr:'Trên phải',tl:'Trên trái',br:'Dưới phải'},update.lobbyCorner||'same','Góc sảnh')}</div>
      <div class="setting"><b>Khóa vị trí</b>${select('pos-lock',{'0':'Tắt','1':'Bật'},update.positionLock?'1':'0','Khóa vị trí')}</div>
      <div class="setting"><b>Chu kỳ tự quét</b>${select('period',{'40':'Nhanh · 40 ms','60':'Chuẩn · 60 ms','120':'Máy yếu · 120 ms'},String(update.period||60),'Chu kỳ')}</div>
      <div class="setting"><b>Thoát khi mất kết nối LoL 90 giây</b>${select('exit-client',{'0':'Tắt','1':'Bật'},update.exitWithClient?'1':'0','Tự thoát')}</div>
      <h3>Phím tắt</h3>
      <div class="setting"><b>Phím xem lớp phủ</b>${select('hold-mode',{'0':'Nhấn bật / tắt','1':'Giữ để xem'},update.hold?'1':'0','Giữ phím')}</div>
      ${['Bật hoặc ẩn lớp phủ','Quét màn hình','Bật hoặc tắt nhấp xuyên'].map((label,i)=>
        `<div class="setting">${label}${select('hk-'+i,keyChoices,String(update.shortcuts[i]),label)}</div>`).join('')}
      <div class="setting"><b>Bộ trang bị LoL</b><button class="btn" data-act="export-items">${icon('Download',15)}Xuất Item Set (${esc(hero.name)})</button></div>
      <p class="muted">Chỉ dùng LCU API, Live Client Data API (127.0.0.1:2999) và chụp màn hình. Không inject hay đọc bộ nhớ game. Đặt LoL ở chế độ Không viền hoặc Cửa sổ.</p>
      ${update.badKeys?.length?`<p class="alert">Phím tắt bị trùng: ${esc(update.badKeys.join(', '))}. Chọn một tổ hợp khác trong phần Phím tắt.</p>`:!update.keys?'<p class="alert">Có phím tắt đang được ứng dụng khác dùng. Hãy kiểm tra phím tắt rồi mở lại.</p>':''}
      ${update.debug?'<p class="muted">Chế độ gỡ lỗi đang bật (tìm thấy debug.txt).</p>':''}`:'<p class="muted">Mở ARAM-Mayhem-VN.exe để dùng lớp phủ luôn nổi, kết nối LCU/Live API, phím tắt toàn hệ thống và kiểm tra cập nhật tự động.</p>'}
    <h3>${update.version?'Ứng dụng v'+esc(update.version)+' · ':''}Bản ${D.patch}</h3>
    <p class="muted">Mẫu AramHex ngày ${date(D.sample)} · ARAM Mayhem ngày ${date(D.updated)}</p>
    ${native?'<p class="muted">Kiểm tra dữ liệu và phiên bản ứng dụng lúc khởi động, sau đó theo lịch bên dưới. Không tự tải lại khi đang chọn tướng hoặc trong trận.</p>':''}
    ${update.releaseFailed?'<p class="muted">Chưa kiểm tra được bản phần mềm trên GitHub. Cập nhật dữ liệu vẫn hoạt động riêng.</p>':''}
    ${update.available?`<div class="setting"><small>Đã tải v${esc(update.available)}.</small><button class="btn primary" data-act="restart">${icon('RefreshCw',15)}Khởi động lại ngay</button></div>`:''}
    ${native?`<div class="setting">Tự kiểm tra ${select('interval',{'1':'Mỗi giờ','3':'Mỗi 3 giờ','6':'Mỗi 6 giờ','12':'Mỗi 12 giờ','24':'Mỗi ngày','0':'Chỉ thủ công'},String(update.interval),'Lịch kiểm tra')}</div>
    <div class="setting" id="status">${updateStatus()}<button class="btn" data-act="update" ${update.kind==='running'?'disabled':''}>${icon('RefreshCw',15)}Kiểm tra ngay</button></div>`:''}
    <p class="muted">${M.heroIDs.length} tướng · ${M.augIDs.length} lõi · ${D.combos.length} combo · ${num(D.matches)} trận trong mẫu TQ.</p>
    <h3>Nguồn và giấy phép</h3>
    <p>Dữ liệu từ ${link('https://arammayhem.com/data/','arammayhem.com')} (${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}). Đã lọc các combo và bổ sung tên tiếng Việt.</p>
    <p>Thống kê máy chủ Trung Quốc đến ${date(D.sample)} từ ${link('https://github.com/czgreat/aramhex-data','czgreat/aramhex-data')} (${link('https://creativecommons.org/licenses/by-nc/4.0/','CC BY-NC 4.0')}). Dùng cho mục đích phi thương mại. Số trận và số trận thắng được dùng để tính tỉ lệ, chênh lệch và thứ hạng.</p>
    <p>Tham khảo ${link('https://aramhex.com/','AramHex')} và ${link('https://github.com/czgreat/aramhex','mã nguồn MIT')} cho cách so sánh lõi, giày, đồ khởi đầu và kỹ năng. Hình ảnh và dữ liệu tiếng Việt © Riot Games qua Data Dragon ${D.version} và ${link('https://www.communitydragon.org/','CommunityDragon')}. Một số mô tả đã rút gọn.</p>
    <p class="muted">Công cụ độc lập, không được Riot Games bảo trợ. Ảnh quét xử lý trên thiết bị. Chỉ phím lưu mẫu lỗi mới ghi ảnh ra tệp.</p>
  </div>`;
}
let timings;
function measurementText(){
  return timings?.count?`Tự quét · ${timings.count} lượt gần nhất · Trung vị ${timings.median} ms · P95 ${timings.p95} ms`:'Chưa có số đo từ lúc chụp đến khi đặt nhãn.';
}
function settings() {if(native)send('timings');show('settings','Cài đặt & dữ liệu',preferences());}
let hoverTimer;
function showTip(el) {
  if(!el||window.matchMedia('(hover: none)').matches) return;
  const [name,desc,ratesText]=explain(el.dataset.tip);
  (modal.open?modal:document.body).appendChild(tip);
  tip.innerHTML=`<b>${esc(name)}</b>${desc}${ratesText?`<p class="tooltip-rate">${ratesText}</p>`:''}`;
  tip.hidden=false;
  const rect=el.getBoundingClientRect(),bounds=modal.open?modal.getBoundingClientRect():{left:0,top:0};
  const x=Math.max(7,Math.min(innerWidth-tip.offsetWidth-7,rect.left+rect.width/2-tip.offsetWidth/2));
  const y=rect.top-tip.offsetHeight-10>5 ? rect.top-tip.offsetHeight-10 : Math.min(innerHeight-tip.offsetHeight-5,rect.bottom+10);
  tip.style.left=x+'px';tip.style.top=y+'px';
}
function hideTip(){ clearTimeout(hoverTimer);tip.hidden=true; if(tip.parentElement===modal)document.body.appendChild(tip); }
function goTo(p) {
  route=p; dismiss(); render(); window.scrollTo(0,0);
}
const pendingTitles=new Map(), titleCache=new Map();
let titleToken=0, fourth=false, latestFrame=0, activeReading=null;
function readTitles(crops,timeout=1550,preview=null){
  if(!native||update.ocr===false||!update.ocrLanguages)return Promise.resolve([]);
  const cacheKey=crops.join('|');
  if(titleCache.has(cacheKey))return Promise.resolve(titleCache.get(cacheKey));
  preview?.();
  if(activeReading?.key===cacheKey)return activeReading.promise;
  const token=++titleToken;
  const promise=new Promise(resolve=>{
    const done=readings=>{
      clearTimeout(timer);pendingTitles.delete(token);
      if(readings.length&&readings.some(list=>list.some(Boolean))){
        titleCache.set(cacheKey,readings);
        if(titleCache.size>6)titleCache.delete(titleCache.keys().next().value);
      }
      resolve(readings);
    };
    const timer=setTimeout(()=>done([]),timeout);
    pendingTitles.set(token,done);
    send('titles:'+JSON.stringify({token,crops}));
  });
  activeReading={key:cacheKey,token,promise};
  promise.then(()=>{if(activeReading?.token===token)activeReading=null;});
  return promise;
}
function scanHint(ids){
  const prefix=`Đọc được ${ids.length}/${ids.total} thẻ.`;
  if(ids.slots.some(s=>s.uncertain))return prefix+' Trùng biểu tượng, hãy kiểm tra tên.';
  return prefix+(ids.slots.some(s=>s.ocr)?' Đã đối chiếu tên bằng OCR.':' Hãy kiểm tra tên lõi.');
}
// Keep a confirmed hand across OCR failures and individual noisy frames.
// Keep state within this hero, sample band, offer geometry and foreground period.
let handState=null, pendingChange=null, manualChoices=new Map();
function clearHand(){
  handState=null;pendingChange=null;manualChoices.clear();lastRecognition='';lastSeen=0;
}
// Match the observed title, not just the icon. A manual correction also expires
// on a title change. Preserve small JPEG noise around the same printed strokes.
function sameTitle(s,ref){
  if(!s.title||!ref?.title)return false;
  if(s.title===ref.title)return true;
  const a=atob(s.title),b=atob(ref.title);
  if(a.length!==512*64||a.length!==b.length)return false;
  // A one-pixel movement of the card can shift this enlarged crop by 2–3
  // pixels. Align the ink first, retaining the same strict overlap threshold.
  let na=0,nb=0,ax=0,ay=0,bx=0,by=0,common=0;
  for(let i=0;i<a.length;i++){
    const l=a.charCodeAt(i)<150,r=b.charCodeAt(i)<150;
    if(l){na++;ax+=i%512;ay+=i>>9;}
    if(r){nb++;bx+=i%512;by+=i>>9;}
    if(l&&r)common++;
  }
  if(Math.min(na,nb)<120||Math.min(na,nb)<.88*Math.max(na,nb))return false;
  if(common>.88*(na+nb-common))return true;
  const dx=Math.round(bx/nb-ax/na),dy=Math.round(by/nb-ay/na);
  if(Math.abs(dx)>5||Math.abs(dy)>5||(!dx&&!dy))return false;
  common=0;
  for(let i=0;i<a.length;i++){
    if(a.charCodeAt(i)>=150)continue;
    const x=i%512+dx;
    if(x>=0&&x<512&&b.charCodeAt(i+dy*512+dx)<150)common++;
  }
  return common>.88*(na+nb-common);
}
function previousTitle(card,total){
  if(!handState||handState.scope!==heroId+'|'+band+'|'+total||performance.now()-handState.time>=2000)return null;
  const ref=handState.ids.slots.find(s=>s.index===card.index);
  return ref&&!ref.uncertain&&ref.ocr&&card.ties.includes(ref.id)&&sameTitle({title:card.crop},ref)?ref:null;
}
function stableHand(ids,frame,fraction){
  const now=performance.now(),scope=heroId+'|'+band+'|'+ids.total;
  const before=handState?.scope===scope&&now-handState.time<2000?handState:null;
  if(!before){pendingChange=null;manualChoices.clear();}
  const prior=before?.ids.slots||[];
  for(const [i,s] of ids.slots.entries()){
    const ref=prior.find(p=>p.index===s.index);
    if(!ref||Math.abs(s.x-ref.x)>.016||Math.abs(s.y-ref.y)>.024||Math.abs(s.step-ref.step)>.015)continue;
    s.x=ref.x;s.y=ref.y;s.step=ref.step;
    const choice=manualChoices.get(s.index);
    const unchanged=sameTitle(s,ref);
    if(!unchanged)manualChoices.delete(s.index);
    if(choice&&unchanged&&s.choices.includes(choice)){
      s.id=ids[i]=choice;s.uncertain=false;
    }else if(unchanged&&s.uncertain&&!ref.uncertain&&s.choices.includes(ref.id)){
      s.id=ids[i]=ref.id;s.uncertain=false;s.ocr=ref.ocr;
    }
    if(s.choices.length>1)ids.alternatives[s.id]=s.choices;
  }
  if(new Set(ids).size!==ids.length)return null;
  const code=ids.slots.map(s=>s.index+'='+s.id).join(',');
  const changed=ids.slots.filter(s=>!prior.some(p=>s.index===p.index&&s.id===p.id));
  // A confirmed new name on a shared icon is sufficient. For a single
  // unverified icon replacement, mask just that badge until the next pulse.
  if(before&&prior.length===ids.slots.length&&changed.length===1&&pendingChange!==code&&
      !changed[0].ocr&&!changed[0].uncertain){
    pendingChange=code;
    changed[0].uncertain=true;
    sendLabels(ids,frame,fraction,true);
    send('retry:'+frame);return null;
  }
  pendingChange=null;handState={scope,ids,frame,fraction,time:now};
  return ids;
}
function sendLabels(ids,frame,fraction=1,preview=false){
  if(!mini||!native||!frame||update.cards==='panel'||ids.slots.length!==ids.length)return false;
  const rows=M.compare(hero,ids),{verdicts}=adviceFor(rows);
  const hasUnresolved=ids.length<ids.total||ids.slots.some(s=>s.uncertain);
  const cards=rows.map((r,i)=>{
    const {x,y,step,uncertain,key}=ids.slots[i];
    const binding=A[r.id].slot||(A[r.id].ability?key:'')||'';
    const name=A[r.id].name;
    const grade=M.augGrade(r);
    const d=Number(r.delta?.toFixed(1));
    const pp=Number.isFinite(d)?`${d>0?'+':''}${d.toFixed(1).replace('.',',')} pp`:'';
    const stat=r.position?`#${r.position}/${r.total} · ${gamesLabel(r)}`:'Chưa có mẫu';
    const warning=r.thin==='too_few'||r.allCount&&r.allCount<1000;
    const combo=uncertain?'':M.synergy(heroId,held,r.id);
    const tentative=hasUnresolved&&r.verdict!=='unknown';
    return {layout:ui.badge,contrast:ui.contrast,advice:uncertain?'Chưa rõ tên':(binding?binding+' · ':'')+(combo||(tentative?'Tham khảo':verdicts[r.verdict])),
      id:uncertain?'':r.id,name:uncertain?'':name,grade:uncertain?'':grade,slot:uncertain?'':binding,x,y:y*fraction,step,verdict:uncertain?'check':tentative?'ok':r.verdict,
      label:uncertain?'Chưa rõ tên lõi':`${grade?grade+' · ':''}${binding?binding+' · ':''}${tentative?'Tham khảo':verdicts[r.verdict]}${warning?' · Mẫu ít':''}`,
      summary:uncertain?hotkey(1):r.rate==null?name:`${pct(r.rate).replace('&lt;','<')}   ${pp}`,
      stats:uncertain?'Chọn tên thủ công':combo?combo+' · '+stat:stat,items:r.id==='3081'&&!uncertain?hero.destiny.slice(0,3):[]};
  });
  send('labels:'+JSON.stringify({frame,version:D.version,cards,preview}));
  return true;
}
function scanCards(source,auto,frame,fraction=1){
  let pending;
  return MayhemScanner.recognize(source,hero,auto,
    crops=>readTitles(crops,frame?325:1550,()=>{
      if(frame&&frame!==latestFrame)return;
      const changed=pending?.slots.some(s=>s.uncertain&&
        !sameTitle(s,handState?.ids.slots.find(p=>p.index===s.index)));
      if(pending&&frame&&(!auto||!handState||changed))sendLabels(pending,frame,fraction,true);
      // A reroll can arrive while the previous title is still being read.
      if(auto&&frame)send('next:'+frame);
    }),ids=>{pending=ids;},auto&&frame?previousTitle:null);
}
async function scanImage(source,frame=0) {
  if(scanBusy) return;
  let skip=false;
  if(!frame)saveSelections([]);
  alternatives={};fourth=false;
  scanBusy=true; quickHint='Đang nhận diện biểu tượng trên thiết bị…'; if(!frame)comparison();
  try {
    const result=await scanCards(source,false,frame);
    if(frame&&latestFrame!==frame){skip=true;return;}
    if(result.nonAugment){
      skip=!!frame;
      clearHand();send('notCards');quickHint='Đây là gói chỉ số.';return;
    }
    if(!result.length) throw Error('Không nhận ra thẻ. Thử cắt sát cả nhóm thẻ hoặc nhập tên lõi.');
    alternatives=result.alternatives||{};
    if(frame)clearHand();
    if(frame)handState={scope:heroId+'|'+band+'|'+result.total,ids:result,frame,fraction:1,time:performance.now()};
    saveSelections(result);
    if(frame)noteChoices(result);
    sendLabels(result,frame);
    quickHint=scanHint(result);
  }catch(e) {
    saveSelections([]);
    quickHint=e.message?.startsWith('Không')?e.message:'Không đọc được ảnh. Hãy thử ảnh khác hoặc nhập tên lõi.';
  }finally{
    scanBusy=false;
    if(!skip&&(frame||popup==='compare'))comparison();
    if(frame&&!skip)send('manualResult');
  }
}
// Changes in array order alone must never move a portrait under the cursor.
function arrange(previous,ids,capacity){
  const free=new Set(ids);
  const slots=Array.from({length:Math.max(capacity,ids.length)},(_,i)=>{
    const prior=previous?.[i];return prior&&free.delete(prior)?prior:'';
  });
  for(const id of free)slots[slots.indexOf('')]=id;
  return slots;
}
function roster(info){
  const team=[...new Set(info.team)].filter(id=>heroes[id]);
  const bench=[...new Set(info.bench)].filter(id=>heroes[id]&&!team.includes(id));
  const mine=info.mine||(team.includes(lobby?.mine)?lobby.mine:'');
  const cells=arrange(lobby?.cells,team,5), seats=arrange(lobby?.seats,bench,10);
  return {mine,cells,seats,team:cells.filter(Boolean),bench:seats.filter(Boolean)};
}
function seat(row,id,i,top){
  const reserve=row==='bench',me=id&&id===lobby.mine;
  const swap=reserve&&native&&update.phase==='ChampSelect'&&update.lcuConnected;
  if(!id)return `<div class="pick-space" data-seat="${row}" data-slot="${i}"></div>`;
  const h=heroes[id],gradeText=M.grade(h.rank);
  const tag=reserve?'button':'div';
  const action=reserve?`data-act="${swap?'swap-bench':'hero'}"`:'';
  const name=`${swap?'Đổi sang ':''}${esc(h.name)} · Bậc ${gradeText} · ${pct(h.win)} · #${h.rank}`;
  return `<${tag} data-seat="${row}" data-slot="${i}" data-id="${id}" ${action} title="${name}" aria-label="${name}" class="pick-spot ${me?'mine':''} ${top.has(id)?'suggested':''}">
    <span class="face">${img('portraits',id)}${grade(h)}${favorites.includes(id)?'<i class="pinned-star" aria-label="Yêu thích">★</i>':''}</span>
    <b>${esc(h.name)}</b><small>${pct(h.win)}</small>
    ${reserve?`<em>${swap?'Đổi':'Xem'}</em>`:''}
  </${tag}>`;
}
function inspectSeat(id){
  const box=$('#mini-lobby .comp-sug');
  if(!box||!lobby)return;
  const h=heroes[id],me=heroes[lobby.mine];
  if(!h){box.innerHTML=lobbyHint();return;}
  const best=M.searchAugments('','',h,'','score',{minGames:3000}).slice(0,2);
  box.innerHTML=`<div class="quick-hero"><div><b>${esc(h.name)} · #${h.rank}</b> ${me&&me!==h?delta(h.win-me.win):pct(h.win)}
    <small>${best.map(k=>esc(A[k].name)).join(' · ')}</small></div>
    ${h.core[0].items.map(k=>img('items',k,'',I[k].name)).join('')}</div>`;
}
function lobbyHint(){
  if(!lobby.bench.length)return 'Chưa có tướng ở ghế chờ.';
  const favs=lobby.bench.filter(id=>favorites.includes(id));
  return favs.length?`<b class="favorite-note">★ ${favs.map(id=>esc(heroes[id].name)).join(', ')}</b>`:
    'Rê chuột lên tướng để so sánh, xem lõi và trang bị.';
}
function lobbyPanel(){
  const analysis=M.analyzeTeam(lobby.team,lobby.bench,band);
  const top=new Set(analysis.suggestions.map(s=>s.id));
  const swapOk=native&&update.phase==='ChampSelect'&&update.lcuConnected;
  if(mini){
    const grid=(key,list)=>`<div class="seat-grid ${key}">${list.map((id,i)=>seat(key,id,i,top)).join('')}</div>`;
    return `<section class="team-block"><h3>Đội đã chọn <small>${lobby.team.length}/5</small><span>${lobby.mine?'Viền vàng là bạn':''}</span></h3>
      ${grid('team',lobby.cells)}</section>
      <section class="bench-block"><h3>Ghế chờ <small>${lobby.bench.length}</small><span>${swapOk?'Bấm tướng để đổi':'Bấm tướng để xem'}</span></h3>
      ${grid('bench',lobby.seats)}</section>
      <div class="comp-sug">${lobbyHint()}</div>`;
  }
  const row=(name,ids,canSwap=false)=>!ids?.length?'':`<div class="bench-row"><small>${name}</small><div>${ids.map(id=>{
    const rec=canSwap?analysis.suggestions.find(s=>s.id===id):null;
    return `<button class="${rec?'suggest-bench':''}" data-act="hero" data-id="${id}" title="${esc(heroes[id].name)} · Bậc ${M.grade(heroes[id].rank)} · ${pct(heroes[id].win)} thắng · #${heroes[id].rank}">${img('portraits',id)}<small>${M.grade(heroes[id].rank)} ${pct(heroes[id].win)}</small>${swapOk&&canSwap?`<span class="swap-tag" data-act="swap-bench" data-id="${id}">Đổi</span>`:''}</button>`;
  }).join('')}</div></div>`;
  const sugHtml=analysis.suggestions.length?`<div class="comp-sug">Gợi ý theo bậc: ${analysis.suggestions.map(s=>`${grade(heroes[s.id])} <b>${esc(heroes[s.id].name)}</b> (${pct(s.win)})`).join(' · ')}</div>`:'';
  return `${row('Đồng đội',lobby.team,false)}${row('Ghế chờ',lobby.bench,true)}${sugHtml}`;
}
function startLiveTicker() {
  if(liveTimer) return;
  liveTimer=setInterval(()=>{
    if(!liveData?.inhibitors?.length) {clearInterval(liveTimer);liveTimer=null;return;}
    const now=Date.now(), elapsed=(now-lastLiveTick)/1000;
    lastLiveTick=now;
    liveData.inhibitors=liveData.inhibitors.map(x=>({...x,remaining:Math.max(0,x.remaining-elapsed)})).filter(x=>x.remaining>0);
    if(liveData.gameTime!=null) liveData.gameTime+=elapsed;
    const strip=$('.inhib-strip');
    if(strip) strip.outerHTML=inhibStrip()||'';
    else if(liveData.inhibitors.length){
      if(mini&&$('#mini-clock'))$('#mini-clock').innerHTML=inhibStrip();else render();
    }
  },1000);
}
function applyLivePayload(msg) {
  const mapIds=arr=>(arr||[]).map(x=>M.heroByCode(typeof x==='object'?(x.id||x.code||x.raw):x)).filter(Boolean);
  const mine=M.heroByCode(msg.mine);
  const team=mapIds(msg.team);
  const bench=mapIds(msg.bench);
  const enemies=(msg.enemies||[]).map(e=>({id:M.heroByCode(e.id||e.code||e.raw),items:(e.items||[]).map(String)})).filter(e=>e.id);
  const allies=(msg.allies||[]).map(e=>({id:M.heroByCode(e.id||e.code||e.raw),items:(e.items||[]).map(String)})).filter(e=>e.id);
  const prevPhase=liveData?.phase,prevLobby=lobby,hadInhibitors=!!liveData?.inhibitors?.length;
  const oldEnemies=liveData?.enemies,oldItems=liveData?.inventory,oldGold=liveData?.gold;
  const inventory=mine?(msg.inventory||allies.find(a=>a.id===mine)?.items||[]).map(String):[];
  const gold=mine&&Number.isFinite(msg.gold)?Math.floor(msg.gold):null;
  if(msg.phase==='ChampSelect'||msg.phase==='Lobby')recentHand=null;
  liveData={source:msg.source,phase:msg.phase,inventory,gold,mine,gameMode:msg.gameMode,gameTime:msg.gameTime||0,team,bench,enemies,allies,inhibitors:msg.inhibitors||[]};
  lastLiveTick=Date.now();
  if(liveData.inhibitors.length) startLiveTicker();
  if(msg.source==='lcu'&&msg.phase==='ChampSelect'){
    if(!team.length&&!bench.length&&prevLobby)return;
    lobby=roster({team,bench,mine});
    if(mini&&ui.favoriteSound&&lobby.bench.some(k=>favorites.includes(k)&&!prevLobby?.bench.includes(k)))send('favoriteSound');
    if(!prevLobby||prevPhase!=='ChampSelect')pane='lobby';
  }else if(msg.source==='live'||msg.phase!=='ChampSelect'&&prevPhase==='ChampSelect'){
    lobby=null;
  }
  if(msg.phase&&msg.phase!==prevPhase&&(msg.phase==='ChampSelect'||msg.phase==='None'||msg.phase==='Lobby')){
    if(msg.phase!=='ChampSelect') lobby=null;
  }
  if(mini&&prevLobby&&!lobby)pane='build';
  if(mini&&msg.phase==='InProgress'&&prevPhase!=='InProgress')pane='build';
  if(!mini&&msg.source==='lcu'&&msg.phase==='ChampSelect'&&mine&&update.autoSpells&&lastAutoSpellHero!==mine){
    lastAutoSpellHero=mine;
    const h=heroes[mine];
    if(h?.sums?.[0]) send('applySpells:'+spellOrder(h.sums[0]).join('+'));
  }
  if(msg.phase!=='ChampSelect') lastAutoSpellHero='';
  if(prevPhase&&prevPhase!=='ChampSelect'&&msg.phase==='ChampSelect'&&held.length){
    held=[];save('held',[]);
  }
  if(mine&&mine!==heroId&&(!popup||popup==='compare')){
    switchHero(mine,route!=='history',false);
    return;
  }
  if(lobby&&prevLobby&&msg.phase==='ChampSelect'&&prevPhase===msg.phase){
    if(JSON.stringify(lobby)===JSON.stringify(prevLobby))return;
    if(mini){
      const box=$('#mini-lobby');
      if(box){
        const next=document.createElement('div');next.innerHTML=lobbyPanel();
        for(const part of ['.team-block h3','.bench-block h3','.comp-sug','.seat-grid.team','.seat-grid.bench']){
          const before=$(part,box),after=$(part,next);
          if(!before||!after)continue;
          if(!part.startsWith('.seat-grid')||before.children.length!==after.children.length){
            if(before.innerHTML!==after.innerHTML)before.innerHTML=after.innerHTML;
          }else for(let i=0;i<before.children.length;i++){
            const slot=before.children[i],updated=after.children[i];
            if(!slot.isEqualNode(updated)){
              const fresh=updated.dataset.seat==='bench'&&updated.dataset.id&&!prevLobby.bench.includes(updated.dataset.id);
              const node=updated.cloneNode(true);slot.replaceWith(node);
              if(fresh&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
                node.animate([{boxShadow:'inset 0 0 0 2px #81e3ff'},{boxShadow:'none'}],{duration:1400});
            }
          }
        }
        const hovered=$('.pick-spot:hover',box);
        if(hovered)inspectSeat(hovered.dataset.id);
      }
      return;
    }
    const slot=$('.home-lobby');
    if(slot){slot.innerHTML=lobbyPanel();return;}
  }
  const sameOpponents=JSON.stringify(oldEnemies)===JSON.stringify(enemies);
  if(!mini&&msg.phase==='InProgress'&&prevPhase===msg.phase&&sameOpponents&&hadInhibitors===!!liveData.inhibitors.length){
    const pill=$('.controls .live-pill');
    if(pill&&update.liveConnected)pill.textContent='Trong trận · '+fmtTime(liveData.gameTime);
    return;
  }
  if(mini&&prevPhase===msg.phase&&!lobby&&msg.phase==='InProgress'){
    if($('#mini-clock'))$('#mini-clock').innerHTML=inhibStrip();
    if(pane!=='build')return;
    if(JSON.stringify(oldItems)===JSON.stringify(inventory)&&sameOpponents){
      if(gold!==oldGold&&$('.next-buy b')){
        const core=hero.core[buildSet]||hero.core[0];
        $('.next-buy b').innerHTML=purchaseText(M.shopping(core.items,inventory,gold));
      }
      return;
    }
    const current=$('.loadout');
    if(current){
      const next=loadout();
      const stage=document.createElement('div');stage.innerHTML=next;
      if(current.isEqualNode(stage.firstElementChild))return;
      const y=current.scrollTop;current.replaceWith(stage.firstElementChild);$('.loadout').scrollTop=y;
      return;
    }
  }
  if(!popup||popup==='settings') render();
}
function exportItemSet() {
  const core=hero.core[buildSet]||hero.core[0];
  const blocks=[
    {type:'Khởi đầu',items:(hero.start[0]?.items||[]).map(id=>({id:String(id),count:1}))},
    {type:`Cốt lõi (${pct(core.win*100)} thắng)`,items:core.items.map(id=>({id:String(id),count:1}))},
    {type:'Giày',items:hero.boots.slice(0,3).map(x=>({id:String(x.item),count:1}))},
    {type:'Tình huống',items:hero.situational.filter(id=>!core.items.includes(id)).slice(0,6).map(id=>({id:String(id),count:1}))}
  ];
  if(hero.destiny.length) blocks.push({type:'Vũ Khí Định Mệnh · Món đầu',items:hero.destiny.map(id=>({id:String(id),count:1}))});
  const payload={code:hero.code,title:`ARAM Mayhem VN · ${hero.name}`,blocks};
  send('exportItems:'+JSON.stringify(payload));
}
async function processScene(msg){
  if(scanBusy)return;
  const autoGame=msg.automatic&&msg.scene==='game';
  if(!autoGame)scanBusy=true;
  try{
    if(msg.scene==='lobby'){
      const info=await MayhemScanner.champions(msg.value);
      if(msg.frame!==latestFrame||msg.automatic&&update.lcuConnected&&update.phase==='ChampSelect')return;
      if(info.team.length+info.bench.length<2){
        if(!msg.automatic)toast('Không nhận ra tướng. Nhấn vào tên tướng để chọn.');
        send('miss');return;
      }
      const code=JSON.stringify([info.team,info.bench,info.mine]);
      if(lastRecognition!==code){
        lobby=roster(info);pane='lobby';lastRecognition=code;
        if(info.mine&&info.mine!==heroId&&(!popup||popup==='compare'))switchHero(info.mine);
        else render();
      }
      send('found');
    }else{
      const ids=await scanCards(msg.value,true,msg.frame,msg.fraction);
      if(msg.frame!==latestFrame)return;
      if(ids.nonAugment){clearHand();send('notCards');return;}
      if(ids.length<2){if(ids.ambiguous){clearHand();send('notCards');}else send('miss');return;}
      if(!stableHand(ids,msg.frame,msg.fraction))return;
      const code=heroId+':'+band+':'+update.cards+':'+ids.join('-')+':'+ids.slots.map(s=>+s.uncertain).join('');
      noteChoices(ids);
      const labels=sendLabels(ids,msg.frame,msg.fraction);
      const compact=labels&&update.cards==='smart';
      if(code!==lastRecognition||Date.now()-lastSeen>9000){
        if(popup&&popup!=='compare')return;
        lobby=null;lastRecognition=code;fourth=false;
        alternatives=ids.alternatives||{};
        quickHint=scanHint(ids);
        saveSelections(ids);
        if(!compact||popup==='compare')comparison();
      }
      if(!compact&&!popup)comparison();
      lastSeen=Date.now();send(compact?'cardsOnly':'found');
    }
  }catch{if(msg.frame===latestFrame)send('miss');}finally{if(!autoGame)scanBusy=false;}
}
function floatWindow(){
  if(native) {send('toggle');return;}
  if (popupWindow&&!popupWindow.closed) {popupWindow.close();return;}
  popupWindow=window.open('index.html?overlay','aramFloat','width=392,height=610,popup');
  if(!popupWindow) toast('Trình duyệt đang chặn cửa sổ nhỏ.');
}

const actions={
  pane:id=>{if(viewLabels[id]&&pane!==id){pane=id;render();}},
  'build-set':id=>{
    if(!hero.core[id])return;
    buildSet=Number(id);
    save('sets',{...read('sets',{}),[heroId]:hero.core[id].items.join(',')});
    render();
  },
  'short-build':()=>setUI('shortBuild',!ui.shortBuild),
  'skip-pick':()=>{if(recentHand)recentHand.choices=[];render();},
  'remember-pick':id=>{
    if(!recentHand?.choices.includes(id)||held.includes(id))return;
    recentHand.choices=[];toggleHeld(id);
    toast('Đang cầm '+A[id].name);
  },
  route:goTo, close:dismiss, float:floatWindow, rates, settings, build:buildDetails,
  hide:()=>native?send('hide'):window.close(),
  'quick-scan':()=>send(update.detect?'auto:0':'auto:1'),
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
  tier:id=>{miniTab=id;save('miniTab',id);render();},
  augment:augDetails, item:id=>detail('item',id), skill:id=>detail('skill',id),sum:id=>detail('sum',id),
  'toggle-held':toggleHeld,
  'clear-held':()=>{held=[];save('held',[]);render();},
  'opacity-cycle':()=>native?send('cycleOpacity'):toast('Chỉ áp dụng cho cửa sổ lớp phủ Windows.'),
  'apply-spells':()=>{const s=spellOrder(hero.sums[0]);send('applySpells:'+s.join('+'));},
  examples:()=>send('openExamples'),
  'net-start':()=>{
    ui={...ui,badge:'quick',bench:'slim',shortBuild:true,favoriteSound:false};
    save('ui',ui);send('netPreset');render();toast('Đã bật thiết lập quán net.');
  },
  'profile-save':()=>send('profileSave:'+JSON.stringify(profile())),
  'profile-open':()=>send('profileOpen'),
  'record-augment':id=>{
    const [champ,aug]=id.split('-');
    const a=A[aug],h=heroes[champ],r=M.stats(h,aug);
    show('record-augment',esc(a.name),`<div class="line">${img('portraits',champ,'avatar')}${esc(h.name)} ${augTier(r)} ${pct(r.rate)} · ${gamesLabel(r)}</div><p class="muted">${esc(a.description)}</p>`);
  },
  'hist-refresh':()=>send('history:refresh'),
  'hist-hero':id=>{journal.choose('hero',id);render();},
  'hist-reset':()=>{journal.choose('hero','');journal.choose('result','');render();},
  'hist-store':()=>{
    const v=journal.view();
    if(!v.connected)return;
    if(!v.persist){journal.save(true);render();return;}
    show('delete-history','Xóa bản lưu trên máy',`<p class="muted">Chỉ xóa bản lưu có trên máy này của ${esc(v.name)}. Bạn vẫn có thể đồng bộ lại với League Client.</p>
      <div class="dialog-actions"><button class="btn" data-act="close">Hủy</button><button class="btn primary" data-act="hist-remove">Xóa bản lưu</button></div>`);
  },
  'hist-remove':()=>{journal.save(false);dismiss();render();},
  'export-items':exportItemSet,
  'swap-bench':id=>{if(native)send('swapBench:'+id);},
  restart:()=>send('restart'),
  fourth:()=>{fourth=true;comparison();$('#compare-query')?.focus();},
  compare:()=>{fourth=false;compareQuery='';dialogRarity='';quickHint='';comparison();},
  'compare-from':id=>{if(!selected.includes(id)) saveSelections([...selected.slice(0,3),id]);actions.compare();},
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
  if(btn){
    if(btn.dataset.act==='swap-bench') event.stopPropagation();
    hideTip();actions[btn.dataset.act]?.(btn.dataset.id);
  }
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
  if(e.target.id.startsWith('hk-')){send('hotkey:'+e.target.id.slice(3)+':'+v);return;}
  if(e.target.id.startsWith('alias-')){
    const old=e.target.id.slice(6);
    if(!v)return;
    if(selected.includes(v)&&v!==old){e.target.value=unresolved.has(old)?'':old;toast('Lõi này đã có trong danh sách.');return;}
    unresolved.delete(old);
    if(handState){
      const i=handState.ids.indexOf(old);
      if(i>=0){
        const slot=handState.ids.slots[i];
        manualChoices.set(slot.index,v);slot.id=handState.ids[i]=v;slot.uncertain=false;
        sendLabels(handState.ids,handState.frame,handState.fraction);
      }
    }
    if(handState)noteChoices(handState.ids);
    alternatives[v]=alternatives[old];saveSelections(selected.map(id=>id===old?v:id));comparison();return;
  }
  switch(e.target.id){
    case 'badge':case 'bench':setUI(e.target.id,v);break;
    case 'contrast':setUI('contrast',v==='1');break;
    case 'favorite-sound':setUI('favoriteSound',v==='1');break;
    case 'examples':send('examples:'+v);break;
    case 'auto':send('auto:'+v);break;
    case 'lcu':send('lcu:'+v);break;
    case 'auto-lobby':send('autoLobby:'+v);break;
    case 'auto-spells':send('autoSpells:'+v);break;
    case 'cards':send('cards:'+v);break;
    case 'ocr':send('ocr:'+v);break;
    case 'hist-champ':journal.choose('hero',v);render();break;
    case 'hist-result':journal.choose('result',v);render();break;
    case 'lobby-corner':send('lobbyCorner:'+v);break;
    case 'hold-mode':send('hold:'+v);break;
    case 'pos-lock':send('positionLock:'+v);break;
    case 'period':send('period:'+v);break;
    case 'exit-client':send('exitWithClient:'+v);break;
    case 'auto-hide':send('autoHide:'+v);break;
    case 'tray':send('tray:'+v);break;
    case 'ov-size':send('size:'+v);break;
    case 'ov-corner':send('corner:'+v);break;
    case 'flash':flashSlot=v;save('flash',v);if(native)send('flash:'+v);render();if(popup==='build')buildDetails();break;
    case 'sample':case 'band':changeBand(v);break;
    case 'scope':libraryScope=v;if(v!=='hero')libPos=false;render();break;
    case 'l-sort':libSort=v;save('libSort',v);$('#library').innerHTML=libraryRows();break;
    case 'l-min':libMin=Number(v)||0;save('libMin',libMin);$('#library').innerHTML=libraryRows();break;
    case 'l-pos':libPos=v==='1';save('libPos',libPos);$('#library').innerHTML=libraryRows();break;
    case 'order':order=v;save('order',v);if(mini)render();else $('#columns').innerHTML=columns();break;
    case 'r-sort':sort=v;save('sort',v);$('#board').innerHTML=rankRows();break;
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
for(const type of ['mouseover','mouseout','focusin','focusout'])document.addEventListener(type,e=>{
  const el=e.target.closest('.pick-spot');
  if(el&&!el.contains(e.relatedTarget))inspectSeat(type==='mouseover'||type==='focusin'?el.dataset.id:null);
});
document.addEventListener('mouseover',e=>{
  const el=e.target.closest('[data-tip]');
  if(!el||el.contains(e.relatedTarget))return;
  if(!mini){showTip(el);return;}
  clearTimeout(hoverTimer);
  hoverTimer=setTimeout(()=>{if(el.isConnected&&el.matches(':hover'))showTip(el);},310);
});
document.addEventListener('mouseout',e=>{const el=e.target.closest('[data-tip]');if(el&&!el.contains(e.relatedTarget))hideTip();});
document.addEventListener('scroll',hideTip,true);
window.addEventListener('blur',hideTip);
window.addEventListener('paste',e=>{
  const image=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));
  if(image){e.preventDefault();scanImage(image);}
});
window.addEventListener('storage',e=>{
  if(e.key==='vn.sets'){buildSet=rememberedSet(heroId);render();return;}
  if(e.key==='vn.ui'){
    ui={...uiDefaults,...read('ui',{})};
    if(handState)sendLabels(handState.ids,handState.frame,handState.fraction);
    render();return;
  }
  if(!['vn.champion','vn.band','vn.favorites','vn.compare','vn.recent','vn.order','vn.held','vn.flash'].includes(e.key))return;
  if(e.key==='vn.recent'){recent=read('recent',[]);return;}
  if(e.key==='vn.champion'&&heroId===read('champion','157'))return;
  if(e.key==='vn.champion'||e.key==='vn.band'){clearHand();unresolved.clear();}
  if(e.key==='vn.compare'&&popup!=='compare'){
    unresolved.clear();
    selected=read('compare',[]).filter(id=>A[id]);
    if(!mini&&$('#columns'))$('#columns').innerHTML=columns();
    return;
  }
  order=read('order','win');
  flashSlot=read('flash','F')==='D'?'D':'F';
  const sharedId=validHero(read('champion','157'));if(sharedId!==heroId){buildSet=rememberedSet(sharedId);recentHand=null;}
  heroId=sharedId;band=read('band','all');
  heroes=M.views[band];hero=heroes[heroId];
  favorites=read('favorites',[]);selected=read('compare',[]).filter(k=>A[k]);recent=read('recent',[]);held=read('held',[]).filter(k=>A[k]);
  if(e.key==='vn.champion')dismiss();
  else if(popup==='compare')comparison();
  else if(e.key==='vn.band'&&popup==='augment')augDetails($('.full',modal)?.dataset.id||$('[data-act="compare-from"]',modal)?.dataset.id);
  else if(e.key==='vn.band'&&popup==='build')buildDetails();
  else if(e.key==='vn.band'&&popup==='settings')settings();
  render();
});
native?.addEventListener('message',e=>{
  const msg=e.data;
  if(!mini&&watchingHistory&&['identity','historyGames','historyState'].includes(msg.type)){
    if(journal.receive(msg)){
      if(msg.type==='identity'&&popup==='delete-history')dismiss();
      render();
    }
    return;
  }
  if(msg.type==='timings'){timings=msg;if($('#scan-ms'))$('#scan-ms').textContent=measurementText();return;}
  if(msg.type==='profile')importProfile(msg.json);
  if(msg.type==='state'){
    update={...update,...msg};
    if(msg.flashSlot==='D'||msg.flashSlot==='F'){flashSlot=msg.flashSlot;save('flash',flashSlot);}
    if(msg.checked)save('checked',msg.checked);
    $('#header').innerHTML=head();
    if(popup==='settings'){
      const panel=$('.modal-content');
      const y=panel.scrollTop; panel.innerHTML=preferences();panel.scrollTop=y;
    }
    if(mini&&msg.locked!==undefined){
      document.body.classList.toggle('locked',msg.locked);
      if($('.mini-footer'))$('.mini-footer').textContent=msg.locked?'Đang nhấp xuyên · '+hotkey(2)+' để thao tác':keyHints();
    }
  }
  if(msg.type==='ocr')pendingTitles.get(msg.token)?.(msg.readings||[]);
  if(msg.type==='live'){
    applyLivePayload(msg);
    if(msg.measure&&mini)send('measured:'+$('.mini-hero').innerText);
  }
  if(msg.type==='actionResult') toast(msg.text);
  if(msg.type==='capture') {
    latestFrame=msg.frame;
    if(msg.scene!=='lobby'&&!msg.automatic)lobby=null;
    const task=msg.scene==='lobby'||msg.automatic?processScene(msg):scanImage(msg.value,msg.frame);
    task.finally(()=>send('done:'+msg.frame));
  }
  if(msg.type==='cancelCapture'){latestFrame=0;clearHand();}
  if(msg.type==='endHand'){latestFrame=0;clearHand();}
  if(msg.type==='gameView'&&mini){lobby=null;pane='build';render();}
  if(msg.type==='reset'){latestFrame=0;clearHand();lobby=null;if(popup==='compare')dismiss();render();}
  if(msg.type==='toast')toast(msg.text);
  if(msg.type==='updated')location.reload();
});
render();send('ready');
if(mini)MayhemScanner.warmup().catch(()=>{});
})();
