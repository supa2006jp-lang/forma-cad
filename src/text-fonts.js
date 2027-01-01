// Static, redistributable outline fonts; no system-font access or external runtime requests.
export const TEXT_FONTS=Object.freeze([
 {id:'gothic',label:'ゴシック',name:'Noto Sans CJK JP',file:'NotoSansCJKjp-Regular.otf',common:'NotoSansCJKjp-Regular-common.otf'},
 {id:'gothic-bold',label:'太字ゴシック',name:'Noto Sans CJK JP Bold',file:'NotoSansCJKjp-Bold.otf',common:'NotoSansCJKjp-Bold-common.otf'},
 {id:'mincho',label:'明朝',name:'Noto Serif CJK JP',file:'NotoSerifCJKjp-Regular.otf',common:'NotoSerifCJKjp-Regular-common.otf'},
 {id:'rounded',label:'丸ゴシック',name:'Zen Maru Gothic',file:'ZenMaruGothic-Regular.ttf'}
].map(Object.freeze));
export const DEFAULT_TEXT_FONT=TEXT_FONTS[0].id;
export const TEXT_FONT_ASSETS=[...TEXT_FONTS.flatMap(f=>f.common?[f.file,f.common]:[f.file]),'OFL.txt','NotoSerif-OFL.txt','ZenMaruGothic-OFL.txt','NOTICE.txt'];

// The common files hold the same outlines for everyday Japanese and Latin
// characters in about a quarter of the download. Anything else in the text
// loads the complete font, so the choice of characters stays the same.
export const fontCovers=(font,text)=>[...String(text??'').normalize('NFC')].every(c=>/\s/u.test(c)||font.charToGlyphIndex(c));
export function createTextFontLibrary(parse,{fetchFont=(...args)=>fetch(...args)}={}){
 const cache=new Map(),common=new WeakSet();
 function read(entry,file){
  if(!cache.has(file)){
   const pending=(async()=>{const response=await fetchFont('fonts/'+file);if(!response.ok)throw Error(entry.label+'を読み込めません。選び直して再試行するか、フォントファイルを指定してください');return parse(await response.arrayBuffer());})();
   cache.set(file,pending);pending.catch(()=>{if(cache.get(file)===pending)cache.delete(file);});
  }
  return cache.get(file);
 }
 return {
  async load(id,text=''){
   const entry=TEXT_FONTS.find(font=>font.id===id);if(!entry)throw Error('フォントを選んでください');
   if(!entry.common||cache.has(entry.file))return read(entry,entry.file);
   const font=await read(entry,entry.common);common.add(font);
   return fontCovers(font,text)?font:read(entry,entry.file);
  },
  // True only while a larger file could still supply a missing character.
  needsComplete:(font,text)=>common.has(font)&&!fontCovers(font,text)
 };
}
