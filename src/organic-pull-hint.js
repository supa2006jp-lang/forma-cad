// The first pull is the moment where a beginner decides whether clay works.
// Point at the silhouette, where a drag makes an obvious horn or tail.
export const pullHintStyle=`
#organic-dialog .og-pull-hint{position:absolute;z-index:4;pointer-events:none;display:flex;align-items:center;gap:5px;transform:translateY(-50%);color:#a94c08;font-size:13px;font-weight:700}
#organic-dialog .og-pull-hint[hidden]{display:none}
#organic-dialog .og-pull-hint span{background:#fff8ef;border:1px solid #efb37c;border-radius:8px;padding:4px 9px;white-space:nowrap}
#organic-dialog .og-pull-hint svg{flex:none;animation:og-pull 1.5s ease-in-out infinite}
@keyframes og-pull{0%,100%{transform:translateX(-5px)}50%{transform:translateX(7px)}}
@media(prefers-reduced-motion:reduce){#organic-dialog .og-pull-hint svg{animation:none}}
`;
export function pullHint(view){
 const host=view.canvas.parentElement,tip=document.createElement('div');
 tip.className='og-pull-hint';tip.hidden=true;
 tip.innerHTML='<svg width="52" height="26" viewBox="0 0 52 26" fill="none" aria-hidden="true"><circle cx="7" cy="13" r="5.5" fill="#fff" stroke="#e07a1f" stroke-width="2.5"/><path d="M14 13h32M38 5l9 8-9 8" stroke="#e07a1f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>端をつまんで外へ引く</span>';
 host.append(tip);
 let wanted=false;
 function place(){
  if(!wanted){tip.hidden=true;return;}
  const w=view.canvas.clientWidth,y=view.canvas.clientHeight/2;
  let low=w/2,high=w;
  if(!view.hit([low,y])){tip.hidden=true;return;}
  for(let i=0;i<9;i++){const x=(low+high)/2;if(view.hit([x,y]))low=x;else high=x;}
  tip.style.left=Math.round(low-8)+'px';tip.style.top=Math.round(y)+'px';
  tip.hidden=low>w-215;
 }
 const hide=()=>{wanted=false;tip.hidden=true;};
 view.canvas.addEventListener('pointerdown',hide,true);
 return {show(on){if(on===wanted&&!on)return;wanted=on;place();},hide,place,dispose(){view.canvas.removeEventListener('pointerdown',hide,true);tip.remove();}};
}
