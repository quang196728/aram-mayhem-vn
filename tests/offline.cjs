// Replay title-only changes through the overlay bridge, with no external OCR.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=process.argv[2]||'app';
const ids=['2054','2055','2062','2072','3060'];
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:390,height:625}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      window.sent=[];
      window.chrome.webview={
        addEventListener(type,fn){if(type==='message')window.reply=data=>fn({data});},
        postMessage(m){
          sent.push(m);
          if(m.startsWith('titles:')){
            const req=JSON.parse(m.slice(7));
            reply({type:'ocr',token:req.token,readings:req.crops.map(()=>[window.answer||''])});
          }
        }
      };
    });
    await p.goto(pathToFileURL(path.resolve(root,'index.html')).href+'?overlay');
    await p.evaluate(()=>document.fonts.ready);
    const {version,skills}=await p.evaluate(()=>({version:ARAM.version,skills:Object.keys(ARAM.augments).filter(id=>ARAM.augments[id].ability)}));
    const images={};
    for(const id of [...skills,'1058','1080','1333','3048','1034','1331','3149','2004','2104'])
      images[id]='data:image/png;base64,'+fs.readFileSync(path.join(root,'art',version,'augments',id+'.png')).toString('base64');
    const spell=await p.evaluate(()=>ARAM.champions['22'].skills.W);
    images.skillSheet='data:image/png;base64,'+fs.readFileSync(path.join(root,'art',version,'spells',spell.file)).toString('base64');
    await p.evaluate(async images=>{
      const imgs={};
      await Promise.all(Object.entries(images).map(async ([id,src])=>{const img=new Image();img.src=src;await img.decode();imgs[id]=img;}));
      const spell=ARAM.champions['22'].skills.W;
      const wIcon=document.createElement('canvas');wIcon.width=wIcon.height=48;
      wIcon.getContext('2d').drawImage(imgs.skillSheet,spell.x,spell.y,48,48,0,0,48,48);imgs.W=wIcon;
      window.draw=(keys,names=[],font='Georgia',height=810,scale=1,shift=0)=>{
        const c=document.createElement('canvas');
        const w=c.width=Math.round(height*16/9);c.height=Math.ceil(height*.62);
        const g=c.getContext('2d'),d=Math.min(height*.342*scale,w*.96/keys.length),top=Math.round(.18*height);
        g.fillStyle='#161626';g.fillRect(0,0,c.width,c.height);
        keys.forEach((key,i)=>{
          const x=w/2+(i-(keys.length-1)*.5)*d;
          g.fillStyle='#031215';g.fillRect(x-.42*d,top,.84*d,d*1.4);
          g.fillStyle='#ede5db';g.fillRect(x-.4*d,top,.8*d,d*.04);
          if(imgs[key])g.drawImage(imgs[key],x-.2185*d,top+.1005*d,d*.437,d*.437);
          g.font='bold '+Math.round(d*.061)+'px '+font;
          g.textAlign='center';g.fillText(names[i]||'',x,top+d*.699+shift,d*.74);
        });
        return c.toDataURL('image/jpeg',.78);
      };
      window.pick=mine=>reply({type:'live',source:'live',mine,phase:'InProgress',enemies:[]});
      reply({type:'state',phase:'InProgress',liveConnected:true,ocrLanguages:'en-GB',ocr:true,cards:'smart'});
      pick('22');
      window.scan=async(frame,value,answer='')=>{
        window.sent=[];window.answer=answer;
        reply({type:'capture',scene:'game',frame,automatic:true,fraction:.62,value});
        for(let i=0;i<200&&!sent.includes('done:'+frame);i++)await new Promise(r=>setTimeout(r,10));
        if(!sent.includes('done:'+frame))throw Error('Timeout '+frame);
        return sent.filter(s=>s.startsWith('labels:')).map(s=>JSON.parse(s.slice(7)));
      };
    },images);
    const swap=await p.evaluate(async()=>{
      const card=(id,str)=>draw(['1058',id,'1333'],['',str,'']);
      const initial=await scan(1,card('2055','Bắn Liên Hoàn'),'Bắn Liên Hoàn');
      reply({type:'state',ocr:false,ocrLanguages:''});
      const changed=await scan(2,card('2072','??? ?? ?????'));
      const known=await scan(3,card('2072','Phân Chia Kỹ Năng'));
      const confirmed=await scan(4,card('2072','Phân Chia Kỹ Năng'));
      return [initial,changed,known,confirmed].map(list=>list.map(l=>l.cards.map(c=>c.id+':'+c.grade)));
    });
    console.log('Ashe, same icon, unreadable then readable title',JSON.stringify(swap));
    const basic=await p.evaluate(async ids=>{
      const records=[];
      for(const [i,id] of ids.entries()){
        const hid=['63','22','4','76','126'][i];pick(hid);
        for(const lang of ['name','en']){
          const value=draw(['1058',id,'1333'],['',ARAM.augments[id][lang],'']);
          const label=(await scan(10+records.length,value)).at(-1)?.cards[1];
          if(sent.some(s=>s.startsWith('titles:')))throw Error('Used native OCR');
          records.push([id,lang,label?.id,label?.grade]);
        }
      }
      return records;
    },ids);
    console.log('No OCR',JSON.stringify(basic));
    assert.equal(swap[0].at(-1)?.[1],'2055:C');
    assert(swap[1].length&&swap[1].every(row=>row[1]===':'),'Unconfirmed reroll displayed a stale grade');
    assert.equal(swap[3].at(-1)?.[1],'2072:A');
    for(const [id,lang,seen,tier] of basic){
      assert.equal(seen,id,lang+' '+id);assert.match(tier,/^[SABCD]$/);
    }
    const spellRead=await p.evaluate(async()=>{
      pick('22');
      const src=draw(['1058','W','1333'],['','Phân Chia Kỹ Năng','']);
      const rec=await scan(42,src);
      const second=rec.at(-1)?.cards[1];
      return [second?.id,second?.slot,second?.grade];
    });
    assert.deepEqual(spellRead,['2072','W','A']);
    const jitter=await p.evaluate(async()=>{
      // Replay a shared icon with a one-pixel title shift and a late OCR result.
      reply({type:'endHand'});reply({type:'state',ocr:true,ocrLanguages:'en-GB'});
      const read=window.MayhemReader;
      window.MayhemReader={read:()=>null};
      try{
        const card=(id,shift)=>draw(['2004',id,'2104'],['',ARAM.augments[id].name,''],'Georgia',810,1,shift);
        const rows=[];
        for(const [n,id,shift] of [[50,'1331',0],[51,'1331',1],[52,'3149',1]]){
          const packets=await scan(n,card(id,shift),ARAM.augments[id].name);
          rows.push(packets.map(x=>x.cards.find(c=>Math.abs(c.x-.5)<.05)?.id));
        }
        return rows;
      }finally{window.MayhemReader=read;}
    });
    console.log('Shared icon, shifted text, then a real reroll',jitter);
    assert.equal(jitter[0].at(-1),'1331');
    assert.deepEqual(jitter[1],['1331'],'A shifted title must not clear a confirmed badge');
    assert(!jitter[2].includes('1331'));
    assert.equal(jitter[2].at(-1),'3149');
    const sample=await p.evaluate(async skills=>{
      const ms=[],wrong=[],skip=[];
      let hit=0;
      for(const [font,height,scale] of [['Georgia',720,.9],['Arial',810,1],['Cambria',1080,1.15],['Trebuchet MS',900,.84]]){
        for(const id of skills)for(const lang of ['name','en']){
          const a=ARAM.augments[id];
          const value=draw(['1058',id,'1333'],['',a[lang],''],font,height,scale);
          const start=performance.now();
          const rec=await MayhemScanner.recognize(value,ARAM.champions[22],true);
          ms.push(performance.now()-start);
          const slot=rec.slots?.find(x=>x.index===1);
          if(!slot||slot.uncertain)skip.push([font,id,lang]);
          else if(slot.id===id)hit++;
          else wrong.push([font,id,lang,slot.id]);
        }
      }
      ms.sort((a,b)=>a-b);
      return {total:ms.length,hit,skipped:skip.length,wrong,median:ms[ms.length>>1],p95:ms[Math.ceil(.95*ms.length)-1]};
    },skills);
    console.log('Offline frames, 3 cards, 1 skill, decode to IDs in ms',sample);
    assert.deepEqual(sample.wrong,[]);
    assert(sample.hit/sample.total>.85,'Unexpectedly many skipped skill names');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
