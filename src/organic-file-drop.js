// Native file fields stay in place for keyboards, screen readers and the
// existing change handlers. They only get a clear Japanese label, and accept
// a picture dropped anywhere on their row.
export const fileField=(attributes,label='写真を選ぶ')=>'<label class="og-file"><input type="file" '+attributes+'><span>'+label+'</span></label>';
const zones='[data-photograph],.od-product,.og-file-modal,[data-drop-file]';
export const fileDropStyle=`
#organic-dialog .og-file{position:relative;display:inline-flex!important;width:max-content;max-width:100%;margin:4px 0;cursor:pointer}
#organic-dialog .og-file input[type=file]{position:absolute;inset:0;width:100%;height:100%;min-width:0;opacity:0;cursor:pointer;font-size:0}
#organic-dialog .og-file span{padding:7px 14px;border:1px solid #8fbab5;border-radius:8px;background:#f3faf8;color:#0a5f58;font-size:13px;font-weight:650}
#organic-dialog .og-file:hover span{background:#e2f3ef}
#organic-dialog .og-file input:focus-visible+span{outline:2px solid #17897f;outline-offset:2px}
#organic-dialog [data-photograph]>canvas{cursor:pointer}
#organic-dialog .og-drop{outline:2px dashed #16877d;outline-offset:3px;background:#edf8f5;border-radius:9px}
`;
const fits=(input,file)=>{
 const list=input.accept.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 return !list.length||list.some(x=>x.startsWith('.')?file.name.toLowerCase().endsWith(x):x.endsWith('/*')?file.type.startsWith(x.slice(0,-1)):file.type===x);
};
export function bindFileDrop(d,note,busy){
 let lit=null;
 const off=()=>{lit?.classList.remove('og-drop');lit=null;};
 const target=e=>{
  const zone=e.target.closest?.(zones),input=zone?.querySelector('input[type=file]:not(:disabled)');
  return input?{zone,input}:null;
 };
 const files=e=>e.dataTransfer?.types?.includes('Files');
 d.addEventListener('dragover',e=>{
  if(!files(e))return;
  // Never let a missed drop replace the editor with the picture.
  e.preventDefault();e.stopPropagation();
  const hit=busy()?null:target(e);e.dataTransfer.dropEffect=hit?'copy':'none';
  if(hit?.zone!==lit){off();lit=hit?.zone||null;lit?.classList.add('og-drop');}
 });
 d.addEventListener('dragleave',e=>{if(!d.contains(e.relatedTarget))off();});
 d.addEventListener('drop',e=>{
  if(!files(e))return;
  e.preventDefault();e.stopPropagation();off();
  const hit=busy()?null:target(e),file=e.dataTransfer.files[0];
  if(!hit||!file)return;
  if(!fits(hit.input,file)){note('この欄では使えない種類のファイルです。'+file.name,true);return;}
  const box=new DataTransfer();box.items.add(file);hit.input.files=box.files;
  hit.input.dispatchEvent(new Event('change',{bubbles:true}));
 });
 d.addEventListener('change',e=>{
  const text=e.target.files?.length&&e.target.closest('.og-file')?.querySelector('span');
  if(text)text.textContent=e.target.hasAttribute('data-mesh-file')?e.target.files[0].name:'写真を替える';
 },true);
 d.addEventListener('click',e=>{
  const row=e.target.closest?.('[data-clear]')?.closest('[data-photograph]');
  if(row)row.querySelector('.og-file span').textContent='写真を選ぶ';
  if(!busy()&&e.target.matches?.('[data-photograph]>canvas'))e.target.parentElement.querySelector('input[type=file]')?.click();
 });
}
