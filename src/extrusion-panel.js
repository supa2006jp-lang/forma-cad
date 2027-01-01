// The panel beside the model owns every extrusion setting. The right panel
// keeps only what is not there: the region, the name and the kind of wall.
// Its own fields stay in the document as the linked copies used on apply.
export const extrusionPanelStyle=`
#editor.extrusion-stage :is(.command-guide,.command-guard,.extrusion-only:not(.segmented)){display:none!important}
#editor:not(.extrusion-stage)>.extrusion-panel-note{display:none}
.extrusion-panel-note{margin:0 0 14px;font-size:13px;line-height:1.6;color:#b9ccd9}
`;
export function installExtrusionPanel({root,panel,notify}){
 const document=root.ownerDocument;
 const style=document.createElement('style');style.textContent=extrusionPanelStyle;document.head.append(style);
 const note=document.createElement('p');note.className='extrusion-panel-note';
 note.textContent='距離・方向・操作は、立体の横の「押し出し」で設定します。';
 root.querySelector('.segmented.extrusion-only').after(note);
 // A browser cannot point at a hidden field, and would refuse in silence.
 root.addEventListener('invalid',event=>{
  const field=event.target;
  if(!root.classList.contains('extrusion-stage')||field.getClientRects().length)return;
  event.preventDefault();
  notify(field.validationMessage);
  (panel.querySelector(':invalid')||panel.querySelector('#viewport-depth'))?.focus();
 },true);
}
