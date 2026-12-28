// Time local processing only. Excludes waiting for League, screen capture, OCR and display refresh.
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const root=process.argv[2]||'app';
  try{
    const p=await browser.newPage({viewport:{width:390,height:625}});
    await p.addInitScript(()=>{
      window.chrome.webview={
        addEventListener:(name,fn)=>{if(name==='message')window.reply=data=>fn({data});},
        postMessage:value=>{if(value.startsWith('labels:'))window.labels=JSON.parse(value.slice(7));}
      };
    });
    await p.goto(pathToFileURL(path.resolve(root,'index.html')).href+'?overlay');
    await p.evaluate(()=>document.fonts.ready);
    const sample=type=>{
      const file='.cache/shot-'+type+'.webp';
      return fs.existsSync(file)?'data:image/webp;base64,'+fs.readFileSync(file).toString('base64'):null;
    };
    const result=await p.evaluate(async ({triple,lobby})=>{
      const ms=async(fn,n)=>{
        const values=[];
        for(let i=0;i<=n;i++){
          const start=performance.now();
          await fn(i);
          values.push(performance.now()-start);
        }
        const cold=values.shift();values.sort((a,b)=>a-b);
        return [cold,values[Math.floor(n*.5)],values[Math.ceil(n*.95)-1]].map(v=>Number(v.toFixed(2)));
      };
      const rows={};
      reply({type:'state',cards:'smart',lcuConnected:true,ocr:false,phase:'ChampSelect'});
      rows.hero=await ms(i=>{
        const mine=i%2?'157':'103';
        reply({type:'live',source:'lcu',phase:'ChampSelect',mine,team:[mine,'51','222','12','54'],bench:['1','4','11','202','17']});
        document.querySelector('.mini-hero').getBoundingClientRect();
        if(!document.querySelector('.mini-hero').textContent.includes(ARAM.champions[mine].name))throw Error('Wrong hero');
      },30);
      rows.bench=await ms(i=>{
        reply({type:'live',source:'lcu',phase:'ChampSelect',mine:'103',team:['103','51','222','12','54'],bench:['1','4','11','202',i%2?'17':'18']});
        document.querySelector('.comp-sug').getBoundingClientRect();
      },30);
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(triple)rows.three=await ms(async()=>{
        const ids=await MayhemScanner.recognize(triple,ARAM.champions[157],true);
        if(ids.join(',')!=='1034,1080,1333')throw Error('Wrong cards '+ids);
      },24);
      if(lobby)rows.champFallback=await ms(async()=>{
        const info=await MayhemScanner.champions(lobby);
        if(info.mine!=='17'||info.team.length!==5||info.bench.length!==6)throw Error('Wrong lobby '+JSON.stringify(info));
      },10);
      return rows;
    },{triple:sample('yasuo'),lobby:sample('champ')});
    const ids=['3048','1058','3081','1080'];
    const v=await p.evaluate(()=>ARAM.version);
    const images=ids.map(id=>'data:image/png;base64,'+fs.readFileSync(path.join(root,'art',v,'augments',id+'.png')).toString('base64'));
    result.four=await p.evaluate(async images=>{
      const sprites=await Promise.all(images.map(async s=>{const img=new Image();img.src=s;await img.decode();return img;}));
      const box=document.createElement('canvas');box.width=1440;box.height=810;
      const ctx=box.getContext('2d'),d=277;
      const times=[];
      for(let j=0;j<=24;j++){
        ctx.fillStyle='#0c1121';ctx.fillRect(0,0,1440,810);
        for(let i=0;i<4;i++){
          const cx=720+(i-1.5)*d;
          ctx.fillStyle='#021012';ctx.fillRect(cx-.42*d,145,.84*d,d*1.42);
          ctx.fillStyle='#e5e2dd';ctx.fillRect(cx-.4*d,145,.8*d,11);
          ctx.drawImage(sprites[(i+j)%4],cx-d*.2185,145+d*.1005,d*.437,d*.437);
        }
        const src=box.toDataURL('image/jpeg',.89),start=performance.now();
        const cards=await MayhemScanner.recognize(src,ARAM.champions[157],true);
        times.push(performance.now()-start);
        if(cards.length!==4)throw Error('Missing card');
      }
      const first=times.shift();times.sort((a,b)=>a-b);
      return [first,times[12],times[22]].map(x=>+x.toFixed(2));
    },images);
    assert(result.hero.length&&result.four.length);
    console.log(root,'[first, median, p95] ms',JSON.stringify(result));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
