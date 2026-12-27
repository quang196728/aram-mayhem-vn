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
    await click('tier','gold');
    await click('compare');
    await close();
    if(fs.existsSync('.cache/shot-yasuo.webp')){
      await p.locator('#upload').setInputFiles('.cache/shot-yasuo.webp');
      await p.waitForSelector('.picked');
      const ids=await p.locator('.remove').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
      assert.deepEqual(ids,['1034','1080','1333']);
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
