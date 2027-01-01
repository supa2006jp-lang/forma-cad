import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const root=path.resolve('dist'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{
 try{const file=path.join(root,new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(data);}
 catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.locator('#canvas-host canvas').waitFor();
 const bodies=n=>page.waitForFunction(n=>document.querySelector('#body-count').textContent===String(n),n);
 const draw=async(x,y,w,h)=>{await page.locator('#start-sketch').click();await page.locator('#new-rect').click();await page.mouse.click(x,y);await page.mouse.move(x+w,y+h);await page.mouse.click(x+w,y+h);await page.waitForTimeout(300);await page.locator('#finish-sketch-tool').click();await page.waitForTimeout(500);await page.mouse.click(x+w/2,y+h/2);await page.locator('#solid-tool').click();await page.locator('#viewport-depth').waitFor();};
 const shown=()=>page.locator('#editor').evaluate(r=>[...r.querySelectorAll('input,select')].filter(e=>e.getClientRects().length).map(e=>e.id));
 const detail=()=>page.locator('#extrude-distance [data-guide-view=detail]').click();
 await draw(480,400,220,160);
 // Distance, direction and operation are offered once, beside the model.
 assert.deepEqual(await shown(),['name']);assert.ok(await page.locator('#region-selection').isVisible());assert.ok(await page.locator('.extrusion-panel-note').isVisible());
 for(const id of ['viewport-depth','viewport-extrusion-direction','viewport-operation'])assert.ok(await page.locator('#'+id).isVisible(),id);
 // Every setting hidden on the right has a visible counterpart in detail view.
 const twins=async ids=>{await detail();for(const id of ids)assert.ok(await page.locator('#'+id).isVisible(),id);};
 await twins(['viewport-taper-angle','viewport-grid-extent','viewport-until-solid','viewport-barrier','viewport-cap-holes']);
 await page.locator('#thin-tool').click();await page.waitForTimeout(300);await twins(['viewport-wall','viewport-side','viewport-thin-floor']);assert.deepEqual(await shown(),['name']);
 await page.locator('#solid-tool').click();await page.waitForTimeout(300);
 // A value outside the limits is explained, not refused in silence.
 await page.locator('#viewport-depth').fill('99999');await page.waitForTimeout(300);
 if(await page.locator('#apply').isEnabled()){await page.locator('#apply').click();assert.ok(await page.locator('#toast').isVisible());await bodies(0);}
 await page.locator('#viewport-depth').fill('12');await page.waitForFunction(()=>!document.querySelector('#apply').disabled);
 assert.equal(await page.locator('#depth').inputValue(),'12');await page.locator('#apply').click();await bodies(1);
 assert.ok(await page.locator('.extrusion-panel-note').isHidden());
 // Cutting a body needs its target, which is also beside the model.
 await draw(530,440,90,60);await page.locator('#viewport-operation').selectOption('cut');await page.waitForTimeout(500);
 assert.deepEqual(await shown(),['name']);await detail();
 const target=await page.evaluate(()=>['viewport-target','viewport-target-bodies','viewport-through-all'].map(id=>!!document.getElementById(id)?.getClientRects().length));assert.ok(target.includes(true),JSON.stringify(target));
 assert.deepEqual(errors,[]);console.log('PASS extrusion settings appear once, beside the model, in solid, thin and cut modes');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
