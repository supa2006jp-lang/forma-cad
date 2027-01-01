// Run with FORMA_BROWSER=chrome node tests/organic-browser.mjs --ux
export async function organicUx({page,assert,q,ready,save,launch,commit}){
 await page.setViewportSize({width:1366,height:768});
 const shot=name=>page.screenshot({path:'tmp/ux-'+name+'.png'});
 const canvas=()=>q('.og-view > canvas[data-engine]').boundingBox();
 const drag=async(a,b)=>{
  const r=await canvas(),x=r.x+r.width/2,y=r.y+r.height/2;
  await page.mouse.move(x+a[0],y+a[1]);await page.mouse.down();
  await page.mouse.move(x+b[0],y+b[1],{steps:8});await page.mouse.up();await ready();
 };
 await launch();await q('[data-start="clay"]').click();await ready();
 await q('.og-pull-hint').waitFor();await shot('hint');
 // Both halves of the editor switch stay visible and mark the current one.
 assert.deepEqual(await q('[data-beginner=switch] span').allTextContents(),['かんたん','通常編集']);
 assert.equal(await q('[data-beginner=switch] [data-current]').textContent(),'かんたん');
 // A sideways drag in the middle has to raise clay towards the viewer.
 await q('[data-frame=front]').click();await drag([0,0],[40,0]);
 assert.ok(await q('.og-pull-hint').isHidden());
 await page.keyboard.press(']');
 assert.match(await q('.og-status').textContent(),/ブラシ半径 11 mm/);
 await page.keyboard.press('Shift+BracketLeft');
 assert.match(await q('.og-status').textContent(),/強さ 60 %/);
 await page.keyboard.press('5');
 assert.equal(await q('.og-quick [data-brush=inflate]').getAttribute('aria-pressed'),'true');
 // A light pen leaves a smaller relief than a firm one.
 await q('.og-view > canvas[data-engine]').evaluate(async el=>{
  const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2-45;
  const send=(type,i,pressure)=>el.dispatchEvent(new PointerEvent(type,{pointerId:7,isPrimary:true,pointerType:'pen',button:type==='pointermove'?-1:0,
   buttons:type==='pointerup'?0:1,pressure,clientX:x+i*5,clientY:y,bubbles:true,cancelable:true}));
  el.setPointerCapture=()=>{};el.releasePointerCapture=()=>{};
  send('pointerdown',0,.2);for(let i=1;i<6;i++)send('pointermove',i,.2+i*.12);send('pointerup',5,0);
  delete el.setPointerCapture;delete el.releasePointerCapture;
 });
 await ready();await shot('pen');
 await q('[data-beginner=next]').click();await ready();
 await q('#organic-apply').click();await q('.og-progress').waitFor();await shot('progress');
 assert.ok(Number(await q('.og-progress').getAttribute('aria-valuenow'))>=1);
 await page.locator('#organic-dialog').waitFor({state:'hidden',timeout:115000});
 const project=await save(),spec=project.features.at(-1).spec,[pull,pen]=spec.surface;
 assert.ok(pull.delta[1]<-1,'the front of the ball moves towards the viewer');
 assert.equal(pen.press.length,pen.path.length);assert.ok(pen.press[0]<.5&&pen.press.at(-1)>.8);
 const toggle=page.locator('#organic-smooth-toggle');
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 if(!await toggle.isVisible())await page.locator('#viewport-navigation-toggle').click();
 await shot('smooth');await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 await shot('facets');await toggle.click();
 // Goal search in the manual.
 await page.locator('#organic-tool').dispatchEvent('click');await page.locator('#organic-dialog').waitFor();
 await q('.og-title button[data-manual]').click();
 const finder=page.locator('#forma-manual .manual-tasks');
 await finder.locator('input').fill('倒れ');
 assert.equal(await finder.locator('details:visible').count(),1);assert.match(await finder.innerText(),/台座/);
 await shot('manual');await finder.locator('input').fill('zzz');assert.match(await finder.innerText(),/見つかりません/);
 await page.locator('[data-manual-close]').click();
 // A picture can be dropped on its row; the wrong type is refused.
 if(!await q('.og-home').isVisible())await q('[data-start=menu]').click();
 await q('[data-start="photo"]').click();
 const row=q('[data-photograph=front]');await row.waitFor();
 const drop=(name,type)=>row.evaluate(async(el,[name,type])=>{
  const c=document.createElement('canvas');c.width=120;c.height=160;const g=c.getContext('2d');
  g.fillStyle='white';g.fillRect(0,0,120,160);g.fillStyle='#853';g.beginPath();g.ellipse(60,80,32,52,0,0,7);g.fill();
  const blob=await new Promise(r=>c.toBlob(r,'image/png')),data=new DataTransfer();data.items.add(new File([blob],name,{type}));
  for(const k of ['dragover','drop'])el.dispatchEvent(new DragEvent(k,{dataTransfer:data,bubbles:true,cancelable:true}));
 },[name,type]);
 await drop('note.txt','text/plain');assert.match(await q('.og-status').textContent(),/使えない種類/);
 await drop('front.png','image/png');
 await page.waitForFunction(()=>/輪郭を抽出/.test(document.querySelector('[data-photograph=front]')?.innerText||''));
 assert.match(await row.innerText(),/写真を替える/);await shot('photo');
 console.log('PASS pull hint, toward-viewer pull, keys, pen pressure, progress, smooth display, goal search and photo drop');
}
