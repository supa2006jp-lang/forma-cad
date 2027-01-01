// Run with FORMA_BROWSER=chrome node tests/organic-browser.mjs --flow
export async function organicFlow({page,assert,q,ready,save,launch}){
 await page.setViewportSize({width:1366,height:768});
 const shot=name=>page.screenshot({path:'tmp/flow-'+name+'.png'});
 const view=()=>q('.og-view > canvas[data-engine]').boundingBox();
 const status=()=>q('.og-status').textContent();
 const drag=async(a,b)=>{
  const r=await view(),x=r.x+r.width/2,y=r.y+r.height/2;
  await page.mouse.move(x+a[0],y+a[1]);await page.mouse.down();
  await page.mouse.move(x+b[0],y+b[1],{steps:10});await page.mouse.up();
 };
 const settle=async()=>{
  await page.waitForTimeout(80);
  await page.waitForFunction(()=>!document.getElementById('organic-apply').disabled,null,{timeout:60000});
 };
 const create=async()=>{
  await q('[data-beginner=next]').click();await ready();await q('#organic-apply').click();
  await page.locator('#organic-dialog').waitFor({state:'hidden',timeout:115000});
  return save();
 };
 await launch();await q('[data-start="clay"]').click();await ready();await q('[data-frame=front]').click();await page.waitForTimeout(400);

 // The pulled tip follows the cursor as far as one pull may reach.
 const before=await view(),scale=Math.min(before.width,before.height);
 await drag([0,-100],[0,-140]);
 await settle();await shot('pull');
 await page.keyboard.press('Control+z');await settle();

 // Strokes drawn without waiting are all kept.
 await page.keyboard.press('5');
 for(let i=0;i<6;i++)await drag([-60+i*22,-20],[-48+i*22,0]);
 await settle();await shot('queue');
 assert.equal(await q('.og-status').getAttribute('data-error'),'false',await status());
 let steps=0;
 while(await q('[data-direct=undo]').isEnabled()){await q('[data-direct=undo]').click();steps++;}
 assert.equal(steps,6,'every quick stroke has its own undo step');
 while(steps--)await q('[data-direct=redo]').click();
 await settle();

 // A stroke that would fold the surface disappears by itself, and the next
 // one works at once.
 await page.keyboard.press('Shift+BracketRight');
 let refused=false;
 for(let i=0;i<45&&!refused;i++){
  await drag([-8+i%5*4,-12],[6+i%3*3,6]);await settle();
  refused=await q('.og-status').getAttribute('data-error')==='true';
 }
 assert.ok(refused,'a refused stroke');assert.match(await status(),/折り返すため、今の一筆を取り消しました/);await shot('refused');
 assert.ok(await q('[data-beginner=next]').isEnabled());
 await page.keyboard.press('7');await drag([60,40],[74,52]);await settle();
 assert.equal(await q('.og-status').getAttribute('data-error'),'false',await status());

 // Full screen and the folded settings column enlarge the stage.
 const small=await view();
 await q('[data-workspace=full]').click();await page.waitForTimeout(250);const full=await view();
 await q('[data-workspace=side]').click();await page.waitForTimeout(250);const wide=await view();await shot('full');
 assert.ok(full.width*full.height>small.width*small.height*1.15&&wide.width*wide.height>small.width*small.height*1.7,
  JSON.stringify([small,full,wide]));
 assert.ok(await page.locator('#kernel-activity-panel').isHidden());
 await q('[data-workspace=side]').click();await q('[data-workspace=full]').click();

 const project=await create(),f=project.features.at(-1);
 assert.equal(f.spec.trial,undefined);assert.ok(f.spec.surface.length>6);
 assert.equal(new Set(f.spec.surface.map(x=>JSON.stringify(x))).size,f.spec.surface.length);
 await shot('created');console.log('strokes',f.spec.surface.length,await page.locator('body').innerText().then(t=>t.match(/圧縮で\d+%削減/)?.[0]));

 // The full editor starts with the everyday pages and names a hidden one.
 await page.locator('[data-history-feature="'+f.id+'"] .row-label').first().dispatchEvent('click');await ready();
 await q('[data-beginner=switch]').click();await ready();
 assert.equal(await q('.og-nav [data-panel]:visible').count(),7);
 await q('[data-more-pages]').click();assert.equal(await q('.og-nav [data-panel]:visible').count(),18);await shot('more');
 await q('[data-panel=width]').click();await q('[data-more-pages]').click();
 assert.match(await q('[data-more-pages]').textContent(),/^太さ$/);await shot('nav');
 await q('.og-foot [data-action=close]').click();
 if(await q('[data-beginner=discard]').isVisible().catch(()=>false))await q('[data-beginner=discard]').click();
 await page.locator('#organic-dialog').waitFor({state:'hidden'});
 await page.evaluate(()=>localStorage.removeItem('forma.organic.beginner.v1'));

 // An animal's own settings and the arrangement dock are two tabs.
 await launch();if(!await q('.og-home').isVisible())await q('[data-start=menu]').click();await q('[data-start=samples]').click();await ready();
 await q('[data-beginner=sample-cat]').click();
 if(await q('[data-beginner=confirm]').isVisible())await q('[data-beginner=confirm]').click();
 await ready();await q('[data-beginner=next]').click();await ready();
 await q('[data-design=open]').click();await shot('arrange');
 assert.ok(await q('[data-beginner=face-smile]').isHidden());assert.ok(await q('.od-groups').isVisible());
 await q('[data-design=tune]').click();assert.ok(await q('[data-beginner=face-smile]').isVisible());
 await q('[data-design=open]').click();await q('.og-quick [data-brush=inflate]').click();
 assert.ok(await q('.og-beginner').isVisible(),'brush settings return');await shot('tune');
 console.log('PASS queued strokes, refused stroke, workspace size, folded pages and animal tabs');
}
