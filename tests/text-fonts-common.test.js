import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {TEXT_FONTS,createTextFontLibrary,fontCovers} from '../src/text-fonts.js';
import {parseTextFont,textSketchLayout} from '../src/text-sketch.js';

const read=async file=>{const b=await fs.readFile('assets/fonts/'+file);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
const calls=[];
const fetchFont=async url=>{calls.push(url);return {ok:true,arrayBuffer:()=>read(url.replace('fonts/',''))};};
const texts=['部品No.12-A','工場保全管理\n点検済','AVATAR Type To.','ヴァイオリン「（株）」、。ー〜','髙﨑①②㎜φ±℃','ｱｲｳ゛ １２３ＡＢＣ'];

test('the small file gives exactly the same outlines, kerning and vertical forms',async()=>{
 for(const entry of TEXT_FONTS.filter(f=>f.common)){
  const full=parseTextFont(await read(entry.file)),small=parseTextFont(await read(entry.common));
  for(const text of texts)for(const writingMode of ['horizontal','vertical']){
   assert.ok(fontCovers(small,text),entry.id+text);
   const spec={text,height:20,spacing:1,writingMode};
   assert.deepEqual(textSketchLayout(small,spec),textSketchLayout(full,spec),entry.id+' '+writingMode+' '+text);
  }
  // Every shared character keeps its outline and its advance.
  let shared=0;
  for(const code of Object.keys(small.tables.cmap.glyphIndexMap).map(Number)){
   if(code%7)continue;
   const a=small.charToGlyph(String.fromCodePoint(code)),b=full.charToGlyph(String.fromCodePoint(code));
   assert.equal(a.advanceWidth,b.advanceWidth);assert.equal(a.getPath(0,0,1000).toPathData(2),b.getPath(0,0,1000).toPathData(2),code.toString(16));shared++;
  }
  assert.ok(shared>1000);
 }
});
test('a rare character loads the complete font, and only then',async()=>{
 calls.length=0;const library=createTextFontLibrary(parseTextFont,{fetchFont});
 const small=await library.load('gothic','点検');assert.deepEqual(calls,['fonts/NotoSansCJKjp-Regular-common.otf']);
 const full0=parseTextFont(await read('NotoSansCJKjp-Regular.otf'));
 const rare=Object.keys(full0.tables.cmap.glyphIndexMap).map(Number).map(c=>String.fromCodePoint(c)).find(c=>c>'一'&&!fontCovers(small,c));
 assert.equal(library.needsComplete(small,'点検'),false);assert.equal(library.needsComplete(small,rare),true);
 const full=await library.load('gothic',rare);assert.equal(calls.length,2);assert.ok(fontCovers(full,rare));assert.equal(library.needsComplete(full,'\u{10FFFD}'),false,'no endless reload');
 assert.equal(await library.load('gothic','点検'),full);assert.equal(calls.length,2);
});
