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
  for (const [band, sample] of Object.entries(data.bands)) {
    views[band] = Object.fromEntries(heroIDs.map(id=>[id,{...champions[id],...sample[id]}]));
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
  function searchAugments(query='', rarity='', hero=null, tag='') {
    const q = fold(query);
    const ids = augIDs.filter(id => (!rarity || augments[id].rarity===rarity) &&
      (!tag || augments[id].tags.includes(tag)) && lookup(augWords[id],q));
    const rate = id => hero ? (hero.owned[id] || 0) : augments[id].pick ?? -1;
    return ids.sort((a,b)=>{
      if(q) {
        const score = id => augWords[id].includes(q) ? 0 : augWords[id].some(s=>s.startsWith(q)) ? 1 : 2;
        if(score(a)!==score(b)) return score(a)-score(b);
      }
      return rate(b)-rate(a) || byName(augments[a].name,augments[b].name);
    });
  }
  function searchCombos(query='',hero='',tag='') {
    const q=fold(query);
    return combos.filter(c=>(!hero||c.hero===hero) &&
      (!tag || (tag==='multi'? c.ids.length>1 : c.tags.includes(tag))) &&
      (lookup(heroWords[c.hero],q) || c.ids.some(id=>lookup(augWords[id],q))));
  }
  function prevalence(hero, id) {
    return hero.owned[id] > 0 && hero.games ? hero.owned[id] * 100 / hero.games : null;
  }
  function compare(hero, ids) {
    const seen = [...new Set(ids.filter(id=>augments[id]))].slice(0,3);
    return seen.map(id=>{
      const count=hero.owned[id]||0;
      const position=count ? 1+Object.keys(hero.owned).filter(other=>
        augments[other].rarity===augments[id].rarity && hero.owned[other]>count).length : null;
      return {id,count,position,rate:prevalence(hero,id)};
    });
  }
  return {fold, views, heroIDs, augIDs, searchHeroes, searchAugments, searchCombos, compare, prevalence};
};
