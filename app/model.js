'use strict';
globalThis.MayhemModel = function createModel(data) {
  const {champions, augments, combos} = data;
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
  function searchAugments(query='', rarity='', hero=null, tag='', order='win') {
    const q = fold(query);
    const ids = augIDs.filter(id => (!rarity || augments[id].rarity===rarity) &&
      (!tag || augments[id].tags.includes(tag)) && lookup(augWords[id],q));
    const row=id=>hero ? stats(hero,id) : overall[id];
    const value=x=>order==='games'?x.count:order==='score'?x.score:x.rate;
    // Keep noisy outliers such as a solitary win below well-sampled results.
    const bucket=x=>x.rate==null?3:!x.count?2:x.count<3000?1:0;
    return ids.sort((a,b)=>{
      if(q) {
        const score = id => augWords[id].includes(q) ? 0 : augWords[id].some(s=>s.startsWith(q)) ? 1 : 2;
        if(score(a)!==score(b)) return score(a)-score(b);
      }
      const left=row(a), right=row(b);
      return bucket(left)-bucket(right) || value(right)-value(left) || right.count-left.count || byName(augments[a].name,augments[b].name);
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
  function compare(hero, ids) {
    const seen = [...new Set(ids.filter(id=>augments[id]))].slice(0,3);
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
  return {fold, views, stats, overall, grade, heroIDs, augIDs, searchHeroes, searchAugments, searchCombos, compare, prevalence};
};
