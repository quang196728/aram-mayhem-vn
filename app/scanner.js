'use strict';
// Match only visible image pixels. The program never requests a game process handle.
globalThis.MayhemScanner = (() => {
  const references = {};
  const ctxPool = {};
  function canvas(w,h) {
    const key=w+'x'+h;
    if(!ctxPool[key]) {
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
      return references[group]??=window.referenceData[group].map(([id,s])=>({id,v:normalize(Float32Array.from(atob(s),c=>c.charCodeAt(0)-128))}));
    }
    return references[group]??=makeBank(group);
  }
  function scored(templates,vec,best) {
    if(!vec)return;
    for(const {id,v} of templates) {
      let score=0;
      for(let i=0;i<vec.length;i++)score+=vec[i]*v[i];
      if(score>(best[id]||0))best[id]=score;
    }
  }
  function match(templates,source,x,y,width,color=false){
    const n=color?13:20,ctx=canvas(n,n),best={};
    const offsets=color?[0,.026,-.026]:[0,-.025,.025,-.05,.05];
    for(const factor of color?[1,1.08,1.16,.94]:[1,.95,1.05]){
      const size=width*factor;
      for(const dx of offsets)for(const dy of offsets){
        const v=vector(ctx,source,x+dx*width-size/2,y+dy*width-size/2,size,size,color);
        scored(templates,v,best);
      }
    }
    return Object.entries(best).sort((a,b)=>b[1]-a[1]);
  }
  async function image(source) {
    if(source instanceof Blob) {
      if(source.size>24000000) throw Error('Không đọc ảnh lớn hơn 24 MB.');
      return createImageBitmap(source);
    }
    if(typeof source==='string'&&source.startsWith('data:image/'))return loadImage(source);
    return source;
  }
  // Locate long, bright top edges on a dark background. Keep only aligned triples.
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
      if(guesses.some(row=>row.n===first.n&&Math.abs(row.y/ratio-.319*first.d-first.y)<first.d*.4&&Math.abs(row.step/ratio-first.d)<10))continue;
      const run=buckets.filter(row=>row.n===first.n&&Math.abs(row.y-first.y)<first.d*.07&&Math.abs(row.d-first.d)<8);
      if(run.length<2)continue;
      const x=run.reduce((t,r)=>t+r.x,0)/run.length;
      const d=run.reduce((t,r)=>t+r.d,0)/run.length;
      guesses.push({x:x*ratio,y:(first.y+.319*d)*ratio,step:d*ratio,n:first.n});
    }
    // Fallback for the default, uncropped in-game layout and tight crops.
    if(fallback&&h<=680&&h>=410){
      guesses.push({x:pic.width*.504,y:pic.height*.286,step:pic.height*.3415,n:3});
      guesses.push({x:pic.width*.504,y:pic.height*.235,step:pic.width*.336,n:3});
    }
    return guesses.sort((a,b)=>b.n-a.n).slice(0,6);
  }
  async function recognize(source,hero=null,auto=false){
    const pic=await image(source);
    try {
      const guesses=locate(pic,!auto);
      if(!guesses.length)return [];
      const templates=await bank('augments');
      let best=[],quality=0;
      for(const {x,y,step,n=3} of guesses){
        const slots=n===4?[-1.5,-.5,.5,1.5]:[0,-1,1];
        const list=[];
        for(const k of slots){
          const matches=match(templates,pic,x+step*k,y,step*.437);
          if(!matches.length||matches[0][1]<.66){if(n===3&&k===0)break;continue;}
          const score=matches[0][1];
          const ties=matches.filter(m=>m[1]>=score-.006).map(m=>m[0]);
          ties.sort((a,b)=>(hero?.augStats[b]?.games||0)-(hero?.augStats[a]?.games||0));
          list.push({k,id:ties[0],score,ties});
        }
        const q=list.reduce((t,a)=>t+a.score,0);
        if(q>quality){best=list;quality=q;}
        if(list.length===n&&q>n*.88)break;
      }
      if(best.length<2||quality/best.length<.72)return [];
      const cards=best.sort((a,b)=>a.k-b.k);
      const result=[...new Set(cards.map(row=>row.id))];
      result.alternatives=Object.fromEntries(cards.filter(r=>r.ties.length>1).map(r=>[r.id,r.ties]));
      return result;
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
      }
      return best;
    }finally{pic.close?.();}
  }
  return {recognize,champions,makeBank,locate};
})();
