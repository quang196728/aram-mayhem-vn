// Synthetic titles only. Use the same shaping and crop normalization as the scanner.
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const dir=path.resolve('.cache');fs.mkdirSync(dir,{recursive:true});
  const out=fs.openSync(path.join(dir,'training.bin'),'w');
  try{
    const p=await browser.newPage();
    await p.goto(pathToFileURL(path.resolve('app/index.html')).href);
    await p.exposeFunction('writeSamples',data=>fs.writeSync(out,Buffer.from(data,'base64')));
    const keys=await p.evaluate(async()=>{
      const canvas=(width,height)=>{
        const c=document.createElement('canvas');c.width=width;c.height=height;
        return c.getContext('2d',{willReadFrequently:true});
      };
      const ctx=canvas(400,64),scaled=canvas(512,64);
      const catalog=Object.entries(ARAM.augments);
      const fonts=['Georgia','Arial','Cambria','Times New Roman','Constantia','Segoe UI','Tahoma','Calibri','Palatino Linotype','Be Vietnam Pro','Verdana'];
      await document.fonts.load('bold 20px "Be Vietnam Pro"','Cường hóa');
      const words=catalog.flatMap(([,a])=>[...a.en.split(' '),...a.name.split(' ')]);
      let seed=240;
      const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const pick=items=>items[Math.floor(random()*items.length)];
      const other=()=>Array.from({length:2+Math.floor(random()*4)},()=>pick(words)).join(' ');
      const negative=['Mảnh Máu','Mảnh Giáp','Mảnh Sức Mạnh Công Kích','Mảnh Điểm Hồi Kỹ Năng','Mảnh Kháng Phép','Mảnh Tốc Độ Đánh','Mảnh Tốc Độ Di Chuyển','Health Shard','Armor Shard','Skill 2','??? ?? ?????','Chọn Nâng Cấp'];
      const buf=new Uint8Array(512*64),samples=[],keys=[];
      for(const [id,a] of catalog){
        const ratios=[];
        for(const font of fonts)for(const lang of ['name','en']){
          const count=a.ability?9:4;
          for(let k=0;k<count;k++){
            const unknown=random()<.075;
            const name=unknown?(random()<.2?pick(negative):other()):a[lang];
            let text=random()<.2?name.toUpperCase():name;
            if(!unknown&&a.ability&&k>=7){
              const slot=a.slot||pick('QWER');
              text=k===7?text+' ('+slot+')':slot+' · '+text;
            }
            const size=12+Math.floor(random()*14),w=Math.round(size*(11+random()*3)),h=Math.round(size*1.6);
            ctx.fillStyle='#041417';ctx.fillRect(0,0,w,h);
            ctx.fillStyle='rgb(248,235,210)';ctx.textAlign='center';
            ctx.font=(random()<.17?'normal ':'bold ')+size+'px "'+font+'"';
            ctx.fillText(text,w/2,h*.735,w*.93);
            scaled.drawImage(ctx.canvas,0,0,w,h,0,0,512,64);
            const data=scaled.getImageData(0,0,512,64).data;
            const gain=1.65+random()*.5;
            for(let j=0;j<buf.length;j++)
              buf[j]=Math.min(255,Math.max(0,(200-(data[4*j]+2*data[4*j+1]+data[4*j+2])*.25)*gain));
            const input=MayhemReader.extract(buf);
            if(!input)continue;
            if(!unknown)ratios.push(input.ratio);
            const label=unknown?0:keys.length+1;
            samples.push(String.fromCharCode(label&255,label>>8,...Uint8Array.from(input.pixels,v=>Math.min(255,v*255))));
            if(samples.length>=128)await writeSamples(btoa(samples.splice(0).join('')));
          }
        }
        keys.push([id,a.name,a.en,+Math.min(...ratios).toFixed(2),+Math.max(...ratios).toFixed(2)]);
      }
      if(samples.length)await writeSamples(btoa(samples.join('')));
      return keys;
    });
    fs.writeFileSync(path.join(dir,'titles.json'),JSON.stringify(keys));
  }finally{fs.closeSync(out);await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
