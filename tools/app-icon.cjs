const {chromium}=require('playwright-core'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:128,height:128}});
    await page.goto(pathToFileURL(path.resolve('app/mark.svg')).href);
    const png=await page.screenshot({omitBackground:true});
    const header=Buffer.alloc(22);
    header.writeUInt16LE(1,2);
    header.writeUInt16LE(1,4);
    header[6]=128;header[7]=128;
    header.writeUInt16LE(1,10);
    header.writeUInt16LE(32,12);
    header.writeUInt32LE(png.length,14);
    header.writeUInt32LE(22,18);
    fs.writeFileSync('windows/mayhem.ico',Buffer.concat([header,png]));
  }finally{await browser.close();}
})();
