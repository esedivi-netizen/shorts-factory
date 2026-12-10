const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const dir=process.argv[2];const jobs=JSON.parse(fs.readFileSync(path.join(dir,'jobs.json')));const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:1200},deviceScaleFactor:2});
for(const [k,svg] of jobs){await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);await p.waitForTimeout(60);await p.screenshot({path:path.join(dir,k+'.png'),omitBackground:true,clip:{x:0,y:0,width:1000,height:1200}});}
await b.close();})();
