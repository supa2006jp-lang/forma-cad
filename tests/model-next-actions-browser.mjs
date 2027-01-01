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
 const steps=page.locator('.model-instruction').getByText('スケッチから立体へ'),next=page.locator('.next-actions'),profile=page.locator('#profile-selection');
 const bodies=n=>page.waitForFunction(n=>document.querySelector('#body-count').textContent===String(n),n);
 const draw=async(x,y)=>{await page.locator('#new-rect').click();await page.mouse.click(x,y);await page.mouse.move(x+150,y+110);await page.mouse.click(x+150,y+110);await page.waitForTimeout(300);};
 const idle=async()=>{for(let i=0;i<3;i++){await page.keyboard.press('Escape');await page.waitForTimeout(120);}await next.waitFor();};
 // The first sketch still gets its steps, including the region to click.
 assert.ok(await steps.isVisible());assert.ok(await profile.isVisible());assert.ok(await next.isHidden());
 await page.locator('#start-sketch').click();await draw(480,400);assert.ok(await next.isHidden());await page.locator('#finish-sketch-tool').click();
 assert.ok(await steps.isVisible());assert.ok(await profile.isVisible());
 await page.mouse.click(555,455);await page.locator('#solid-tool').click();await page.locator('#viewport-depth').fill('12');await page.locator('#apply').click();await bodies(1);
 // A body replaces them with tools, and asks for no region when there is none.
 await next.waitFor();assert.ok(await steps.isHidden());assert.ok(await profile.isHidden());
 // The long extrusion form was scrolled; the list starts at its heading and fits.
 assert.deepEqual(await page.locator('.properties').evaluate(e=>[e.scrollTop,e.scrollHeight<=e.clientHeight]),[0,true]);
 // Every entry names an existing tool that is ready to start.
 const entries=await next.locator('button').evaluateAll(list=>list.map(b=>{const t=document.getElementById(b.dataset.nextAction);return {id:b.dataset.nextAction,ready:!!t&&!t.disabled,cut:b.scrollWidth>b.clientWidth+1};}));
 assert.equal(entries.length,7);for(const e of entries){assert.ok(e.ready,e.id+' is ready');assert.ok(!e.cut,e.id+' text fits');}
 const start=id=>next.locator('[data-next-action="'+id+'"]').click();
 for(const [id,command] of [['direct-fillet','fillet'],['direct-chamfer','chamfer'],['shell-tool','shell']]){
  await start(id);await page.locator('#tools-dialog[open]').waitFor();assert.equal(await page.locator('#cad-command').inputValue(),command);await idle();
 }
 await start('cut-tool');await page.waitForFunction(()=>/穴あけ/.test(document.querySelector('#status').textContent));await idle();
 // Undoing the only body brings the first steps back; redo hides them again.
 await page.locator('#undo').click();await bodies(0);assert.ok(await steps.isVisible());assert.ok(await next.isHidden());
 await page.locator('#redo').click();await bodies(1);await next.waitFor();assert.ok(await steps.isHidden());
 // A new unused region beside the body can be clicked, so it is mentioned.
 await start('start-sketch');await page.locator('#finish-sketch-tool').waitFor();assert.ok(await next.isHidden());await draw(830,470);await page.locator('#finish-sketch-tool').click();
 await next.waitFor();assert.ok(await profile.isVisible(),'an unused region is offered');
 assert.deepEqual(errors,[]);console.log('PASS the idle panel follows the model: first steps, next tools, undo and unused regions');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
