/* Run with Node 24, Playwright and Chromium. Serves only this checkout and uses fake data. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const org='11111111-2222-4333-8444-555555555555';
const rows=new Map(),files=new Map();
(async()=>{
  const {createHandler}=await import('../supabase/functions/customer-inquiry/intake.mjs');
  let base;
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,base);
      if(url.pathname==='/api/inquiry'){
        const request=new Request(base+url.pathname,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})});
        const response=await handle(request);
        res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
      }
      const filename=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
      if(!filename.startsWith(root+path.sep)){res.writeHead(404).end();return;}
      const type={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css'}[path.extname(filename)];
      let body=await fs.readFile(filename);
      if(url.pathname==='/index.html'){
        const source=body.toString();
        body=source.replace('})();</script></body>', `
          window.portalTest={
            go:goTo,
            setCloud(u,o,r,c){cloudUser=u;cloudOrg=o;cloudRole=r;cloudClient=c;},
            seedMaterial(){
              const old=discipline();switchDiscipline('printing',false);
              db.materials.push({id:'p1',title:'PETG matt',materialCategory:'printing',qty:0,unit:'kg'});
              switchDiscipline(old,false);
            },
            hideLogin(){document.getElementById('cloudAuth').hidden=true},
            currentOrder(){const o=db.orders.find(x=>x.webInquiry);return {discipline:discipline(),title:o?.title,qty:o?.qty,tab:orderTab};},
            count:()=>db.orders.filter(o=>o.webInquiry).length
          };
          })();</script></body>`);
      }
      res.writeHead(200,type?{'content-type':type}:{}).end(body);
    }catch{if(!res.headersSent)res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
  const handle=createHandler({org,origins:[base]},{
    catalog:async()=>[{id:'p1',label:'PETG matt'}],
    verify:async token=>token==='test-token', exists:async id=>rows.has(id),
    insert:async row=>{rows.set(row.id,row);return 'ok';},upload:async(p,f)=>files.set(p,f),remove:async p=>files.delete(p)
  });
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
    const cx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
    const page=await cx.newPage();
    page.setDefaultTimeout(7500);
    await page.route('https://**/*',route=>route.abort());
    await page.goto(base+'/kunden/');
    assert.match(await page.locator('#result').innerText(),/Vorschau/);
    assert.ok(await page.locator('#submit').isDisabled());
    await page.route('**/kunden/portal-config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.CNC_PORTAL={endpoint:"/api/inquiry",siteKey:"mock",imprintUrl:"/impressum",privacyUrl:"/datenschutz"};'}));
    await page.route('https://challenges.cloudflare.com/**',route=>route.fulfill({contentType:'application/javascript',body:'window.turnstile={render:(id,c)=>{window.cb=c.callback;c.callback();return 1},getResponse:()=>"test-token",reset:()=>window.cb()};'}));
    await page.reload();
    await page.locator('[data-service="print"]').click();
    assert.equal(await page.locator('[name=service]').inputValue(),'print');
    assert.equal(await page.locator('#company-field').isVisible(),false);
    await page.locator('#print-materials option[value="PETG matt"]').waitFor({state:'attached'});
    await page.locator('[name=material]').fill('PETG matt');
    for(const [name,value] of Object.entries({name:'Testkunde',email:'kunde@example.test',title:'Sensorhalter Test',quantity:'12',description:'PETG · Halter für Sensor'})) await page.locator('form [name='+name+']').fill(value);
    await page.locator('[name=file]').setInputFiles({name:'Probe.step',mimeType:'application/step',buffer:Buffer.from('ISO-10303-21;\nEND-ISO-10303-21;')});
    await page.locator('#submit').click();
    await page.getByText('Deine Anfrage ist angekommen.',{exact:false}).waitFor();
    assert.equal(rows.size,1);assert.equal(files.size,1);assert.equal(Array.from(rows.values())[0].material_catalog_id,'p1');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
    const fake=Array.from(rows.values());
    const internal=await cx.newPage();
    internal.setDefaultTimeout(7500);
    await internal.route('https://**/*',r=>r.abort());
    await internal.goto(base+'/index.html');
    await internal.waitForFunction(()=>Boolean(window.portalTest));
    await internal.evaluate(()=>{
      window.portalTest.go('orders');
    });
    await internal.getByRole('button',{name:'Online-Anfragen'}).click();
    assert.equal(await internal.locator('#cloudAuth').isVisible(),true);
    await internal.evaluate(({fake,org})=>{
      window.portalTest.hideLogin();
      window.portalTest.seedMaterial();
      window.portalTest.setCloud({id:'test-user'},org,'admin',{
        from:()=>{const x={select:()=>x,eq:()=>x,order:()=>x,range:async()=>({data:fake,error:null})};return x;},
        storage:{from:()=>({download:async()=>({data:new Blob(['mock-step'],{type:'application/octet-stream'}),error:null})})}
      });
      window.portalTest.go("orders");
    },{fake,org});
    await internal.getByRole('button',{name:'Online-Anfragen'}).click();
    await internal.getByText('Sensorhalter Test',{exact:true}).waitFor();
    const [download]=await Promise.all([internal.waitForEvent('download'),internal.getByRole('button',{name:'Datei herunterladen: Probe.step'}).click()]);
    assert.equal(download.suggestedFilename(),'Probe.step');
    await internal.getByRole('button',{name:'Zur Kalkulation übernehmen'}).click();
    assert.deepEqual(await internal.evaluate(()=>window.portalTest.currentOrder()),{discipline:'printing',title:'Sensorhalter Test',qty:12,tab:'quote'});
    await internal.getByText('Kein Material verfügbar',{exact:true}).waitFor();
    await internal.evaluate(()=>window.portalTest.go('orders'));
    await internal.getByRole('button',{name:'Online-Anfragen'}).click();
    await internal.getByRole('button',{name:'In CNC OS öffnen'}).click();
    assert.equal(await internal.evaluate(()=>window.portalTest.count()),1);
    console.log('PASS: mobile form, STEP upload, receipt, internal login gate, secure-file UI, intake to quote, and deduplication (test services).');
    if(process.env.PORTAL_SCREENSHOTS){
      await page.goto(base+'/kunden/');
      await page.screenshot({path:process.env.PORTAL_SCREENSHOTS+'/cncos-mobil.png',fullPage:true});
      await page.setViewportSize({width:1440,height:1000});
      await page.goto(base+'/kunden/');
      await page.screenshot({path:process.env.PORTAL_SCREENSHOTS+'/cncos-desktop.png',fullPage:true});
    }
  }finally{await browser?.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
