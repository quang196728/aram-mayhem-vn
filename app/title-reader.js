'use strict';
// Offline closed-vocabulary OCR. Only accept names from the current catalogue.
// Input is the same 512 x 64 inverted grayscale title strip as Windows OCR.
globalThis.MayhemReader=(()=>{
  const model=globalThis.MayhemTitleModel;
  const cache=new Map();
  let layers;
  function prepare(){
    if(layers||!model)return;
    layers=model.layers.map(([encoded,scale,bias])=>{
      const bytes=atob(encoded),weights=new Float32Array(bytes.length);
      const width=bytes.length/scale.length;
      for(let i=0;i<weights.length;i++)
        weights[i]=(bytes.charCodeAt(i)<<24>>24)*scale[Math.floor(i/width)];
      return {weights,bias:Float32Array.from(bias)};
    });
  }
  // 3x3 correlation with zero padding, ReLU and 2x2 max pool. Channels first.
  function block(src,w,h,{weights:k,bias}){
    const n=w*h,channels=src.length/n,stride=w+2,planes=(h+2)*stride;
    const padded=new Float32Array(planes*channels);
    for(let c=0;c<channels;c++)for(let y=0;y<h;y++){
      const j=c*n+y*w;
      padded.set(src.subarray(j,j+w),c*planes+stride*(y+1)+1);
    }
    const dst=new Float32Array(n/4*bias.length),sum=new Float32Array(n);
    for(let out=0;out<bias.length;out++){
      sum.fill(bias[out]);
      for(let c=0;c<channels;c++){
        const j=(out*channels+c)*9;
        const a=k[j],b=k[j+1],d=k[j+2],e=k[j+3],f=k[j+4],g=k[j+5],m=k[j+6],q=k[j+7],r=k[j+8];
        for(let y=0,v=0;y<h;y++){
          const row=c*planes+y*stride;
          for(let u=row;u<row+w;u++,v++){
            const s=u+stride,t=s+stride;
            sum[v]+=a*padded[u]+b*padded[u+1]+d*padded[u+2]+
              e*padded[s]+f*padded[s+1]+g*padded[s+2]+
              m*padded[t]+q*padded[t+1]+r*padded[t+2];
          }
        }
      }
      let p=out*n/4;
      for(let y=0;y<h;y+=2)for(let j=y*w;j<(y+1)*w;j+=2)
        dst[p++]=Math.max(0,sum[j],sum[j+1],sum[j+w],sum[j+w+1]);
    }
    return dst;
  }
  function classify(pixels){
    prepare();
    let x=pixels;
    for(let i=0;i<3;i++)x=block(x,112>>i,16>>i,layers[i]);
    const {weights,bias}=layers[3],scores=new Float32Array(bias.length);
    let best=0;
    for(let j=0;j<bias.length;j++){
      let s=bias[j];
      for(let i=0,v=j*x.length;i<x.length;i++)s+=weights[v+i]*x[i];
      scores[j]=s;
      if(s>scores[best])best=j;
    }
    if(!best)return null;
    let total=0;
    for(const s of scores)total+=Math.exp(s-scores[best]);
    const [id,name,en,lo,hi]=model.keys[best-1],entry=ARAM.augments[id];
    if(!entry||entry.name!==name||entry.en!==en)return null;
    return {id,confidence:1/total,lo,hi};
  }
  function extract(gray){
    let left=512,right=0,top=64,bottom=0,count=0;
    // Trim the vertical frame. Do not stretch an empty or highly occluded title.
    for(let y=0;y<64;y++)for(let x=8;x<504;x++){
      if(gray[y*512+x]>144)continue;
      if(x<left)left=x;if(x>right)right=x;
      if(y<top)top=y;if(y>bottom)bottom=y;count++;
    }
    const w=right-left+1,h=bottom-top+1;
    if(h<10||w<24||count<w*h*.09||count>w*h*.73)return null;
    const pixels=new Float32Array(112*16);
    // Area resampling preserves the strokes of long titles on small monitors.
    for(let y=0;y<h;y++){
      const y1=y*16/h,y2=(y+1)*16/h;
      for(let x=0;x<w;x++){
        const val=255-gray[(top+y)*512+left+x];
        if(!val)continue;
        const x1=x*112/w,x2=(x+1)*112/w;
        for(let v=y1|0;v<y2;v++){
          const weight=val*(Math.min(v+1,y2)-Math.max(v,y1));
          for(let u=x1|0;u<x2;u++)
            pixels[v*112+u]+=weight*(Math.min(u+1,x2)-Math.max(u,x1));
        }
      }
    }
    const norm=112*16/(w*h*255);
    for(let i=0;i<pixels.length;i++)pixels[i]*=norm;
    return {pixels,ratio:w/h};
  }
  function read(crop){
    if(!model)return null;
    if(cache.has(crop))return cache.get(crop);
    const s=atob(crop),gray=new Uint8Array(s.length);
    for(let i=0;i<s.length;i++)gray[i]=s.charCodeAt(i);
    const input=extract(gray);
    let guess=input&&classify(input.pixels);
    if(guess&&(input.ratio<guess.lo*.73||input.ratio>guess.hi*1.35))guess=null;
    if(cache.size>=16)cache.delete(cache.keys().next().value);
    cache.set(crop,guess);
    return guess;
  }
  return {read,prepare,extract};
})();
