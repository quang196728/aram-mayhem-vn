const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:390,height:625}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.addInitScript(()=>{
      window.sent=[];
      window.chrome.webview={
        postMessage(value){
          sent.push(value);
          if(value.startsWith('titles:')){
            const req=JSON.parse(value.slice(7));
            window.reply({type:'ocr',token:req.token,readings:req.crops.map(()=>[window.titleReading||'防 护 面 纱'])});
          }
        },
        addEventListener(event,fn){if(event==='message')window.reply=data=>fn({data});}
      };
    });
    await p.goto(pathToFileURL(path.resolve('app/index.html')).href+'?overlay');
    fs.mkdirSync('.cache',{recursive:true});
    await p.evaluate(()=>reply({type:'state',cards:'both',ocr:true,ocrLanguages:'en-US, zh-CN'}));
    await p.locator('[data-act=settings]').first().click();
    await p.selectOption('#hk-1','7');
    assert(await p.evaluate(()=>sent.includes('hotkey:1:7')));
    await p.evaluate(()=>reply({type:'state',shortcuts:[8,7,10],locked:false}));
    assert.match(await p.locator('.mini-footer').innerText(),/Alt \+ F7 quét/);
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(()=>{
      const f=t=>MayhemScanner.titleChoice(['1034','1347'],[t]);
      return [f('Vỏ Bọc Bảo Hộ'),f('VO BOC BAO HO'),f('防 护 面 纱'),f(''),f('XXXX')];
    }),['1034','1034','1034',null,null]);
    const sample=['3048','1058','3081','1080'];
    const version=await p.evaluate(()=>ARAM.version);
    const images=sample.map(id=>'data:image/png;base64,'+
      fs.readFileSync('app/art/'+version+'/augments/'+id+'.png').toString('base64'));
    // Simulated card frames at a range of client sizes, using this build's icons.
    await p.evaluate(async images=>{
      const sprites=await Promise.all(images.map(async src=>{
        const image=new Image();image.src=src;await image.decode();return image;
      }));
      window.testFrame=(width,height,n)=>{
        const box=document.createElement('canvas');box.width=width;box.height=height;
        const ctx=box.getContext('2d');
        ctx.fillStyle='#090a1b';ctx.fillRect(0,0,width,height);
        const dx=Math.min(.342*height,.95*width/n),top=height*.18;
        sprites.slice(0,n).forEach((sprite,i)=>{
          const x=width/2+(i-(n-1)/2)*dx;
          ctx.fillStyle='#021012';ctx.fillRect(x-dx*.42,top,dx*.84,dx*1.41);
          ctx.fillStyle='#e1dae8';ctx.fillRect(x-dx*.4,top,dx*.8,dx*.04);
          ctx.drawImage(sprite,x-dx*.2185,top+dx*.1005,dx*.437,dx*.437);
        });
        return box.toDataURL('image/jpeg',.90);
      };
    },images);
    for(const [width,height,n] of [[1280,720,3],[1440,810,4],[1024,768,4],[1920,1080,3]]){
      const ids=await p.evaluate(async args=>Array.from(await MayhemScanner.recognize(testFrame(...args),ARAM.champions['157'],true)),[width,height,n]);
      assert.deepEqual(ids,sample.slice(0,n),width+'x'+height);
    }
    const packet=async frame=>{
      await p.waitForFunction(n=>sent.some(m=>m.startsWith('labels:')&&JSON.parse(m.slice(7)).frame===n),frame);
      return p.evaluate(n=>sent.filter(m=>m.startsWith('labels:')).map(m=>JSON.parse(m.slice(7))).find(m=>m.frame===n),frame);
    };
    await p.evaluate(()=>{window.titleReading='Bay Ong Nay Bat';});
    await p.evaluate(()=>reply({type:'capture',scene:'game',value:testFrame(1440,810,4),automatic:true,frame:7}));
    const {cards}=await packet(7);
    assert.equal(cards.length,4);
    assert(cards.every((c,i)=>c.x>0&&c.x<1&&c.y>0&&c.y<.5&&c.step>.1&&(!i||c.x>cards[i-1].x)));
    assert.equal(cards.filter(c=>c.verdict==='best').length,1);
    assert(cards[2].items.length>0);
    assert.equal(await p.locator('.picked').count(),4);
    assert(await p.evaluate(()=>Array.from(document.querySelectorAll('.pick-data')).every(e=>e.getBoundingClientRect().bottom<innerHeight)));
    await p.evaluate(()=>document.activeElement?.blur());
    await p.screenshot({path:'.cache/4-the.png'});
    await p.locator('.picked .remove').last().click();
    await p.locator('[data-act=fourth]').click();
    await p.locator('#compare-list [data-act=add]').first().click();
    assert.equal(await p.locator('.picked').count(),4);
    await p.keyboard.press('Escape');
    if(fs.existsSync('.cache/shot-yasuo.webp')){
      const src='data:image/webp;base64,'+fs.readFileSync('.cache/shot-yasuo.webp').toString('base64');
      await p.evaluate(src=>{
        window.titleReading='防 护 面 纱';
        reply({type:'state',cards:'smart'});
        reply({type:'capture',scene:'game',frame:8,automatic:true,value:src});
      },src);
      const triple=await packet(8);
      assert.equal(triple.cards.length,3);
      assert.equal(triple.cards[1].verdict,'best');
      assert.equal(await p.locator('dialog[open]').count(),0);
      assert(await p.evaluate(()=>sent.includes('cardsOnly')&&sent.some(s=>s.startsWith('titles:'))));
    }
    await p.evaluate(()=>{
      reply({type:'state',cards:'smart',ocr:false});
      reply({type:'capture',scene:'game',frame:10,automatic:true,value:testFrame(1440,810,4)});
    });
    const uncertain=await packet(10);
    assert.equal(uncertain.cards[0].verdict,'check');
    assert.equal(uncertain.cards.filter(c=>c.verdict==='reroll').length,0);
    await p.waitForSelector('.picked');
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{
      reply({type:'state',cards:'panel',ocr:false});
      reply({type:'capture',scene:'game',frame:9,automatic:false,value:testFrame(1280,720,3)});
    });
    await p.waitForSelector('.picked');
    assert(!await p.evaluate(()=>sent.some(s=>s.startsWith('labels:')&&JSON.parse(s.slice(7)).frame===9)));
    assert.deepEqual(errors,[]);
    console.log('PASS · Nhận 3–4 thẻ, vị trí, OCR, so sánh, vật phẩm, ba chế độ hiển thị.');
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
