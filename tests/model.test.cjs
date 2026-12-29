const test = require('node:test');
const assert = require('node:assert/strict');
require('../app/data.js');
require('../app/model.js');
const {augments,champions,items,spells,combos}=ARAM;
const m=MayhemModel(ARAM);
test('Mỗi tướng có đủ kỹ năng, trang bị và thống kê từng nhóm',()=>{
  assert(m.heroIDs.length>=173);
  for(const [id,h] of Object.entries(champions)){
    for(const t of h.core)assert(t.items.length===3&&t.items.every(k=>items[k]));
    assert(h.orders.every(x=>x.max.every(k=>h.skills[k])));
    assert(h.boots.every(x=>items[x.item]));
    assert(h.destiny.every(k=>items[k]));
    for(const group of Object.values(m.views)){
      const row=group[id];
      assert(row.games>0 && row.rank>0 && row.win<100);
      assert(row.sums.length>0 && row.sums.every(s=>s.ids.every(k=>spells[k])));
      assert(Math.abs(row.wins/row.games*100-row.win)<.0001);
      assert(row.pick>0&&row.pick<=100);
      assert(row.sums.every(s=>s.games>0&&s.win>=0&&s.win<=1&&s.pick>0));
      for (const [key,result] of Object.entries(row.augStats)){
        assert(augments[key]&&result.games>0&&result.games<=row.games);
        assert(Math.abs(result.wins/result.games-result.win)<1e-6);
        const stat=m.stats(row,key);
        assert.equal(stat.wins,result.wins);
        assert.equal(stat.count,result.games);
        assert.equal(stat.rate,result.win*100);
        assert.equal(stat.delta,stat.rate-row.win);
        assert(stat.position>=1&&stat.position<=stat.total);
        assert(Number.isFinite(stat.score));
      }
    }
  }
});
test('Tìm theo tên, danh hiệu, tiếng Anh, từ viết tắt và không dấu',()=>{
  assert.equal(m.searchHeroes(' yasuo ')[0],'157');
  assert.equal(m.searchHeroes('ke bat dung thu')[0],'157');
  assert(m.searchHeroes('dang').includes('157'));
  assert(m.searchHeroes('kaisa').includes('145'));
  assert.equal(m.searchAugments('cu Dam than bi')[0],'1058');
  assert.equal(m.searchAugments('MYSTIC punch')[0],'1058');
  assert.deepEqual(m.searchHeroes('', 'fav', 'rank', 'all', ['157']),['157']);
  assert(m.searchHeroes('','Pháp sư').every(id=>champions[id].roles.includes('Pháp sư')));
});
test('Tỉ lệ thắng là số trận thắng trên số trận có lõi, tách riêng với tỉ lệ sở hữu',()=>{
  const h=m.views.all['157'], top=m.views.high['157'];
  assert.equal(m.grade(1),'S');
  assert.equal(m.grade(173),'D');
  assert.equal(m.compare(h,['1337'])[0].verdict,'unknown');
  assert.equal(m.stats(h,'1337').rate,null);
  assert.equal(m.prevalence(h,'1337'),null);
  assert.equal(m.overall['1337'].rate,null);
  const totalWins=Object.values(champions).reduce((n,x)=>n+(x.augStats[3048]?.wins||0),0);
  assert.equal(m.overall['3048'].wins,totalWins);
  if(ARAM.patch==='26.24'&&ARAM.sources.sequence===29){
    const r=m.stats(h,'3048');
    assert.deepEqual([r.wins,r.count,r.position,r.total,r.score],[288507,400939,1,47,12.86]);
    assert.equal(r.rate.toFixed(1),'72.0');
    assert.equal(m.prevalence(h,'3048').toFixed(1),'5.3');
    assert.equal(h.pick,1.1689);
    assert.equal(m.searchAugments('','prismatic',h)[0],'3048');
    assert.equal(m.searchAugments('','prismatic',h,'','games')[0],'1058');
    const trio=m.compare(h,['1034','1080','1333']);
    assert.deepEqual(trio.map(v=>[v.verdict,v.position,v.total,v.score]),
      [['reroll',25,40,-3.3],['best',3,40,2.73],['ok',5,40,2.03]]);
    assert.equal(trio[0].thin,'too_few');
    assert.deepEqual(ARAM.bandK,{casual:13808,mid:11000,high:3775});
    assert.equal(m.stats(top,'1080').score,1.99);
    assert.equal(m.stats(top,'3048').rate.toFixed(1),'73.9');
    assert.equal(m.stats(top,'1013').fallback,true);
    assert.equal(m.stats(top,'1013').count,0);
    assert.equal(m.stats(top,'1013').rate,m.stats(h,'1013').rate);
    assert.equal(m.prevalence(top,'1013'),null);
  }
  const fbHero=m.heroIDs.find(k=>Object.entries(champions[k].augStats).some(([aid,x])=>x.wins>0&&!m.views.high[k].augStats[aid]));
  if(fbHero){
    const [fbAid,base]=Object.entries(champions[fbHero].augStats).find(([aid,x])=>x.wins>0&&!m.views.high[fbHero].augStats[aid]);
    const fb=m.stats(m.views.high[fbHero],fbAid);
    assert.equal(fb.fallback,true);
    assert.equal(fb.wins,null);
    assert.equal(fb.allWins,base.wins);
  }
});
test('Khi so sánh, giữ thứ tự, xử lý đồng hạng và giảm ảnh hưởng của mẫu quá nhỏ',()=>{
  const h={games:100000,win:50,augStats:{
    1034:{games:1,wins:1,win:1},1080:{games:10000,wins:5000,win:.5},
    1333:{games:2000,wins:1000,win:.5},1007:{games:1200,wins:600,win:.5}}};
  const cards=m.compare(h,['1034','1080','1080','1333','1007']);
  assert.deepEqual(cards.map(c=>[c.id,c.position,c.total,c.verdict]),
    [['1034',1,4,'reroll'],['1080',2,4,'best'],['1333',2,4,'ok'],['1007',2,4,'ok']]);
  assert.equal(cards[0].score,.17);
  assert.equal(m.stats(h,'1034').verdict,undefined);
  assert.equal(m.searchAugments('','silver',h)[0],'1080');
  assert.equal(m.compare(h,['1034','1337'])[0].verdict,'best');
  assert.equal(m.compare(h,['1337'])[0].score,null);
  assert.equal(m.compare(h,[]).length,0);
});
test('Thông tin và mô tả tiếng Việt của lõi',()=>{
  for(const a of Object.values(augments)) {
    assert(a.description&&!/[@{}<>]/.test(a.description));
    assert(['gold','prismatic','silver'].includes(a.rarity));
  }
});
test('Chỉ hiển thị combo với các lõi và tướng có trong danh mục',()=>{
  assert(combos.length>200);
  for(const x of combos){
    assert(champions[x.hero]);
    assert(x.ids.length>0&&x.ids.every(id=>augments[id]));
    assert(x.url.startsWith('https://arammayhem.com/combo/'));
  }
  assert(m.searchCombos('yasuo').some(c=>c.hero==='157'));
  assert(m.searchCombos('','157','multi').every(c=>c.hero==='157'&&c.ids.length>=2));
});
test('Phân tích đội hình, khắc chế địch, ghép combo đang cầm, đổi chỗ Tốc Biến và bộ lọc thư viện',()=>{
  assert.equal(m.augGrade({position:1,total:40}),'S');
  assert.equal(m.augGrade({position:40,total:40}),'D');
  assert.equal(m.augGrade(null),'');
  assert.equal(m.heroByCode('game_character_displayname_Yasuo'),'157');
  assert.equal(m.heroByCode('157'),'157');
  assert.deepEqual(m.orderSpells(['4','32'],'D'),['4','32']);
  assert.deepEqual(m.orderSpells(['4','32'],'F'),['32','4']);
  assert.deepEqual(m.orderSpells(['32','4'],'D'),['4','32']);
  const comp=m.analyzeTeam(['157','222','103','51'],['54','12','157']);
  assert.equal(comp.gaps,undefined);
  assert(!comp.suggestions.some(s=>s.id==='157'));
  assert(comp.suggestions.length===2&&comp.suggestions[0].rank<=comp.suggestions[1].rank);
  assert.equal(comp.suggestions[0].id,'12');
  assert.equal(comp.suggestions[1].id,'54');
  const enemy=m.analyzeEnemies([
    {raw:'game_character_displayname_Soraka',items:['3165']},
    {raw:'game_character_displayname_Vladimir',items:['3165']},
    {raw:'game_character_displayname_Ahri',items:['3089']}
  ],champions['157']);
  assert(enemy.tags.some(t=>t.kind==='gw'));
  assert(enemy.tags.some(t=>t.kind==='mr'));
  assert(enemy.suggested.some(x=>x.reason==='Chống hồi máu'));
  const multi=combos.find(c=>c.ids.length>=2);
  if(multi){
    const mc=m.matchCombos(multi.hero,multi.ids.slice(0,-1));
    assert(mc.almost.some(x=>x.missingId===multi.ids[multi.ids.length-1]));
    const done=m.matchCombos(multi.hero,multi.ids);
    assert(done.complete.some(c=>c.url===multi.url));
  }
  const h=m.views.all['157'];
  const minFiltered=m.searchAugments('','',h,'','win',{minGames:3000});
  assert(minFiltered.every(id=>m.stats(h,id).count>=3000));
  const posFiltered=m.searchAugments('','',h,'','win',{positiveOnly:true});
  assert(posFiltered.every(id=>m.stats(h,id).delta>0));
});

