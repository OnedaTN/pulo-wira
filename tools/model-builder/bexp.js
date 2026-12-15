const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const u of process.argv.slice(3)){const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',u,e.message));
await p.goto('http://localhost:8765/bview.html?export=1&u='+u); await p.waitForFunction(()=>document.title==='ok',null,{timeout:120000});
const a=await p.evaluate(()=>window.OUT); fs.writeFileSync(process.argv[2]+'/'+u+'.glb',Buffer.from(a)); await p.close(); console.log(u,a.length);}
await b.close();})();
