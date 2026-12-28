const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const address=pathToFileURL(path.resolve('app/index.html')).href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:950}});
  const p=await context.newPage();
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  p.setDefaultTimeout(4500);
  const click=async(action,id)=>p.locator('[data-act="'+action+'"]'+(id?'[data-id="'+id+'"]':'')).first().click();
  const close=async()=>p.keyboard.press('Escape');
  const count=async(selector,n)=>assert.equal(await p.locator(selector).count(),n,selector);
  try{
    await p.goto(address);
    await p.evaluate(()=>document.fonts.ready);
    await count('.tier',3);
    fs.mkdirSync('.cache',{recursive:true});
    await p.screenshot({path:'.cache/home.png'});
    const first=p.locator('.tier.prismatic .aug-row').first();
    const snapshot=await p.evaluate(()=>ARAM.patch==='26.24'&&ARAM.sources.sequence===29);
    assert.match(await first.locator('.rate strong').innerText(),/%/);
    assert.match(await first.locator('.freq').textContent(),/#\d+.*trận/);
    if(snapshot){
      assert.equal(await first.getAttribute('data-id'),'3048');
      assert.equal(await first.locator('.rate strong').innerText(),'72,0%');
      assert.equal(await first.locator('.delta').innerText(),'+12,9 pp');
      await first.click();
      await count('.band-table tbody tr',4);
      assert.match(await p.locator('.two-info').innerText(),/288\.507 thắng \/ 400\.939 trận/);
      await click('toggle-held');
      await close();
      await count('.held-strip',1);
      await click('clear-held');
      await count('.held-strip',0);
      await p.selectOption('#sample','high');
      assert.equal(await first.locator('.rate strong').innerText(),'73,9%');
      const fb=await p.evaluate(()=>{
        for(const [hid,h] of Object.entries(ARAM.champions)){
          const top=ARAM.bands.high[hid];
          const hit=Object.entries(h.augStats).find(([aid,x])=>x.wins>0&&!top.augStats[aid]);
          if(hit&&hid==='157') return {aid:hit[0],name:ARAM.augments[hit[0]].name,wins:hit[1].wins,games:hit[1].games};
        }
        const h=ARAM.champions['157'], top=ARAM.bands.high['157'];
        const hit=Object.entries(h.augStats).find(([aid,x])=>!top.augStats[aid]);
        return hit?{aid:hit[0],name:ARAM.augments[hit[0]].name,wins:hit[1].wins,games:hit[1].games}:null;
      });
      if(fb){
        await p.fill('#quick',fb.name);
        await p.locator(`.aug-row[data-id="${fb.aid}"]`).first().click();
        await count('.two-info',1);
        const text=await p.locator('.two-info').innerText();
        const fmt=n=>n.toLocaleString('vi-VN');
        assert(text.includes(`${fmt(fb.wins)} thắng / ${fmt(fb.games)} trận`),text);
        await close();
        await p.fill('#quick','');
      }
      await p.selectOption('#sample','all');
      await p.selectOption('#order','games');
      assert.equal(await first.getAttribute('data-id'),'1058');
      await p.selectOption('#order','win');
    }
    await p.keyboard.press('/');
    await p.fill('#champ-query','Ahri');
    await p.press('#champ-query','Enter');
    assert.equal(await p.locator('h1').innerText(),'AHRI');
    await click('favorite');
    await p.reload();
    await count('.hero .fav.saved',1);
    await p.fill('#quick','gang bao thach');
    await count('.aug-row',1);
    await click('augment','1048');
    await click('compare-from');
    await count('.picked',1);
    for(const term of ['eureka','vu luc']){
      await p.fill('#compare-query',term);
      await p.press('#compare-query','Enter');
    }
    await count('.picked',3);
    await count('.picked.best',1);
    await count('.picked .stat strong',3);
    await count('.picked .pick-data',3);
    await click('remove','1048');
    await count('.picked',2);
    await click('clear');
    await count('.picked',0);
    await close();
    await click('build');
    await p.locator('dialog .item').first().click();
    await click('back');
    await close();
    await click('route','ranks');
    await count('.rankline:not(.legend)',173);
    await click('role','fav');
    await count('.rankline:not(.legend)',1);
    await p.selectOption('#sample','high');
    await click('route','library');
    await p.fill('#l-query','mystic punch');
    await count('.aug-card',1);
    assert.match(await p.locator('.lib-stats').innerText(),/lượt/);
    await p.selectOption('#l-sort','pick');
    await p.fill('#l-query','');
    await p.selectOption('#l-min','3000');
    assert(await p.locator('.aug-card').count()>10);
    await p.selectOption('#scope','hero');
    await p.selectOption('#l-pos','1');
    assert(await p.locator('.aug-card').count()>0);
    await p.selectOption('#l-pos','0');
    await p.selectOption('#l-min','0');
    await p.selectOption('#l-sort','win');
    assert.match(await p.locator('.lib-stats').first().innerText(),/trận/);
    await click('route','combos');
    await p.selectOption('#c-hero','157');
    assert(await p.locator('.combo').count()>0);
    await click('hero','157');
    await click('settings');
    await p.selectOption('#band','all');
    await close();
    await p.mouse.move(0,0);
    for(const width of [1440,1366,1220,1100,1024,920,768,640,390,360]){
      await p.setViewportSize({width,height:900});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), 'Tràn ở '+width);
    }
    await p.setViewportSize({width:390,height:625});
    await p.goto(address+'?overlay');
    await count('.mini-hero',1);
    await p.screenshot({path:'.cache/overlay-list.png'});
    await p.selectOption('#sample','high');
    if(snapshot) assert.equal(await p.locator('.mini-list .rate strong').first().innerText(),'73,9%');
    await p.selectOption('#sample','all');
    await click('tier','gold');
    await click('compare');
    await close();
    if(fs.existsSync('.cache/shot-yasuo.webp')){
      await p.locator('#upload').setInputFiles('.cache/shot-yasuo.webp');
      await p.waitForSelector('.picked');
      const ids=await p.locator('.remove').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
      assert.deepEqual(ids,['1034','1080','1333']);
      // Browser-only mode has no Windows OCR. Never rank the guessed shared icon.
      await count('.pending-title',1);
      await count('.picked.best',0);
      await p.selectOption('#alias-1034','1034');
      await count('.pending-title',0);
      await count('.picked.best',1);
      if(snapshot){
        assert.equal(await p.locator('.picked.best .stat strong').innerText(),'61,8%');
        assert.equal(await p.locator('.picked.best .remove').getAttribute('data-id'),'1080');
        assert.match(await p.locator('.picked.best .pick-data').innerText(),/701\.705 trận/);
        assert.match(await p.locator('.picked.best .pick-data b').innerText(),/Bạc #3\/40/);
      }
      assert(await p.evaluate(()=>Array.from(document.querySelectorAll('.picked .pick-data'))
        .every(x=>x.getBoundingClientRect().bottom<=innerHeight)), 'Thẻ so sánh bị khuất');
      await p.screenshot({path:'.cache/overlay.png'});
      console.log('Đọc 3 thẻ:',ids);
    }
    if(fs.existsSync('.cache/shot-champ.webp')){
      const image='data:image/webp;base64,'+fs.readFileSync('.cache/shot-champ.webp').toString('base64');
      const lobby=await p.evaluate(src=>MayhemScanner.champions(src),image);
      assert.equal(lobby.mine,'17');
      assert.equal(lobby.team.length,5);
      console.log('Đọc sảnh chờ:',lobby);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS · Trợ lý, tìm kiếm, so sánh, lọc, đổi tướng, lưu, lớp phủ, giao diện hẹp.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
