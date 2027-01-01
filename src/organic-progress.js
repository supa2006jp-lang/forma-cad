// Turn the worker's detailed stage messages into four steps. Steps only move
// forward, although a large model may repeat one of the earlier checks.
export const creationSteps=['形を計算','表面と色を仕上げ','立体を検査','デザインに追加'];
export function stepOf(stage=''){
 if(/追加/.test(stage))return 3;
 if(/ソリッド|検査|形状確認|メッシュ|表示|体積|結果/.test(stage))return 2;
 if(/表面|表情|色|凹凸|刻印|加工|配置|球と受け|B4|接続を確認/.test(stage))return 1;
 return 0;
}
export const progressStyle=`
#organic-dialog:has(.og-progress:not([hidden])) #kernel-activity-panel{display:none!important}
#organic-dialog[data-calculating] #kernel-activity-panel{display:none!important}
#organic-dialog #kernel-activity-panel{inset:auto 16px 88px auto}
#organic-dialog .og-halt{font-size:12px;padding:5px 11px;white-space:nowrap}
#organic-dialog .og-halt[hidden],#organic-dialog:has(.og-progress:not([hidden])) .og-halt{display:none}
#organic-dialog .og-status.og-alert{animation:og-nudge .32s ease-in-out 2}
@keyframes og-nudge{50%{background:#ffe3c4}}
#organic-dialog .og-progress{flex:1 1 100%;display:grid;grid-template-columns:repeat(4,1fr) auto;align-items:center;gap:5px;font-size:12px;color:#587079}
#organic-dialog .og-progress[hidden]{display:none}
#organic-dialog .og-progress span{display:grid;gap:4px}
#organic-dialog .og-progress span::before{content:"";height:5px;border-radius:3px;background:#dbe6e6}
#organic-dialog .og-progress [data-state=done]::before{background:#128074}
#organic-dialog .og-progress [data-state=now]{color:#07564f;font-weight:700}
#organic-dialog .og-progress [data-state=now]::before{background:linear-gradient(90deg,#128074 40%,#9fd2ca 60%,#128074);background-size:200% 100%;animation:og-progress 1.1s linear infinite}
@keyframes og-progress{from{background-position:200% 0}to{background-position:0 0}}
@media(prefers-reduced-motion:reduce){#organic-dialog .og-progress [data-state=now]::before{animation:none}}
`;
// A preview already reports its stage in the footer. Offer the stop button
// there as well once it takes longer than a moment, instead of a second window.
export function stopButton(d,status){
 const button=document.createElement('button');button.type='button';button.className='og-halt';button.hidden=true;button.textContent='計算を中止';
 button.onclick=e=>{e.stopPropagation();document.getElementById('kernel-activity-cancel')?.click();};
 status.after(button);let timer=0;
 return {
  start(){clearTimeout(timer);d.dataset.calculating='';timer=setTimeout(()=>{button.hidden=false;},1500);},
  stop(){clearTimeout(timer);button.hidden=true;delete d.dataset.calculating;}
 };
}
export function creationProgress(foot){
 const bar=document.createElement('div');bar.className='og-progress';bar.hidden=true;
 bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','作成の進み具合');
 bar.setAttribute('aria-valuemin','1');bar.setAttribute('aria-valuemax','4');
 // The shared calculation panel owns cancellation; forward this button to it.
 bar.innerHTML=creationSteps.map(t=>'<span>'+t+'</span>').join('')+'<button type="button" data-progress-stop>中止</button>';foot.prepend(bar);
 const parts=[...bar.querySelectorAll('span')];
 bar.querySelector('button').onclick=e=>{e.stopPropagation();document.getElementById('kernel-activity-cancel')?.click();};
 let at=-1,began=0,timer=0;
 function show(next){
  if(next<=at)return;
  at=next;bar.setAttribute('aria-valuenow',String(at+1));
  for(const [i,el] of parts.entries())el.dataset.state=i<at?'done':i===at?'now':'';
  tick();
 }
 function tick(){
  const seconds=Math.floor((performance.now()-began)/1000);
  for(const [i,el] of parts.entries())el.textContent=creationSteps[i]+(i===at&&seconds>0?'　'+seconds+'秒':'');
  bar.setAttribute('aria-valuetext',creationSteps[at]);
 }
 return {
  start(){at=-1;began=performance.now();bar.hidden=false;show(0);clearInterval(timer);timer=setInterval(tick,1000);},
  stage(text){if(!bar.hidden)show(stepOf(text));},
  stop(){clearInterval(timer);bar.hidden=true;}
 };
}
