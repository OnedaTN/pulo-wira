const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8765/wrap.html?'+process.argv[2]); await p.waitForFunction(()=>document.title==='ok',null,{timeout:120000});
const a=await p.evaluate(()=>window.OUT); fs.writeFileSync(process.argv[3],Buffer.from(a)); await b.close(); console.log(process.argv[3],a.length);})();
