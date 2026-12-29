'use strict';
globalThis.MayhemModel = function createModel(data) {
  const {champions, augments, combos, items={}} = data;
  const fold = text => String(text ?? '').toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu, '').replaceAll('đ','d').replace(/[^a-z0-9]+/g, '');
  const lookup = (names, query) => !query || names.some(name => name.includes(query));
  const heroIDs = Object.keys(champions);
  const augIDs = Object.keys(augments);
  const byName = (a,b) => a.localeCompare(b,'vi');
  const aliases = {TwistedFate:'tf', LeeSin:'thầytuchùa', MonkeyKing:'ngộ không',
    Yasuo:'đấng', MasterYi:'yi', JarvanIV:'j4', MissFortune:'mf', AurelionSol:'asol',
    DrMundo:'bác sĩ mundo', TahmKench:'cá trê', XinZhao:'triệu tín', Leblanc:'lb',
    Nunu:'nunu willump', Tristana:'tris', Blitzcrank:'blitz'};
  const heroWords = {}, augWords = {};
  for (const id of heroIDs) {
    const h = champions[id];
    heroWords[id] = [h.name,h.code,h.title,aliases[h.code]].map(fold);
  }
  for (const id of augIDs) {
    const a = augments[id];
    augWords[id] = [a.name, a.en].map(fold);
  }
  const views = {all:champions};
  const bandOf = new WeakMap();
  for (const [band, sample] of Object.entries(data.bands)) {
    views[band] = Object.fromEntries(heroIDs.map(id=>{
      const view={...champions[id],...sample[id]};
      bandOf.set(view,{all:champions[id],k:data.bandK[band]});
      return [id,view];
    }));
  }
  const overall = {};
  for (const id of augIDs) {
    let count=0, wins=0;
    for (const hero of Object.values(champions)) {
      const row=hero.augStats[id];
      if(row) { count+=row.games; wins+=row.wins; }
    }
    overall[id]={count,wins,rate:count ? 100*wins/count : null};
  }
  const grade=(rank,total=heroIDs.length)=>{
    const q=rank/total;
    return q<=.1?'S':q<=.3?'A':q<=.6?'B':q<=.85?'C':'D';
  };
  const augGrade=stat=>stat?.position&&stat?.total?grade(stat.position,stat.total):'';
  const codeMap=new Map(heroIDs.map(id=>[champions[id].code.toLowerCase(),id]));
  const heroByCode=raw=>{
    if(!raw) return null;
    if(champions[String(raw)]) return String(raw);
    const cleaned=String(raw).replace(/^game_character_displayname_/i,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
    return codeMap.get(cleaned)??heroIDs.find(id=>fold(champions[id].name)===fold(raw))??null;
  };
  const orderSpells=(ids,flashSlot='F')=>{
    if(!Array.isArray(ids)||ids.length!==2||!ids.includes('4')) return ids;
    const other=ids.find(k=>k!=='4');
    return flashSlot==='D'?['4',other]:[other,'4'];
  };
  const GW_ITEMS=['3033','3165','3075','6609'];
  const GW_ALL=new Set([...GW_ITEMS,'3123','3916','3076']);
  const HEAL_ROLES=new Set(['Hỗ trợ']);
  const HEAL_CODES=new Set(['Aatrox','Briar','DrMundo','Fiddlesticks','Kayn','Soraka','Swain','Sylas','Vladimir','Warwick','Yuumi','Zac','Nami','Sona','Milio','Senna','Irelia','Volibear']);
  function analyzeTeam(teamIds=[],benchIds=[],band='all') {
    const rows=views[band]??champions;
    const valid=teamIds.map(String).filter(id=>rows[id]);
    const bench=[...new Set(benchIds.map(String).filter(id=>rows[id]&&!valid.includes(id)))];
    const suggestions=bench.map(id=>{
      const h=rows[id];
      return {id,win:h.win,rank:h.rank,grade:grade(h.rank)};
    }).sort((a,b)=>a.rank-b.rank||b.win-a.win).slice(0,3);
    return {suggestions};
  }
  function analyzeEnemies(enemyList=[],hero=null) {
    let ad=0,ap=0,tanks=0,healers=0;
    for(const e of enemyList){
      const id=heroByCode(e.id??e.code??e.name);
      const h=id?champions[id]:null;
      const bought=(e.items||[]).map(String).filter(k=>items[k]);
      let itemAd=0,itemAp=0,itemTank=0,itemHeal=0;
      for(const k of bought){
        const st=items[k].stats||[];
        if(st.some(s=>/Sức Mạnh Công Kích|Sát Lực|Chí Mạng/i.test(s))) itemAd++;
        if(st.some(s=>/Sức Mạnh Phép Thuật/i.test(s))) itemAp++;
        if(st.some(s=>/\bGiáp\b|Kháng Phép/i.test(s)&&!/Xuyên/i.test(s))) itemTank++;
        if(st.some(s=>/Hút Máu|Hồi Máu|Sức Mạnh Hồi Máu/i.test(s))||GW_ALL.has(k)) itemHeal++;
      }
      if(itemAp>itemAd) ap++;
      else if(itemAd>itemAp) ad++;
      else if(h){
        if(h.roles.includes('Pháp sư')||h.roles.includes('Hỗ trợ')) ap++;
        else ad++;
      }
      if(itemTank>=2||(h&&h.roles.includes('Đỡ đòn'))) tanks++;
      if(itemHeal>=1||(h&&(HEAL_CODES.has(h.code)||h.roles.some(r=>HEAL_ROLES.has(r))))) healers++;
    }
    const tags=[];
    if(healers>=2) tags.push({kind:'gw',label:'Đội địch nhiều hồi máu'});
    if(ap>=3) tags.push({kind:'mr',label:`Địch thiên Phép (${ap} AP)`});
    if(ad>=3) tags.push({kind:'armor',label:`Địch thiên Vật lý (${ad} AD)`});
    if(tanks>=2) tags.push({kind:'pen',label:`Địch nhiều Đỡ đòn (${tanks})`});
    const isAp=hero?.roles?.includes('Pháp sư');
    const isTank=hero?.roles?.includes('Đỡ đòn');
    const isArmorItem=id=>(items[id]?.stats||[]).some(s=>/\bGiáp\b/i.test(s)&&!/Xuyên Giáp/i.test(s));
    const isMrItem=id=>(items[id]?.stats||[]).some(s=>/Kháng Phép/i.test(s)&&!/Xuyên Kháng Phép/i.test(s));
    const isPenItem=id=>(items[id]?.stats||[]).some(s=>isAp?/Xuyên Kháng Phép/i.test(s):/Xuyên Giáp/i.test(s));
    const suggested=[];
    const pushUnique=(id,reason)=>{
      if(id&&items[id]&&!suggested.some(x=>x.id===id)) suggested.push({id,reason});
    };
    const pool=hero?.situational||[];
    if(healers>=2){
      const gwFromPool=pool.find(id=>GW_ITEMS.includes(id));
      pushUnique(gwFromPool??(isTank?'3075':isAp?'3165':'3033'),'Chống hồi máu');
    }
    if(ap>=3){const x=pool.find(isMrItem);if(x)pushUnique(x,'Kháng Phép');}
    if(ad>=3){const x=pool.find(isArmorItem);if(x)pushUnique(x,'Giáp');}
    if(tanks>=2){const x=pool.find(isPenItem);if(x)pushUnique(x,isAp?'Xuyên KP':'Xuyên Giáp');}
    return {ad,ap,tanks,healers,tags,suggested:suggested.slice(0,4)};
  }
  function matchCombos(heroId,heldIds=[]) {
    const held=new Set(heldIds.map(String).filter(id=>augments[id]));
    const rows=combos.filter(c=>c.hero===String(heroId));
    const complete=[],almost=[];
    for(const c of rows){
      if(!c.ids.length) continue;
      const missing=c.ids.filter(id=>!held.has(id));
      if(missing.length===0) complete.push(c);
      else if(c.ids.length>=2&&missing.length===1&&held.size>0) almost.push({combo:c,missingId:missing[0]});
    }
    return {complete,almost};
  }
  const computed = new WeakMap();
  // Based on AramHex recommend.py (MIT). Rates stay raw. The recommendation
  // shrinks small samples towards the champion's baseline and blends bands.
  function stats(hero,id) {
    if(!computed.has(hero)) {
      const band=bandOf.get(hero), all=band?.all??hero;
      const rows={}, tiers={};
      for(const key of augIDs) {
        const base=all.augStats[key], local=hero.augStats[key];
        const entry=rows[key]={id:key,count:local?.games??0,allCount:base?.games??0,wins:local?.wins??null,allWins:base?.wins??null,
          rate:null,delta:null,position:null,total:null,score:null,fallback:!!base&&!local};
        if(!base) continue;
        const row=local??base;
        entry.rate=row.win*100;
        entry.delta=entry.rate-(local?hero:all).win;
        const allDelta=(base.win*100-all.win)*base.games/(base.games+300);
        const weight=band&&local ? local.games/(local.games+band.k) : 0;
        const estimate=entry.delta*weight+allDelta*(1-weight);
        entry.score=Number(estimate.toFixed(2));
        entry.rankValue=band ? Math.max(0,Math.min(100,hero.win+estimate)) : entry.rate;
        (tiers[augments[key].rarity]??=[]).push(entry);
      }
      for(const group of Object.values(tiers)) {
        group.sort((a,b)=>b.rankValue-a.rankValue);
        group.forEach((row,i)=>{
          row.position=i && group[i-1].rankValue===row.rankValue ? group[i-1].position : i+1;
          row.total=group.length;
        });
      }
      computed.set(hero,rows);
    }
    return computed.get(hero)[id];
  }
  function searchHeroes(query='',role='',sort='rank',band='all',favs=[]) {
    const q=fold(query), rows=views[band];
    return heroIDs.filter(id=> lookup(heroWords[id],q) &&
      (!role || (role==='fav' ? favs.includes(id) : rows[id].roles.includes(role)))).sort((a,b)=>{
      if (q) {
        const score = id => heroWords[id][0]===q ? 0 : heroWords[id][0].startsWith(q) ? 1 : 2;
        if(score(a)!==score(b)) return score(a)-score(b);
      }
      if(sort==='name') return byName(rows[a].name,rows[b].name);
      if(sort==='pick') return rows[b].pick-rows[a].pick;
      if(sort==='games') return rows[b].games-rows[a].games;
      return rows[a].rank-rows[b].rank;
    });
  }
  function searchAugments(query='', rarity='', hero=null, tag='', order='win', opts={}) {
    const q = fold(query);
    const minGames=opts.minGames||0, positiveOnly=!!opts.positiveOnly;
    const row=id=>hero ? stats(hero,id) : overall[id];
    const ids = augIDs.filter(id => (!rarity || augments[id].rarity===rarity) &&
      (!tag || augments[id].tags.includes(tag)) && lookup(augWords[id],q) &&
      (!minGames || row(id).count>=minGames) &&
      (!positiveOnly || !hero || (row(id).delta!=null && row(id).delta>0)));
    const value=x=>order==='games'?x.count:order==='score'?x.score:order==='pick'?(augments[x.id]?.pick??-1):order==='change'?(augments[x.id]?.change??-999):x.rate;
    // Keep noisy outliers such as a solitary win below well-sampled results.
    const bucket=x=>order==='pick'||order==='change'?0:x.rate==null?3:!x.count?2:x.count<3000?1:0;
    return ids.sort((a,b)=>{
      if(q) {
        const score = id => augWords[id].includes(q) ? 0 : augWords[id].some(s=>s.startsWith(q)) ? 1 : 2;
        if(score(a)!==score(b)) return score(a)-score(b);
      }
      const left=row(a), right=row(b);
      const lv=value({...left,id:a}), rv=value({...right,id:b});
      return bucket(left)-bucket(right) || rv-lv || right.count-left.count || byName(augments[a].name,augments[b].name);
    });
  }
  function searchCombos(query='',hero='',tag='') {
    const q=fold(query);
    return combos.filter(c=>(!hero||c.hero===hero) &&
      (!tag || (tag==='multi'? c.ids.length>1 : c.tags.includes(tag))) &&
      (lookup(heroWords[c.hero],q) || c.ids.some(id=>lookup(augWords[id],q))));
  }
  function prevalence(hero, id) {
    const n=hero.augStats[id]?.games;
    return n && hero.games ? n * 100 / hero.games : null;
  }
  // Only report combinations listed for this champion. A separate signal
  // keeps the recommendation independent of the published win statistics.
  function synergy(heroId,held,id){
    if(!held.length||held.includes(id)||held.length>=4)return '';
    const matches=matchCombos(heroId,held).almost.filter(row=>row.missingId===id);
    if(matches.some(r=>r.combo.tags.some(t=>t==='trap'||t==='bug')))return 'Cân nhắc combo';
    return matches.length?'Đủ combo':'';
  }
  function shopping(core,inventory=[],gold=null){
    const bag=inventory.map(String),owned=[];
    function consume(id){
      const i=bag.indexOf(id);
      if(i<0)return false;
      bag.splice(i,1);return true;
    }
    for(const id of core)owned.push(consume(id));
    const next=core.find((id,i)=>!owned[i]);
    if(!next)return {owned,next:null};
    const choices=[];
    // Spend each owned component only once, including duplicate recipe parts.
    function price(id,depth){
      const it=items[id];
      if(!it||depth>8)return 0;
      if(depth&&consume(id))return 0;
      let cost=it.cost;
      for(const part of it.parts||[]){
        if(items[part])cost-=items[part].cost-price(part,depth+1);
      }
      cost=Math.max(0,cost);
      if(cost>0&&Number.isFinite(gold)&&cost<=gold)choices.push({id,cost,depth});
      return cost;
    }
    const remaining=price(next,0);
    choices.sort((a,b)=>a.depth-b.depth||b.cost-a.cost);
    return {owned,next,remaining,buy:choices[0]||null};
  }
  function compare(hero, ids) {
    const seen = [...new Set(ids.filter(id=>augments[id]))].slice(0,4);
    const rows=seen.map(id=>({...stats(hero,id),verdict:'unknown'}));
    const candidates=rows.filter(row=>row.score!=null);
    const most=Math.max(0,...candidates.map(row=>row.allCount));
    for(const row of candidates) {
      if(most>=1000) {
        if(row.allCount<most*.1) row.thin='too_few';
        else if(row.allCount<1000) row.thin='few';
      }
    }
    const best=candidates.filter(row=>!row.thin).sort((a,b)=>b.score-a.score)[0];
    for(const row of candidates) {
      row.verdict=row===best?'best':row.thin==='too_few'||row.score<-.5||row.score<=best.score-2?'reroll':'ok';
    }
    return rows;
  }
  return {fold, views, stats, overall, grade, augGrade, heroByCode, orderSpells, analyzeTeam, analyzeEnemies, matchCombos, synergy, shopping, heroIDs, augIDs, searchHeroes, searchAugments, searchCombos, compare, prevalence};
};
