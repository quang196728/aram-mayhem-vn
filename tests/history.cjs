const {chromium}=require('playwright-core');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1370,height:925}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.addInitScript(()=>{
      window.sent=[];
      window.chrome.webview={
        addEventListener(t,fn){if(t==='message')window.reply=data=>fn({data});},
        postMessage(s){sent.push(s);}
      };
    });
    await p.goto(pathToFileURL(path.resolve('app/index.html')).href);
    await p.evaluate(()=>reply({type:'state',lcuConnected:true,phase:'Lobby',cards:'smart',keys:true,shortcuts:[8,9,10]}));
    await p.locator('nav [data-id=history]').click();
    assert(await p.evaluate(()=>sent.includes('history:open')));
    await p.evaluate(()=>{
      window.identify=(n,label)=>reply({type:'identity',key:n.repeat(64),name:label});
      window.handoff=(n,games)=>reply({type:'historyGames',key:n.repeat(64),games});
      window.matches=Array.from({length:12},(_,i)=>({
        id:String(9876543000+i),champion:['22','76','22','4','157','63'][i%6],result:i===11?'unknown':i%3?'win':'loss',
        k:6+i,d:3+i%4,a:19-i,cs:60+i,damage:34512-157*i,seconds:1010+53*i,start:Date.UTC(2026,11,27,11)-i*1760000,
        items:ARAM.champions[['22','76','22','4','157','63'][i%6]].core[0].items,
        augments:[['2055','2072'],['2072'],['2055','3060'],['2062','3060'],['2073'],['2054']][i%6]
      }));
      identify('a','Minh Hoạ#VN2');handoff('a',[...matches,matches[0]]);
      handoff('a',matches);
    });
    assert.equal(await p.locator('.game-record').count(),12);
    assert.match(await p.locator('.history-score').innerText(),/63,6%/);
    assert.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('vn.matches.'))),false);
    await p.evaluate(()=>document.fonts.ready);
    for(const width of [1370,1280,1180,1030,980,930,740,390]){
      await p.setViewportSize({width,height:900});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+width);
      if([1370,740].includes(width))await p.screenshot({path:'.cache/history-'+width+'.png'});
    }
    await p.setViewportSize({width:1370,height:910});
    await p.selectOption('#hist-champ','22');
    assert.equal(await p.locator('.game-record').count(),4);
    await p.selectOption('#hist-result','win');
    assert.equal(await p.locator('.game-record').count(),2);
    await p.locator('[data-act=hist-store]').click();
    assert(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('vn.matches.'))));
    assert(!await p.evaluate(()=>JSON.stringify(localStorage).includes('VN2')));
    await p.evaluate(()=>{identify('b','Minh Hoạ#VN3');handoff('a',matches);});
    assert(!await p.locator('.game-record').count());
    await p.evaluate(()=>{handoff('b',[matches[0]]);});
    assert.equal(await p.locator('.game-record').count(),1);
    await p.evaluate(()=>identify('a','Tên khác#VN2'));
    assert.equal(await p.locator('.game-record').count(),12);
    await p.locator('[data-act=hist-store]').click();
    await p.locator('[data-act=hist-remove]').click();
    assert(!await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('vn.matches.'))));
    const score=await p.locator('.history-score').innerText();
    const ranking=await p.locator('.history-list').allInnerTexts();
    // A cancelled custom KIWI game can still contain a loss flag and player stats.
    await p.evaluate(()=>handoff('a',[{...matches[0],id:'321',result:'aborted',d:999,damage:9000000}]));
    assert.equal(await p.locator('.game-record.aborted').count(),1);
    assert.equal(await p.locator('.history-score').innerText(),score);
    assert.deepEqual(await p.locator('.history-list').allInnerTexts(),ranking);
    await p.selectOption('#hist-result','aborted');
    assert.match(await p.locator('.match-outcome').innerText(),/Đã hủy/);
    assert.equal(await p.locator('.history-score').count(),0);
    await p.selectOption('#hist-result','');
    await p.evaluate(()=>identify('',''));
    assert(!await p.locator('.game-record').count());
    await p.locator('nav [data-id=home]').click();
    assert(await p.evaluate(()=>sent.includes('history:close')));
    await p.locator('.controls .ib[data-act=settings]').click();
    await p.screenshot({path:'.cache/new-setup.png'});
    assert.deepEqual(errors,[]);
    console.log('PASS · 2 Riot IDs, duplicate games, stale replies, local storage, filters, 8 widths.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
