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
      assert(Object.entries(row.owned).every(([k,v])=>augments[k]&&v>=0&&v<=row.games));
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
test('Chỉ xuất số trận sở hữu của từng lõi, so sánh cùng bậc và giữ nguyên thứ tự',()=>{
  const h={games:100,owned:{1058:10,1225:20,1034:50}};
  assert.equal(m.prevalence(h,'1058'),10);
  assert.equal(m.prevalence(h,'1337'),null);
  assert.deepEqual(m.compare(h,['1058','1034','1058','1337','1225']).map(c=>[c.id,c.position]),
    [['1058',2],['1034',1],['1337',null]]);
  for(const a of Object.values(augments)) {
    assert(!Object.keys(a).some(k=>/win/i.test(k)));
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
