// One short answer to "is my work safe?". The separate states stay in the
// document for other views; this badge combines them and explains the rest.
export function saveSummary({state,blank=false,time='',draft='',configured=false}){
 const target=configured?'「上書き保存」で同じファイルに保存できます。':'「上書き保存」を押すと、最初に保存先を選びます。';
 if(state==='saving')return {text:'保存中…',tone:'busy',detail:''};
 if(state==='error')return {text:'保存できませんでした',tone:'error',detail:'もう一度保存してください。'};
 if(state==='saved')return {text:'保存済み'+(time&&' '+time),tone:'good',detail:target};
 if(state==='downloaded')return {text:'ダウンロード済み'+(time&&' '+time),tone:'good',detail:'保存先はブラウザーのダウンロード一覧で確認できます。'+target};
 if(state==='loaded')return {text:'変更なし',tone:'good',detail:'開いた内容から変更はありません。'+target};
 if(blank)return {text:'新規',tone:'plain',detail:'作図を始めると、作業中の内容をこのブラウザーに自動で控えます。'};
 if(draft.includes('失敗'))return {text:'未保存・自動の控えも失敗',tone:'error',detail:'ファイルに保存してください。'};
 if(draft.includes('保存済み'))return {text:'未保存（自動の控えあり）',tone:'warn',detail:'作業中の内容は、このブラウザーに自動で控えています。ほかの端末で使うときや確実に残すときは、ファイルに保存してください。'+target};
 return {text:'未保存',tone:'warn',detail:'変更をまだファイルに保存していません。'+target};
}
export const saveSummaryStyle=`
#project-save-status>:is(#project-save-state,#project-save-time,#project-save-target,#project-draft-status){display:none!important}
#project-save-status>#project-save-summary[data-tone=plain]{color:#c0ccd6;background:#20303e;border-color:#3d5061}
#project-save-status>#project-save-summary[data-tone=warn]{color:#ffda89;background:#3a3020;border-color:#68512b}
#project-save-status>#project-save-summary[data-tone=good]{color:#8ce5bb;background:#163a2d;border-color:#2d6850}
#project-save-status>#project-save-summary[data-tone=busy]{color:#a6e1ff;background:#153749;border-color:#32647d}
#project-save-status>#project-save-summary[data-tone=error]{color:#ffc0b8;background:#482b2b;border-color:#8c4a45}
`;
export function installSaveSummary(root){
 const document=root.ownerDocument,get=id=>document.getElementById(id);
 const style=document.createElement('style');style.textContent=saveSummaryStyle;document.head.append(style);
 const badge=document.createElement('span');badge.id='project-save-summary';root.prepend(badge);
 function render(){
  const label=get('project-save-state'),draft=get('project-draft-status');
  const {text,tone,detail}=saveSummary({state:label.dataset.state,blank:label.dataset.blank==='true',
   time:(get('project-save-time').textContent.match(/\d+:\d+/)||[''])[0],
   draft:draft&&!draft.hidden?draft.textContent:'',configured:get('project-save-target').dataset.configured==='true'});
  // A stored error message says more than the general advice.
  const title=label.dataset.state==='error'&&label.title||detail;
  if(badge.textContent!==text)badge.textContent=text;
  if(badge.dataset.tone!==tone)badge.dataset.tone=tone;
  if(badge.title!==title)badge.title=title;
 }
 new MutationObserver(render).observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-state','data-blank','data-configured','hidden']});
 render();
}