test('Xếp bậc các lõi kỹ năng riêng theo tướng và nhóm người chơi',()=>{
  const fixed={'3170':'Q','3171':'W','3172':'E','3173':'R','1103':'Q','1150':'W','1151':'E'};
  for(const [id,key] of Object.entries(fixed)){
    if(!augments[id])continue;
    assert(augments[id].ability);
    assert.equal(augments[id].slot,key);
  }
  const upgrades=m.augIDs.filter(id=>augments[id].ability);
  assert(upgrades.length>0);
  for(const [heroId,base] of Object.entries(champions))for(const rows of Object.values(m.views)){
    for(const id of upgrades){
      const hero=rows[heroId],row=m.stats(hero,id),record=hero.augStats[id]||base.augStats[id];
      if(!record){assert.equal(m.augGrade(row),'');continue;}
      assert.equal(row.rate,record.win*100);
      assert.equal(row.total,Object.keys(base.augStats).filter(k=>augments[k].rarity===augments[id].rarity).length);
      assert.match(m.augGrade(row),/^[SABCD]$/);
    }
  }
});

test('Đề xuất phần còn thiếu, không trừ hai lần cùng một món',()=>{
  assert.equal(m.shopping(['3032'],['1042'],350).remaining,2750);
  assert.deepEqual(m.shopping(['3032'],['1042'],350).buy,{id:'3144',cost:350,depth:1});
  assert.equal(m.shopping(['3032'],['1042','1042'],100).buy.id,'3144');
  assert.equal(m.shopping(['3032'],['1038','3144','1036'],750).buy.id,'3032');
  assert.equal(m.shopping(['3032'],['3032'],0).next,null);
  assert.equal(m.shopping(['3032'],[],null).buy,null);
  assert.equal(m.synergy('157',['1018'],'1118'),'Đủ combo');
  assert.equal(m.synergy('157',[],'1118'),'');
  assert.equal(m.synergy('157',['1118'],'1118'),'');
});
