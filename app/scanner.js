'use strict';
// Match only visible image pixels. The program never requests a game process handle.
globalThis.MayhemScanner = (() => {
  const references = {};
  const ctxPool = {};
  function canvas(w,h) {
    const key=w+'x'+h;
    if(!ctxPool[key]) {
      if(Object.keys(ctxPool).length>=10)delete ctxPool[Object.keys(ctxPool)[0]];
      const box=document.createElement('canvas');
      box.width=w;box.height=h;
      ctxPool[key]=box.getContext('2d',{willReadFrequently:true});
    }
    return ctxPool[key];
  }
  async function loadImage(src) {
    const pic=new Image();
    pic.src=src;
    await pic.decode();
    return pic;
  }
  function normalize(a) {
    let mean=0, sum=0;
    for(const v of a)mean+=v;
    mean/=a.length;
    for(let i=0;i<a.length;i++){a[i]-=mean;sum+=a[i]*a[i];}
    if(sum<1)return null;
    const scale=1/Math.sqrt(sum);
    for(let i=0;i<a.length;i++)a[i]*=scale;
    return a;
  }
  function vector(ctx,source,x,y,w,h,color) {
    const n=ctx.canvas.width;
    ctx.fillStyle='#021012';ctx.fillRect(0,0,n,n);
    ctx.drawImage(source,x,y,w,h,0,0,n,n);
    const raw=ctx.getImageData(0,0,n,n).data;
    const out=[];
    for(let i=0;i<n*n;i++) {
      const dx=(i%n+.5)/n-.5,dy=(Math.floor(i/n)+.5)/n-.5;
      if(color&&dx*dx+dy*dy>.20)continue;
      if(!color&&dy>.34)continue; // lower icon edge is sometimes under a game label
      const j=i*4;
      if(color)out.push(raw[j],raw[j+1],raw[j+2]);
      else out.push(raw[j]*.27+raw[j+1]*.5+raw[j+2]*.23);
    }
    return normalize(Float32Array.from(out));
  }
  async function makeBank(group,files){
    if(group==='spells'){
      const sheets=new Map(),ctx=canvas(20,20),rows=[];
      for(const hero of Object.values(ARAM.champions)){
        for(const [key,spell] of Object.entries(hero.skills)){
          if(!sheets.has(spell.file))sheets.set(spell.file,await loadImage('art/'+ARAM.version+'/spells/'+spell.file));
          const v=vector(ctx,sheets.get(spell.file),spell.x,spell.y,48,48,false);
          if(v)rows.push({id:hero.code+':'+key,v});
        }
      }
      return rows;
    }
    const color=group==='portraits';
    const ids=files?files.map(row=>row[0]):Object.keys(color?ARAM.champions:ARAM.augments);
    const urls=files&&Object.fromEntries(files);
    const ctx=canvas(color?13:20,color?13:20), result=[];
    for(let i=0;i<ids.length;i+=18) {
      const batch=await Promise.all(ids.slice(i,i+18).map(async id=>[id,await loadImage(urls?.[id]||`art/${ARAM.version}/${group}/${id}.png`)]));
      for(const [id,pic] of batch){
        const v=vector(ctx,pic,0,0,pic.width,pic.height,color);
        if(v)result.push({id,v});
      }
    }
    return result;
  }
  async function bank(group){
    const indexed=group==='excluded'?window.statIcons?.excluded:
      window.referenceData?.version===ARAM.version?window.referenceData[group]:null;
    if(indexed) {
      return references[group]??=indexed.map(([id,s])=>{
        const binary=atob(s),v=new Float32Array(binary.length);
        for(let i=0;i<v.length;i++)v[i]=binary.charCodeAt(i)-128;
        return {id,v:normalize(v)};
      });
    }
    if(group==='excluded')return [];
    return references[group]??=makeBank(group);
  }
  function scored(templates,vec,best) {
    let peak=0;
    if(!vec)return peak;
    for(const {id,v} of templates) {
      let score=0;
      for(let i=0;i<vec.length;i++)score+=vec[i]*v[i];
      if(score>(best[id]||0))best[id]=score;
      if(score>peak)peak=score;
    }
    return peak;
  }
  function match(templates,source,x,y,width,color=false){
    const n=color?13:20,ctx=canvas(n,n),best={};
    const offsets=color?[0,.026,-.026]:[0,-.025,.025,-.05,.05];
    const factors=color?[1,1.08,1.16,.94]:[1,.95,1.05];
    const sample=(pool,factor,dx,dy)=>{
      const size=width*factor;
      return scored(pool,vector(ctx,source,x+dx*width-size/2,y+dy*width-size/2,size,size,color),best);
    };
    const ranked=()=>Object.entries(best).sort((a,b)=>b[1]-a[1]);
    // A centered sample is usually enough. Score every ID here, including identical icons.
    let peak=sample(templates,1,0,0);
    const confident=color ? .94 : .925;
    if(peak>=confident)return ranked();
    // Probe different icon sizes first. Refine only close candidates on offset crops.
    for(const factor of factors.slice(1)){
      peak=Math.max(peak,sample(templates,factor,0,0));
      if(peak>=confident)return ranked();
    }
    const candidates=new Set(ranked().slice(0,14).map(x=>x[0]));
    const shortlist=templates.filter(t=>candidates.has(t.id));
    const refine=pool=>{
      for(const factor of factors)for(const dx of offsets)for(const dy of offsets){
        if(!dx&&!dy)continue;
        peak=Math.max(peak,sample(pool,factor,dx,dy));
        if(peak>=confident)return;
      }
    };
    refine(shortlist);
    // Uncertain matches keep the original exhaustive fallback. Empty portraits are common.
    if(peak<(color ? .78 : .76)&&(!color||peak>.43))refine(templates.filter(t=>!candidates.has(t.id)));
    return ranked();
  }
  async function image(source) {
    if(source instanceof Blob) {
      if(source.size>24000000) throw Error('Không đọc ảnh lớn hơn 24 MB.');
      return createImageBitmap(source);
    }
    if(typeof source==='string'&&source.startsWith('data:image/'))return loadImage(source);
    return source;
  }
  // Locate long, bright top edges on a dark background. Accept groups of three or four aligned cards.
  function locate(pic, fallback=true) {
    const w=1000, ratio=pic.width/w, h=Math.round(pic.height/ratio);
    if(h>1600||h<130)return [];
    const ctx=canvas(w,h);ctx.drawImage(pic,0,0,w,h);
    const raw=ctx.getImageData(0,0,w,h).data;
    const profile=new Uint8Array(w*h);
    for(let p=0;p<profile.length;p++)profile[p]=(raw[p*4]+2*raw[p*4+1]+raw[p*4+2])/4;
    const buckets=[];
    for(let y=1;y<h*.62;y+=2) {
      let runs=[],start=-1,gap=0;
      for(let x=0;x<w;x++) {
        if(profile[y*w+x]>116){if(start<0)start=x;gap=0;}
        else gap++;
        if((gap>=5||x===w-1)&&start>=0) {
          const width=x-gap-start+1;
          if(width>=66&&width<335)runs.push([start+width/2,width]);
          start=-1;
        }
      }
      for(let i=0;i+2<runs.length;i++){
        const a=runs[i],b=runs[i+1],c=runs[i+2],d=(c[0]-a[0])/2;
        if(Math.abs(b[0]-a[0]-d)<=.055*d&&[a,b,c].every(r=>r[1]>=.57*d&&r[1]<=.96*d))
          buckets.push({x:b[0],y,d,n:3});
        if(i+3<runs.length){
          const e=runs[i+3],d4=(e[0]-a[0])/3;
          if(Math.abs(b[0]-a[0]-d4)<=.055*d4&&Math.abs(c[0]-b[0]-d4)<=.055*d4&&
            [a,b,c,e].every(r=>r[1]>=.57*d4&&r[1]<=.96*d4))
            buckets.push({x:(b[0]+c[0])/2,y,d:d4,n:4});
        }
      }
    }
    const guesses=[];
    for(const first of buckets){
      if(guesses.some(row=>row.n===first.n&&Math.abs(row.y/ratio-.319*first.d-first.y)<first.d*.4&&
        Math.abs(row.x/ratio-first.x)<first.d*.25&&Math.abs(row.step/ratio-first.d)<10))continue;
      const run=buckets.filter(row=>row.n===first.n&&Math.abs(row.x-first.x)<first.d*.25&&Math.abs(row.y-first.y)<first.d*.07&&Math.abs(row.d-first.d)<8);
      if(run.length<2)continue;
      const x=run.reduce((t,r)=>t+r.x,0)/run.length;
      const d=run.reduce((t,r)=>t+r.d,0)/run.length;
      guesses.push({x:x*ratio,y:(first.y+.319*d)*ratio,step:d*ratio,n:first.n});
    }
    // Fallback for the default, uncropped in-game layout and tight crops.
    if(fallback&&h<=680&&h>=310){
      guesses.push({x:pic.width*.504,y:pic.height*.286,step:pic.height*.3415,n:3});
      guesses.push({x:pic.width*.504,y:pic.height*.235,step:pic.width*.336,n:3});
      if(h<440)guesses.push({x:pic.width*.5,y:pic.height*.235,step:pic.width*.25,n:4});
    }
    return guesses.sort((a,b)=>b.n-a.n).slice(0,6);
  }
  // Only ambiguous titles are sent to the native OCR engine, never the whole frame.
  function titleCrop(pic,cx,cy,step){
    const w=512,h=64,ctx=canvas(w,h);
    ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
    ctx.drawImage(pic,cx-.398*step,cy+.306*step,.796*step,.10*step,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h).data;
    const gray=new Uint8Array(w*h);
    for(let i=0;i<gray.length;i++){
      const j=i*4,level=(pixels[j]+2*pixels[j+1]+pixels[j+2])/4;
      gray[i]=Math.max(0,Math.min(255,(200-level)*1.85));
    }
    return btoa(String.fromCharCode(...gray));
  }
  function foldName(text) {
    return String(text??'').normalize('NFD').toLowerCase().replaceAll('đ','d')
      .replace(/[^a-z0-9\u3400-\u9fff]/g,'');
  }
  function distance(a,b){
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const next=[i];
      for(let j=1;j<=b.length;j++)
        next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
      prev=next;
    }
    return prev[b.length];
  }
  function titleChoice(ties,readings) {
    const trim=text=>foldName(text).replace(/^banhmi/,'banhmy').replace(/^banhmy[8s]/,'banhmy');
    const words=readings.map(trim).filter(x=>x.length>=2&&x.length<85);
    const scores=ties.map(id=>{
      const a=ARAM.augments[id];
      let best=0;
      for(const alias of [a.name,a.en,a.zh].map(trim).filter(Boolean))for(const original of words){
        const wordsToTry=[original];
        if(a.ability){
          const keys=a.slot?a.slot.toLowerCase():'qwer';
          if(keys.includes(original[0]))wordsToTry.push(original.slice(1));
          if(keys.includes(original.at(-1)))wordsToTry.push(original.slice(0,-1));
        }
        for(const word of wordsToTry){
          const n=Math.max(alias.length,word.length);
          if(alias===word)best=1;
          else if(n>=5&&Math.abs(word.length-alias.length)<=n*.23)best=Math.max(best,1-distance(alias,word)/n);
        }
      }
      return {id,best};
    }).sort((a,b)=>b.best-a.best);
    return scores.length&&scores[0].best>=.78&&scores[0].best-(scores[1]?.best||0)>=.12?scores[0].id:null;
  }
  const isShardTitle=text=>/^(?:2?manh(?:sucmanh|giap|mau|tocdo|khang|hutmau|diemhoi|sat|chi|xuyen|bat|tai|nhanh|ngau|tang)|chisogoitrangbi)|(?:shard|碎片)$/.test(foldName(text));
  const excluded=()=>Object.assign([],{nonAugment:true});
  const abilityIds=Object.keys(ARAM.augments).filter(id=>ARAM.augments[id].ability);
  const allIds=Object.keys(ARAM.augments);
  // Offline fallback for fixed-slot powers on PCs without language packs.
  // Compare the glyphs in the title line, never the shared Pentakill icon alone.
  function titleShape(gray,w,h){
    let left=w,top=h,right=0,bottom=0,count=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(gray[y*w+x]>144)continue;
      left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);count++;
    }
    const width=right-left+1,height=bottom-top+1;
    if(height<10||width<27||count<width*height*.12||count>width*height*.75)return null;
    const bins=new Float32Array(64*14);
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const k=Math.floor((y-top)*14/height)*64+Math.floor((x-left)*64/width);
      bins[k]+=255-gray[y*w+x];
    }
    return {v:normalize(bins),ratio:width/height};
  }
  const textTemplates=new Map();
  function glyphChoice(crop,choices){
    const binary=atob(crop),pixels=Uint8Array.from(binary,c=>c.charCodeAt(0));
    const printed=titleShape(pixels,512,64);
    if(!printed?.v)return null;
    const ctx=canvas(720,68),results=[];
    for(const id of choices){
      const a=ARAM.augments[id];
      if(!a?.slot)continue;
      if(!textTemplates.has(id)){
        const variants=[];
        for(const font of ['bold 39px Georgia','bold 39px "Times New Roman"','bold 38px Arial','600 37px "Be Vietnam Pro"']){
          ctx.fillStyle='#fff';ctx.fillRect(0,0,720,68);
          ctx.font=font;ctx.fillStyle='#000';ctx.fillText(a.name,10,46);
          const raw=ctx.getImageData(0,0,720,68).data;
          const gray=new Uint8Array(720*68);
          for(let j=0;j<gray.length;j++)gray[j]=raw[j*4];
          const shape=titleShape(gray,720,68);
          if(shape?.v)variants.push(shape);
        }
        textTemplates.set(id,variants);
      }
      let best=0;
      for(const shape of textTemplates.get(id)){
        if(Math.abs(shape.ratio/printed.ratio-1)>.23)continue;
        let score=0;
        for(let k=0;k<printed.v.length;k++)score+=printed.v[k]*shape.v[k];
        best=Math.max(best,score);
      }
      results.push({id,best});
    }
    results.sort((a,b)=>b.best-a.best);
    return results[0]?.best>=.66&&results[0].best-(results[1]?.best||0)>.12?results[0].id:null;
  }
  // Reuse only exactly matching icon samples. A reroll can change the text
  // without changing the icon, so every ambiguous slot still checks its title.
  const lastIcons=new Map();
  function matchCard(templates,pic,x,y,d,index){
    const ctx=canvas(32,32),size=d*.437;
    ctx.drawImage(pic,x-size/2,y-size/2,size,size,0,0,32,32);
    const data=new Uint32Array(ctx.getImageData(0,0,32,32).data.buffer);
    const ref=lastIcons.get(index);
    if(ref&&ref.size===size&&data.every((v,i)=>ref.data[i]===v))return ref.matches;
    const matches=match(templates,pic,x,y,size);
    lastIcons.set(index,{size,data,matches});
    return matches;
  }
  function localName(r,hero){
    const guess=window.MayhemReader?.read(r.crop);
    if(!guess)return null;
    const sameIcon=r.ties.includes(guess.id);
    const isSpell=ARAM.augments[guess.id].ability;
    if(!sameIcon&&!r.weak&&r.score>=.87)return null;
    // A known champion narrows the likely set but is not proof of identity.
    const supported=hero?.augStats?.[guess.id];
    const min=sameIcon?(supported ? .92:.97):isSpell&&supported ? .987:.999;
    return guess.confidence>=min?guess.id:null;
  }
  async function spellKeys(pic,hero,ambiguous){
    if(!hero?.code)return;
    const uncertainArt=ambiguous.filter(r=>r.score<.87&&r.confirmed&&ARAM.augments[r.id].ability&&!ARAM.augments[r.id].slot);
    if(!uncertainArt.length)return;
    const icons=(await bank('spells')).filter(t=>t.id.startsWith(hero.code+':'));
    for(const r of uncertainArt){
      const [first,other]=match(icons,pic,r.cx,r.cy,r.step*.437);
      if(first?.[1]>=.86&&first[1]-(other?.[1]||0)>=.09)r.key=first[0].split(':')[1];
    }
  }
  function confirm(r,id){
    r.id=id;r.confirmed=true;
    if(!r.ties.includes(id))r.ties=[id,...r.ties];
  }
  const layouts=new Map();
  let offerBank;
  async function offerTemplates(){
    return offerBank??=Promise.all([bank('augments'),bank('excluded')]).then(([valid,shards])=>[...valid,...shards]);
  }
  function nameForSlot(card,words,hero){
    const ability=card.ties.some(id=>ARAM.augments[id]?.ability);
    // A champion spell can replace the common ability symbol in the card.
    const pool=card.weak||card.score<.87?allIds:ability?[...new Set([...card.ties,...abilityIds])]:card.ties;
    const readings=[...words];
    if(hero?.skills&&(ability||card.weak)){
      for(const word of words){
        const text=foldName(word);
        for(const spell of Object.values(hero.skills)){
          const name=foldName(spell.name);
          if(!name||name.length<3)continue;
          if(text.startsWith(name))readings.push(text.slice(name.length));
          if(text.endsWith(name))readings.push(text.slice(0,-name.length));
        }
      }
    }
    return titleChoice(pool,readings);
  }
  async function recognize(source,hero=null,auto=false,readTitles=null,preview=null,previousTitle=null){
    const pic=await image(source);
    try {
      const guesses=locate(pic,!auto),key=pic.width+'x'+pic.height;
      const prev=layouts.get(key);
      if(auto&&prev)guesses.sort((a,b)=>b.n-a.n||
        Math.hypot(a.x-prev.x,a.y-prev.y)-Math.hypot(b.x-prev.x,b.y-prev.y));
      if(!guesses.length)return [];
      const templates=await offerTemplates();
      let best=[],quality=-1,layout;
      for(const {x,y,step,n=3} of guesses){
        // A four-card row also contains two three-card subsequences.
        if(n===3&&guesses.some(g=>g.n===4&&Math.abs(g.y-y)<step*.15&&Math.abs(g.step-step)<step*.09))continue;
        const list=[];
        for(let i=0;i<n;i++){
          const cx=x+step*(i-(n-1)/2);
          const matches=matchCard(templates,pic,cx,y,step,i);
          const [id,score]=matches[0]||['',0];
          const negative=id.endsWith('.png')&&score>=.69;
          const weak=!ARAM.augments[id]||score<.71;
          const ties=weak?[]:matches.filter(([a,s])=>ARAM.augments[a]&&s>=score-.009).map(m=>m[0]);
          ties.sort((a,b)=>(hero?.augStats[b]?.games||0)-(hero?.augStats[a]?.games||0));
          list.push({index:i,id:ties[0],score,ties,cx,cy:y,step,weak,negative});
        }
        const q=list.reduce((t,a)=>t+(a.weak&&!a.negative?0:a.score),0);
        if(q>quality){best=list;quality=q;layout={x,y,step,n};}
        if(q>n*.88)break;
      }
      if(!layout)return [];
      const negatives=best.filter(r=>r.negative).length;
      if(negatives>=2||negatives&&best.filter(r=>!r.weak&&r.score>.85).length<2)return excluded();
      const ambiguous=best.filter(r=>r.weak||r.ties.length>1||r.score<.87);
      const resultForCards=()=>{
        const slots=[],alternatives={},used=new Set();
        for(const r of best){
          if(!r.id||used.has(r.id))continue;
          if(auto&&!r.confirmed&&r.score<.76)continue;
          used.add(r.id);
          slots.push({index:r.index,id:r.id,x:r.cx/pic.width,y:r.cy/pic.height,step:r.step/pic.width,
            uncertain:r.ties.length>1&&!r.confirmed,ocr:!!r.confirmed,score:r.score,choices:r.ties,title:r.crop||'',key:r.key||''});
          if(r.ties.length>1)alternatives[r.id]=r.ties;
        }
        const result=slots.map(r=>r.id);
        return Object.assign(result,{total:layout.n,slots,alternatives});
      };
      if(ambiguous.length){
        const pending=[];
        for(const r of ambiguous){
          r.crop=titleCrop(pic,r.cx,r.cy,r.step);
          // Reuse only a verified reading of this slot and this text. Compare
          // against the original crop so many tiny changes cannot accumulate.
          const cached=r.ties.length>1&&previousTitle?.(r,layout.n);
          if(cached){confirm(r,cached.id);r.crop=cached.title;continue;}
          const local=localName(r,hero);
          if(local)confirm(r,local);
          else pending.push(r);
        }
        if(pending.length){
          const quick=resultForCards();
          if(preview&&quick.slots.filter(s=>!s.uncertain&&s.score>=.79).length>=2)preview(quick);
          const titles=readTitles?await readTitles(pending.map(r=>r.crop)):[];
          if(titles.some(words=>words.some(isShardTitle)))return excluded();
          pending.forEach((r,i)=>{
            const chosen=nameForSlot(r,titles[i]||[],hero)||glyphChoice(r.crop,r.weak||r.score<.87?abilityIds:r.ties);
            if(chosen)confirm(r,chosen);
          });
        }
      }
      // A spell picture identifies the key only after its upgrade name is known.
      if(ambiguous.length)await spellKeys(pic,hero,ambiguous).catch(()=>{});
      const result=resultForCards();
      const confirmed=result.slots.filter(s=>!s.uncertain&&(s.ocr||s.score>=.79));
      if(auto&&(confirmed.length<2||result.length<layout.n-1))return Object.assign([],{ambiguous:ambiguous.length>0});
      if(!auto&&result.length<2)return [];
      if(auto&&result.length===layout.n){
        layouts.delete(key);layouts.set(key,layout);
        if(layouts.size>2)layouts.delete(layouts.keys().next().value);
      }
      return result;
    }finally{pic.close?.();}
  }
  async function champions(source) {
    const pic=await image(source),templates=await bank('portraits');
    try {
      let best={bench:[],team:[],mine:'',score:0};
      const scale=pic.width/1920;
      for(const s of [scale,scale*1.426]) {
        const result={bench:[],team:[],mine:'',score:0};
        const ctx=canvas(118,32);
        for(let i=0;i<15;i++){
          const team=i<5;
          const x=team?128:564+(i-5)*88,y=team?203+120*i:52;
          if(x*s>pic.width-30||y*s>pic.height)continue;
          const matches=match(templates,pic,x*s,y*s,(team?86:72)*s,true);
          if(!matches[0]||matches[0][1]<.72||matches[0][1]-(matches[1]?.[1]||0)<.05)continue;
          const [id,score]=matches[0];
          if(team){
            result.team.push(id);
            ctx.drawImage(pic,188*s,(y-26)*s,139*s,34*s,0,0,118,32);
            const pixels=ctx.getImageData(0,0,118,32).data;
            let gold=0;
            for(let j=0;j<pixels.length;j+=4)if(pixels[j]>203&&pixels[j+1]>145&&pixels[j+2]<106)gold++;
            if(gold>45&&!result.mine)result.mine=id;
          }else result.bench.push(id);
          result.score+=score;
        }
        if(result.score>best.score)best=result;
        if(result.team.length===5&&result.mine)break;
      }
      return best;
    }finally{pic.close?.();}
  }
  const warmup=()=>Promise.all([offerTemplates(),bank('portraits'),window.MayhemReader?.prepare()]);
  return {recognize,champions,makeBank,locate,titleChoice,isShardTitle,warmup};
})();
