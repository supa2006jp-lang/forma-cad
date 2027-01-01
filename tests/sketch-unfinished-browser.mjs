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
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[],dialogs=[];let accept=false;
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogs.push(d.message());return accept?d.accept():d.dismiss();});
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.locator('#canvas-host canvas').waitFor();
 const count=()=>page.locator('#features .row-label').count(),finish=()=>page.locator('#finish-sketch-tool').click(),field=i=>page.locator('#sketch-dim-'+i);
 // Cancelling the question keeps the started rectangle, and it can be completed.
 await page.locator('#start-sketch').click();assert.equal(await page.locator('#editor .command-steps:visible,#editor .command-finish:visible').count(),0,'a sketch has no extrusion steps or distance');
 await page.locator('#new-rect').click();await page.mouse.click(450,400);await page.mouse.move(600,500);
 await finish();assert.equal(dialogs.length,1);assert.match(dialogs[0],/描きかけの図形/);assert.ok(await field(0).isVisible(),'drawing continues');
 // The dimension field never takes the click that places the second corner.
 const box=await page.locator('.sketch-dim-field').first().boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 assert.ok(await page.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('#canvas-host'),[x,y]),'clicks reach the sketch through the field');
 await page.mouse.click(x,y);await page.waitForFunction(()=>document.querySelectorAll('#features .row-label').length===1);
 // Nothing is pending now, so finishing asks nothing.
 await finish();assert.equal(dialogs.length,1);assert.equal(await count(),1);
 // Typing still sizes the figure without clicking a field.
 await page.locator('#start-sketch').click();await page.locator('#new-rect').click();await page.mouse.click(700,300);await page.mouse.move(760,350);
 await page.keyboard.type('42');assert.equal(await field(0).inputValue(),'42');await page.keyboard.press('Tab');await page.keyboard.type('17');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelectorAll('#features .row-label').length===2);await finish();assert.equal(dialogs.length,1);
 // Confirmed line segments are kept without a question; a lone first point asks.
 await page.locator('#start-sketch').click();await page.locator('#new-line').click();await page.mouse.click(420,560);await page.mouse.move(470,580);await page.mouse.click(520,600);await page.mouse.move(560,560);
 await finish();assert.equal(dialogs.length,1,'a started chain finishes directly');const kept=await count();assert.ok(kept>=3);
 accept=true;await page.locator('#start-sketch').click();await page.locator('#new-circle').click();await page.mouse.click(820,520);await page.mouse.move(850,540);await finish();
 assert.equal(dialogs.length,2);assert.equal(await count(),kept,'accepting discards only the unfinished figure');assert.ok(await page.locator('#finish-sketch-tool').isHidden()||!(await page.locator('body').getAttribute('class')||'').includes('sketch-stage'));
 assert.deepEqual(errors,[]);console.log('PASS unfinished figures ask before closing, and clicks reach the sketch through the dimension fields');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
