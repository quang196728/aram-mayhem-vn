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
  async function makeBank(group){
    const color=group==='portraits';
    const ids=Object.keys(color?ARAM.champions:ARAM.augments);
    const ctx=canvas(color?13:20,color?13:20), result=[];
    for(let i=0;i<ids.length;i+=18) {
      const batch=await Promise.all(ids.slice(i,i+18).map(async id=>[id,await loadImage(`art/${ARAM.version}/${group}/${id}.png`)]));
      for(const [id,pic] of batch){
        const v=vector(ctx,pic,0,0,pic.width,pic.height,color);
        if(v)result.push({id,v});
      }
    }
    return result;
  }
  async function bank(group){
    if(window.referenceData?.version===ARAM.version) {
      return references[group]??=window.referenceData[group].map(([id,s])=>{
        const binary=atob(s),v=new Float32Array(binary.length);
        for(let i=0;i<v.length;i++)v[i]=binary.charCodeAt(i)-128;
        return {id,v:normalize(v)};
      });
    }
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
    const words=readings.map(foldName).filter(x=>x.length>=2&&x.length<70);
    const scores=ties.map(id=>{
      const a=ARAM.augments[id];
      let best=0;
      for(const alias of [a.name,a.en,a.zh].map(foldName).filter(Boolean))for(const word of words){
        const n=Math.max(alias.length,word.length);
        if(alias===word)best=1;
        else if(n>=6)best=Math.max(best,1-distance(alias,word)/n);
      }
      return {id,best};
    }).sort((a,b)=>b.best-a.best);
    return scores.length&&scores[0].best>=.78&&scores[0].best-(scores[1]?.best||0)>=.12?scores[0].id:null;
  }
  const layouts=new Map();
  async function recognize(source,hero=null,auto=false,readTitles=null,preview=null){
    const pic=await image(source);
    try {
      const guesses=locate(pic,!auto), key=pic.width+'x'+pic.height;
      // A cached origin only speeds up matching when the bright borders are still present.
      const prev=layouts.get(key);
      if(auto&&prev)guesses.sort((a,b)=>b.n-a.n||
        Math.hypot(a.x-prev.x,a.y-prev.y)-Math.hypot(b.x-prev.x,b.y-prev.y));
      if(!guesses.length)return [];
      const templates=await bank('augments');
      let best=[],quality=0,layout;
      for(const {x,y,step,n=3} of guesses){
        const slots=n===4?[-1.5,-.5,.5,1.5]:[0,-1,1];
        const list=[];
        for(const k of slots){
          const matches=match(templates,pic,x+step*k,y,step*.437);
          if(!matches.length||matches[0][1]<.66){if(n===3&&k===0)break;continue;}
          const score=matches[0][1];
          const ties=matches.filter(m=>m[1]>=score-.006).map(m=>m[0]);
          ties.sort((a,b)=>(hero?.augStats[b]?.games||0)-(hero?.augStats[a]?.games||0));
          list.push({k,id:ties[0],score,ties,cx:x+step*k,cy:y,step});
        }
        const q=list.reduce((t,a)=>t+a.score,0);
        if(q>quality){best=list;quality=q;layout={x,y,step,n};}
        if(list.length===n&&q>n*.88)break;
      }
      if(best.length<2||quality/best.length<.72)return [];
      const cards=best.sort((a,b)=>a.k-b.k);
      if(auto&&cards.length===layout.n){
        layouts.delete(key);layouts.set(key,layout);
        if(layouts.size>2)layouts.delete(layouts.keys().next().value);
      }
      const ambiguous=cards.filter(r=>r.ties.length>1);
      const resultForCards=()=>{
        const used=new Set();
        const slots=cards.map(r=>{
          const id=used.has(r.id)&&!r.confirmed?(r.ties.find(id=>!used.has(id))??r.id):r.id;
          used.add(id);
          return {id,x:r.cx/pic.width,y:r.cy/pic.height,step:r.step/pic.width,
            uncertain:r.ties.length>1&&!r.confirmed,ocr:!!r.confirmed};
        });
        const result=[...used];
        result.total=layout.n;result.slots=slots;
        result.alternatives=Object.fromEntries(cards.flatMap((r,i)=>r.ties.length>1?[[slots[i].id,r.ties]]:[]));
        return result;
      };
      if(readTitles&&ambiguous.length){
        if(preview&&cards.some(c=>c.ties.length===1))preview(resultForCards());
        const titles=await readTitles(ambiguous.map(r=>titleCrop(pic,r.cx,r.cy,r.step)));
        ambiguous.forEach((r,i)=>{
          const chosen=titleChoice(r.ties,titles[i]||[]);
          if(chosen){r.id=chosen;r.confirmed=true;}
        });
      }
      // Repeated identical unconfirmed icons can belong to a stat-shard screen.
      if(auto&&cards.every(r=>!r.confirmed&&r.id===cards[0].id))return [];
      return resultForCards();
    } finally {pic.close?.();}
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
  const warmup=()=>Promise.all([bank('augments'),bank('portraits')]);
  return {recognize,champions,makeBank,locate,titleChoice,warmup};
})();
