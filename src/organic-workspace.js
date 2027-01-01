// A taller stage for detailed brushwork. Both choices belong to the screen,
// not to the model, so they are remembered in this browser only.
const key='forma.organic.workspace.v1';
const icon=path=>'<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
export const workspaceButton='<button type="button" data-workspace="full" aria-pressed="false" title="画面いっぱいに広げます">'+icon('<path d="M7 3H3v4M13 3h4v4M7 17H3v-4M13 17h4v-4"/>')+'<span>全画面</span></button>';
export const sideButton='<button type="button" class="og-side" data-workspace="side" aria-expanded="true">'+icon('<path d="M8 5l5 5-5 5"/>')+'</button>';
export const workspaceStyle=`
#organic-dialog .og-title [data-workspace=full]{display:inline-flex;align-items:center;gap:5px;margin-left:auto;font-size:12px;padding:5px 11px;background:#f2f6f8;color:#3c5665;border:1px solid #dce7ec;border-radius:8px}
#organic-dialog .og-title [data-workspace=full][aria-pressed=true]{background:#dff3ee;color:#07564f;border-color:#198782}
#organic-dialog[open] .og-title [data-workspace=full]~[data-action=close]{margin-left:4px}
#organic-dialog.og-at-home .og-title [data-workspace]{display:none}
#organic-dialog.og-full{width:100vw;height:100dvh;max-width:none;max-height:none;border:0;border-radius:0}
#organic-dialog.og-full .og-title{padding:5px 16px}
#organic-dialog.og-full .og-steps{padding-block:4px}
#organic-dialog.og-full .og-foot{padding-block:6px}
#organic-dialog .og-side{position:absolute;right:0;top:50%;z-index:5;transform:translateY(-50%);width:20px;height:58px;padding:0;display:grid;place-items:center;border:1px solid #bfd3d6;border-right:0;border-radius:9px 0 0 9px;background:#fffffff0;color:#2b5b60}
#organic-dialog .og-side:hover{background:#e2f2f0}
/* The first step is a choice made in the settings column. */
#organic-dialog.og-easy[data-step="1"] .og-side{display:none}
@media(min-width:756px){
 #organic-dialog.og-slim:not(.og-easy[data-step="1"]) .og-body{grid-template-columns:minmax(0,1fr)}
 #organic-dialog.og-slim:not(.og-easy[data-step="1"]) .og-edit{display:none}
 #organic-dialog.og-slim .og-side svg{transform:rotate(180deg)}
}
@media(max-width:755px){#organic-dialog .og-side,#organic-dialog .og-title [data-workspace=full]{display:none}}
`;
export function workspace(d){
 let state={full:false,slim:false};
 try{state={...state,...JSON.parse(localStorage.getItem(key)||'{}')};}catch{}
 const full=d.querySelector('[data-workspace=full]'),side=d.querySelector('[data-workspace=side]');
 function apply(){
  d.classList.toggle('og-full',!!state.full);d.classList.toggle('og-slim',!!state.slim);
  full.setAttribute('aria-pressed',String(!!state.full));full.querySelector('span').textContent=state.full?'元の大きさ':'全画面';
  side.setAttribute('aria-expanded',String(!state.slim));
  side.title=state.slim?'設定欄を開く':'設定欄をたたむ';side.setAttribute('aria-label',side.title);
 }
 function change(next){
  state={...state,...next};apply();
  try{localStorage.setItem(key,JSON.stringify(state));}catch{}
 }
 apply();
 return {
  click(button){
   const k=button.dataset.workspace;if(!k)return false;
   change(k==='full'?{full:!state.full}:{slim:!state.slim});return true;
  }
 };
}
