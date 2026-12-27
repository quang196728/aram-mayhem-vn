// Optional compact reference vectors for browsers that isolate file:// images.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../app');
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,req.url.slice(1));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404);res.end();return;
  }
  const type={'.js':'text/javascript','.png':'image/png','.html':'text/html','.css':'text/css'};
  res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage();
    await p.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    const data=await p.evaluate(async()=>{
      const result={version:ARAM.version};
      for(const group of ['augments','portraits']){
        const rows=await MayhemScanner.makeBank(group);
        result[group]=rows.map(({id,v})=>{
          const scale=125/Math.max(...v.map(Math.abs));
          return [id,btoa(String.fromCharCode(...Array.from(v,x=>Math.round(x*scale)+128)))];
        });
      }
      return result;
    });
    fs.writeFileSync(path.join(root,'references.js'),'globalThis.referenceData='+JSON.stringify(data)+';\n');
  }finally{await browser.close();server.close();}
});
