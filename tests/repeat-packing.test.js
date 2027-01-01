import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {packRepeats,unpackRepeats,hasRepeats} from '../src/repeat-packing.js';
import {encodeProjectDocument,decodeProjectDocument,compactProjectData,hasCompactHeader} from '../src/project-codec.js';
import {processDocument} from '../src/document-worker.js';

const noise=(n,seed=1)=>Array.from({length:n},()=>{seed=seed*16807%2147483647;return (seed/2147483647-.5)*80;});
// Every step keeps the faces of the step before it and adds one.
function history(steps){
 const faces=[noise(6000,7)];
 return {format:'forma-cad',version:1,units:'mm',preview:'画像🛞',features:Array.from({length:steps},(_,i)=>{
  if(i)faces.splice(1,0,noise(120,i+50));
  const vertices=faces.flat();
  return {id:'f'+i,name:'フィレット'+i,kind:'cadop',outputs:[{id:'body',brep:'\nCASCADE "'+i+'"\n'.repeat(40),vertices,normals:vertices.map(v=>Math.fround(v/80)),triangles:vertices.map((_,k)=>k)}]};
 })};
}
test('bytes are restored exactly, including overlapping copies and unaligned repeats',()=>{
 const encoder=new TextEncoder(),text=JSON.stringify(noise(4000)),other=JSON.stringify(noise(900,4));
 for(const value of [text+text,'x'.repeat(5000),text+'🌀'+other+text.slice(777)+other.slice(13,4000)+text,'ab'.repeat(700)+other+'ab'.repeat(900)]){
  const bytes=encoder.encode(value),packed=packRepeats(bytes,{minimum:0});
  assert.ok(packed&&packed.length<bytes.length);assert.deepEqual(unpackRepeats(packed),bytes);
 }
 assert.equal(packRepeats(encoder.encode(text)),undefined,'nothing to share');assert.equal(packRepeats(encoder.encode('short')),undefined);
});
test('damaged references never read outside the data or exceed the limit',()=>{
 const bytes=new TextEncoder().encode(JSON.stringify(noise(900)).repeat(3)),packed=packRepeats(bytes);
 assert.throws(()=>unpackRepeats(packed,bytes.length-1),/壊れています/);
 for(const n of [3,4,5,8,12,packed.length-1])assert.throws(()=>unpackRepeats(packed.subarray(0,n)),/壊れています/);
 assert.throws(()=>unpackRepeats(bytes),/壊れています/);
 for(let i=4;i<24;i++){
  const bad=packed.slice();bad[i]^=0x55;
  try{assert.ok(unpackRepeats(bad).length<=96*1024*1024);}catch(error){assert.match(error.message,/壊れています/);}
 }
});
test('a file with a long history is much smaller and opens with identical contents',async()=>{
 const model=history(12),plain=JSON.stringify(model);
 const v1=await encodeProjectDocument(model,{compress:true}),v2=await encodeProjectDocument(model,{compress:true,repeats:true});
 assert.ok(v1.text.startsWith('{"format":"forma-cad-compressed","version":1,'));assert.ok(v2.text.startsWith('{"format":"forma-cad-compressed","version":2,'));
 assert.ok(v2.bytes<v1.bytes/3,v2.bytes+' / '+v1.bytes);assert.equal(v2.originalBytes,new TextEncoder().encode(plain).length);
 for(const saved of [v1,v2]){
  const opened=await decodeProjectDocument(saved.text,{draftSource:true});
  assert.equal(JSON.stringify(opened.document),plain);assert.equal(opened.compressed,true);assert.equal(opened.sourceBytes,saved.originalBytes);
  // Alternate formatting of the same envelope takes the JSON route.
  assert.equal(JSON.stringify((await decodeProjectDocument(JSON.stringify(JSON.parse(saved.text),null,1))).document),plain);
  const bytes=new TextEncoder().encode(saved.text);assert.ok(compactProjectData(bytes));assert.ok(await hasCompactHeader(new Blob([bytes])));
  assert.equal(JSON.stringify((await processDocument({action:'decode',text:new Blob([bytes]),options:{draftSource:true}})).document),plain);
 }
 await assert.rejects(()=>decodeProjectDocument(v2.text,{maxBytes:v2.originalBytes-1}),/MB以下/);
 const worker=await processDocument({action:'encode',document:model,options:{compress:true,repeats:true}});
 assert.equal(worker.text??await worker.blob.text(),v2.text);
});
test('a file without shared steps keeps the format that older versions open',async()=>{
 const model=history(1),saved=await encodeProjectDocument(model,{compress:true,repeats:true});
 assert.ok(saved.text.startsWith('{"format":"forma-cad-compressed","version":1,'));
 assert.equal(gunzipSync(Buffer.from(JSON.parse(saved.text).data,'base64')).toString(),JSON.stringify(model));assert.equal(hasRepeats(gunzipSync(Buffer.from(JSON.parse(saved.text).data,'base64'))),false);
});
test('a damaged file is reported and never opened',async()=>{
 const saved=JSON.parse((await encodeProjectDocument(history(6),{compress:true,repeats:true})).text);
 const data=Buffer.from(saved.data,'base64');data[data.length>>1]^=1;
 await assert.rejects(()=>decodeProjectDocument(JSON.stringify({...saved,data:data.toString('base64')})),/壊れて|展開できません/);
});
