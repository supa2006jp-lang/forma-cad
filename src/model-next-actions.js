// Once a body exists, the idle panel offers what can be done with it instead of
// the steps for drawing the first sketch. Each entry starts an existing tool.
export const nextActions=[
 {tool:'cut-tool',label:'穴をあける',how:'中心をクリック → 直径と深さ'},
 {tool:'direct-fillet',label:'角を丸くする',how:'辺を選ぶ → 半径（フィレット）'},
 {tool:'direct-chamfer',label:'角を斜めに削る',how:'辺を選ぶ → 幅（面取り）'},
 {tool:'shell-tool',label:'中を空洞にする',how:'開ける面を選ぶ → 厚さ（シェル）'},
 {tool:'direct-pull',label:'面を動かす',how:'面を選ぶ → 距離（プレス／プル）'},
 {tool:'start-sketch',label:'形を描き足す',how:'平面を選ぶ → 作図 → 押し出し'},
 {tool:'dimension-measure-open',label:'大きさを測る',how:'辺や2点をクリック（寸法）'}
];

export const nextActionsStyle=`
.model-instruction[data-has-body]>:not(.next-actions){display:none}
.next-actions{display:grid;gap:5px;line-height:1.35;margin-bottom:16px}
.next-actions button{display:grid;gap:1px;width:100%;min-height:44px;padding:5px 11px;text-align:left;white-space:normal}
.next-actions button small{font-size:12px;opacity:.82}
.model-stage.no-profile>#profile-selection{display:none!important}
`;

export function installNextActions({root,notify}){
 const document=root.ownerDocument,guide=root.querySelector('.model-instruction');
 const style=document.createElement('style');style.textContent=nextActionsStyle;document.head.append(style);
 const panel=document.createElement('div');panel.className='next-actions';panel.hidden=true;
 panel.setAttribute('role','group');panel.setAttribute('aria-label','次にできること');
 const title=document.createElement('strong');title.textContent='次にできること';
 panel.append(title);
 for(const {tool,label,how} of nextActions){
  const button=document.createElement('button'),detail=document.createElement('small');
  button.type='button';button.dataset.nextAction=tool;detail.textContent=how;button.append(label,detail);
  button.onclick=()=>{
   const target=document.getElementById(tool);
   if(!target||target.disabled)notify(target?.title||'この操作は今は使えません。');
   else target.click();
  };
  panel.append(button);
 }
 guide.append(panel);
 return function sync({bodies,profiles}){
  const hasBody=bodies>0;
  panel.hidden=!hasBody;guide.toggleAttribute('data-has-body',hasBody);
  // Without a closed region there is nothing to click, so drop that request.
  root.classList.toggle('no-profile',hasBody&&!profiles);
 };
}
