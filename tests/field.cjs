// Replays client reorderings, late readings, rerolls and non-augment choices.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=process.argv[2]||'app';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:390,height:625}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      window.sent=[];window.answers=[];
      window.chrome.webview={
        addEventListener(type,fn){if(type==='message')window.reply=data=>fn({data});},
        postMessage(m){
          if(m.startsWith('titles:')){
            const req=JSON.parse(m.slice(7));
            reply({type:'ocr',token:req.token,readings:req.crops.map((_,i)=>[answers[i]||''])});
          }else sent.push(m);
        }
      };
    });
    await p.goto(pathToFileURL(path.resolve(root,'index.html')).href+'?overlay');
    await p.evaluate(()=>document.fonts.ready);
    const order=await p.evaluate(()=>{
      reply({type:'state',lcuConnected:true,phase:'ChampSelect',ocrLanguages:'en-GB',ocr:true,cards:'smart'});
      window.session={type:'live',source:'lcu',phase:'ChampSelect',mine:'157',team:['157','222','103','51','12'],bench:['1','4','11','202','17','54','10','81']};
      reply(session);
      const ids=()=>[...document.querySelectorAll('#mini-lobby [data-seat=bench][data-id],#mini-lobby .swap-tag')].map(el=>el.dataset.id);
      const first=ids(),node=document.querySelector('#mini-lobby [data-seat=bench][data-id],#mini-lobby .swap-tag');
      for(let i=0;i<15;i++)reply({...session,bench:i%2?session.bench:[...session.bench].reverse(),team:[...session.team].reverse()});
      return {first,end:ids(),kept:node?.isConnected};
    });
    console.log('Reordered packets',order);
    const version=await p.evaluate(()=>ARAM.version);
    const pics={};
    for(const id of ['3170','3171','3172','3173','1103','1150','1151','1058','3048','1080','1333','3081','1034','2138','2072','1404','1402','1403'])
      pics[id]='data:image/png;base64,'+fs.readFileSync(path.join(root,'art',version,'augments',id+'.png')).toString('base64');
    const cfg='.cache/anvils/files.json';
    const shards=fs.existsSync(cfg)?JSON.parse(fs.readFileSync(cfg,'utf8')):null;
    if(shards)for(const name of shards.names)pics[name]='data:image/png;base64,'+fs.readFileSync(path.join('.cache/anvils',shards.patch,name)).toString('base64');
    await p.evaluate(async pics=>{
      const imgs={};
      await Promise.all(Object.entries(pics).map(async ([id,src])=>{const img=new Image();img.src=src;await img.decode();imgs[id]=img;}));
      window.hand=(ids,offset=0,scale=1,names=[])=>{
        const c=document.createElement('canvas');c.width=1440;c.height=810;
        const g=c.getContext('2d');g.fillStyle='#111624';g.fillRect(0,0,1440,810);
        const d=277*scale,t=145;
        ids.forEach((id,i)=>{
          const cx=720+(i-(ids.length-1)*.5)*d;
          g.fillStyle='#021012';g.fillRect(cx-.42*d,t,.84*d,d*1.4);
          g.fillStyle='#ede5db';g.fillRect(cx-.4*d,t,.8*d,d*.04);
          if(imgs[id])g.drawImage(imgs[id],cx-.2185*d+offset,t+.1005*d,d*.437,d*.437);
          if(offset||names[i]){
            g.font='bold 17px Georgia';g.fillStyle='white';g.textAlign='center';// Offsets 1 and 2 move the icon but keep identical lettering for the flicker test.
            g.fillText(names[i]||'Skill '+(offset===2?1:offset),cx,t+.699*d);
          }
        });
        return c.toDataURL('image/jpeg',.86);
      };
    },pics);
    const probe=await p.evaluate(async()=>{
      const find=ids=>MayhemScanner.recognize(hand(ids),ARAM.champions[157],true);
      const noIcon=await find(['1058',null,'1333']);
      const ability=await find(['1058','1150','1333']);
      const shard=await find(['silver_ad.png','silver_ar.png','silver_ah.png']);
      return {noIcon:Array.from(noIcon),ability:ability.slots?.map(s=>[s.id,s.uncertain]),shard:Array.from(shard),excluded:!!shard.nonAugment};
    });
    console.log('Frame probe',probe);
    if(root!=='app')return;
    assert.deepEqual(order.end,order.first);assert.equal(order.first.length,8);assert(order.kept);
    await p.evaluate(()=>reply({...session,team:['157','222','103','12','17'],bench:['51','4','11','202','54','10','81','1','157','4']}));
    const ids=await p.locator('[data-seat=bench][data-id]').evaluateAll(els=>els.map(el=>el.dataset.id));
    assert.deepEqual(ids,['1','4','11','202','51','54','10','81']);
    assert.equal(await p.locator('[data-seat=team][data-id]').count(),5);
    await p.evaluate(()=>reply({...session,bench:[...session.bench,'67','86']}));
    for(const [w,h] of [[390,625],[340,500],[440,720]]){
      await p.setViewportSize({width:w,height:h});
      await p.screenshot({path:'.cache/field-lobby-'+w+'.png'});
      assert(await p.evaluate(()=>[...document.querySelectorAll('[data-seat][data-id]')].every(e=>e.getBoundingClientRect().right<=innerWidth&&e.getBoundingClientRect().bottom<innerHeight)),'Clipped slots '+w);
    }
    await p.setViewportSize({width:390,height:625});
    const seat=p.locator('[data-seat=bench][data-id="4"]');
    const position=await seat.boundingBox();
    await seat.hover();
    assert.match(await p.locator('.quick-hero').innerText(),/Twisted Fate/);
    assert.equal(await p.locator('.quick-hero img').count(),3);
    assert.deepEqual(await seat.boundingBox(),position);
    await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))));
    await p.screenshot({path:'.cache/peek.png',animations:'disabled'});
    await p.mouse.move(1,1);
    await p.evaluate(()=>{
      reply({type:'state',phase:'InProgress',liveConnected:true});
      window.live={type:'live',source:'live',mine:'157',phase:'InProgress',enemies:[{id:'16'},{id:'8'},{id:'103'}]};
      reply(live);
    });
    await p.locator('[data-act=build-set][data-id="1"]').click();
    await p.evaluate(()=>{window.buildNode=document.querySelector('.loadout');reply({...live,gameTime:42});});
    assert(await p.evaluate(()=>buildNode.isConnected&&document.querySelector('[data-act=build-set][data-id="1"]').getAttribute('aria-pressed')==='true'));
    for(const [w,h] of [[390,625],[340,500],[440,720]]){
      await p.setViewportSize({width:w,height:h});
      await p.screenshot({path:'.cache/field-build-'+w+'.png'});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.loadout').scrollWidth<=document.querySelector('.loadout').clientWidth+1),'Clipped build '+w);
    }
    await p.evaluate(()=>reply({...live,inventory:['1042'],gold:350}));
    assert.match(await p.locator('.next-buy').innerText(),/Ná Cao Su Trinh Sát/);
    await p.evaluate(()=>{window.priceNode=document.querySelector('.gear-step');reply({...live,inventory:['1042'],gold:270});});
    assert(await p.evaluate(()=>priceNode.isConnected));
    assert.match(await p.locator('.next-buy').innerText(),/Dao Găm/);
    await p.evaluate(()=>reply({...live,inventory:['3032'],gold:1250}));
    assert.equal(await p.locator('.gear-step.bought').count(),1);
    assert.equal(await p.locator('.gear-step.next-item').getAttribute('data-id'),'123430');
    await p.locator('[data-act=short-build]').click();
    await p.waitForSelector('.short-build');
    await p.setViewportSize({width:390,height:625});
    await p.screenshot({path:'.cache/build-short.png'});
    await p.locator('[data-act=short-build]').click();
    await p.screenshot({path:'.cache/build-full.png'});
    await p.locator('[data-act=export-items]').click();
    assert(await p.evaluate(()=>sent.some(s=>s.startsWith('exportItems:')&&JSON.parse(s.slice(12)).blocks[1].items[0].id===ARAM.champions['157'].core[1].items[0])));
    await p.locator('[data-act=pane][data-id=augments]').click();
    await p.waitForSelector('.mini-list .aug-row');
    await p.locator('[data-act=tier][data-id=ability]').click();
    await p.setViewportSize({width:390,height:625});
    await p.mouse.move(1,1);
    await p.screenshot({path:'.cache/field-skills.png'});
    for(const id of ['3170','3171','3172','3173']){
      assert.equal(await p.locator('.spell-panel .power-stat[data-id="'+id+'"] .grade').count(),1);
    }
    assert(await p.evaluate(()=>document.querySelector('.power-stat[data-id="3173"]').getBoundingClientRect().bottom<innerHeight));
    await p.locator('[data-act=pane][data-id=build]').click();
    const scan=async (frame,ids,answers=[],offset=0,scale=1)=>{
      await p.evaluate(({frame,ids,answers,offset,scale})=>{
        window.sent=[];window.answers=answers;
        reply({type:'capture',scene:'game',frame,automatic:true,value:hand(ids,offset,scale)});
      },{frame,ids,answers,offset,scale});
      await p.waitForFunction(frame=>sent.includes('done:'+frame),frame,{timeout:3000});
      return p.evaluate(()=>({messages:sent.filter(x=>!x.startsWith('labels:')),labels:sent.filter(x=>x.startsWith('labels:')).map(x=>JSON.parse(x.slice(7)))}));
    };
    for(const scale of [.70,.80,.95,1,1.1,1.2,1.26]){
      for(const n of [3,4]){
        const ids=['1058','1080','1333','3081'].slice(0,n);
        const recognized=await p.evaluate(async ({ids,scale})=>Array.from(await MayhemScanner.recognize(hand(ids,0,scale),ARAM.champions[157],true)),{ids,scale});
        assert.deepEqual(recognized,ids,'Size '+scale+' / '+n);
      }
    }
    const group=['1058','1150','1333'];
    const one=await scan(1,group,['Bánh Mỳ & Mứt (W)'],1);
    const label=one.labels.at(-1).cards[1];
    assert.match(label.label,/^[SABCD] /);assert.match(label.summary,/%/);
    assert.equal(label.id,'1150');
    await p.locator('[data-act=remember-pick][data-id="1150"]').click();
    assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('vn.held'))),['1150']);
    const flicker=await scan(2,group,[''],2);
    assert(!flicker.labels.some(l=>l.cards[1].verdict==='check'||l.cards[1].id!=='1150'));
    assert(!flicker.messages.includes('found'));
    const changed=await scan(3,['1058','1080','1333'],[],1);
    assert(!changed.labels.some(x=>x.cards[1]?.id==='1080'),'One corrupt frame must not replace a confirmed slot');
    const confirm=await scan(4,['1058','1080','1333'],[],1);
    assert.equal(confirm.labels.at(-1).cards[1].id,'1080');
    if(shards){
      for(let i=0;i<shards.names.length;i+=3){
        const keys=[0,1,2].map(j=>shards.names[(i+j)%shards.names.length]);
        const res=await scan(6+i,keys,[],i%3===0?2:1,.93);
        assert(!res.labels.length&&!res.messages.includes('found')&&res.messages.includes('notCards'),keys.join());
      }
    }
    const word=await scan(45,['1103','2138','1151'],['Mảnh Sức Mạnh Công Kích','Mảnh Máu','Mảnh Giáp'],3);
    assert(!word.labels.length&&!word.messages.includes('found'));
    const trueStats=await scan(46,['1402','1403','1404'],[],0);
    assert(trueStats.labels.length&&trueStats.labels.at(-1).cards.length===3);
    const qwer=['3170','3171','3172','3173'];
    const names=['HEAVY','POWER','THRASH','DOOM'];
    const keys=await scan(47,qwer,['HEAVY · Bão Kiếm','W POWER','THRASH','DOOM (R)'],4);
    const expected=await p.evaluate(ids=>{
      const model=MayhemModel(ARAM);
      return ids.map(id=>model.augGrade(model.stats(ARAM.champions[157],id)));
    },qwer);
    assert.deepEqual(keys.labels.at(-1).cards.map(c=>c.id),qwer);
    assert.deepEqual(keys.labels.at(-1).cards.map(c=>c.label[0]),expected);
    const obscured=await scan(48,[null,'1080','1333'],['Q - HEAVY'],5);
    assert.equal(obscured.labels.at(-1).cards[0].id,'3170');
    const rendered=await p.evaluate(async ({qwer,names})=>{
      let crops=[];
      const result=await MayhemScanner.recognize(hand(qwer,0,1,names),ARAM.champions[157],true,async x=>{crops=x;return [];});
      return {ids:[...result],crops};
    },{qwer,names});
    if(rendered.crops.length)fs.writeFileSync('.cache/ocr-qwer.txt',rendered.crops.join('\n'));
    assert.deepEqual(rendered.ids,qwer,'Fixed-slot text without a native OCR engine');
    const unclear=await p.evaluate(async()=>{
      const r=await MayhemScanner.recognize(hand(['3170','3171','3172','3173']),ARAM.champions[157],true,async()=>[]);
      return [...r];
    });
    assert.deepEqual(unclear,[],'An identical icon without text cannot identify a key');
    console.log('Without native OCR',rendered.ids,rendered.crops.length);
    assert.deepEqual(errors,[]);
    console.log('PASS · Stable slots, loadout, skill tiers, reroll and shard screens',shards?.names.length||0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
