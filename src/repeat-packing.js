// Each step of the history stores the complete display mesh of its body, and
// most faces are identical to those of an earlier step. Gzip only sees the
// last 32 KB, so refer to earlier text anywhere in the file before gzip.
// The result is exact: unpackRepeats(packRepeats(b)) equals b byte for byte.
//
// magic | varint size | varint ops length | ops | literal bytes
// ops: (varint literal length, varint copy length, varint distance)*, then
// the remaining literals up to size. Project JSON never starts with the magic.
const magic=[0xff,0x46,0x52,0x31];
const block=32,base=0x01000193;
// At least this much must be repeated, otherwise keep the older format that
// every previous version of FORMA CAD can open.
const worthwhile=.25;
export const REPEAT_MAX_BYTES=96*1024*1024;

export function hasRepeats(bytes){return bytes.length>=magic.length&&magic.every((b,i)=>bytes[i]===b);}

class Output {
 constructor(size){this.data=new Uint8Array(size);this.length=0;}
 reserve(n){
  if(this.length+n<=this.data.length)return;
  const next=new Uint8Array(Math.max(this.data.length*2,this.length+n));
  next.set(this.data.subarray(0,this.length));this.data=next;
 }
 varint(value){
  this.reserve(5);
  while(value>127){this.data[this.length++]=value&127|128;value=Math.floor(value/128);}
  this.data[this.length++]=value;
 }
 bytes(part){this.reserve(part.length);this.data.set(part,this.length);this.length+=part.length;}
 result(){return this.data.subarray(0,this.length);}
}

export function packRepeats(source,{minimum=worthwhile}={}){
 const size=source.length;
 if(size<block*4||size>REPEAT_MAX_BYTES)return;
 const bits=Math.min(22,Math.max(10,Math.ceil(Math.log2(size/block))+1));
 const table=new Int32Array(1<<bits).fill(-1),shift=32-bits;
 let drop=1;for(let i=1;i<block;i++)drop=Math.imul(drop,base);
 const slot=hash=>Math.imul(hash^hash>>>15,0x9e3779b1)>>>shift;
 const ops=new Output(4096),literals=new Output(Math.ceil(size/2));
 let hash=0,literal=0,copied=0,i=0;
 const start=at=>{hash=0;for(let k=0;k<block;k++)hash=Math.imul(hash,base)+source[at+k]|0;};
 start(0);
 for(;;){
  const key=slot(hash),from=table[key];
  // Remember every aligned block. The newest one is the nearest to copy.
  if(i%block===0)table[key]=i;
  let length=0,back=0;
  if(from>=0&&from<i){
   while(i+length<size&&source[from+length]===source[i+length])length++;
   if(length>=block)while(i-back>literal&&from-back>0&&source[from-back-1]===source[i-back-1])back++;
  }
  if(length>=block){
   const at=i-back;
   ops.varint(at-literal);ops.varint(length+back);ops.varint(i-from);
   literals.bytes(source.subarray(literal,at));
   copied+=length+back;
   // Index the copied run too, so a later step finds the nearest version.
   const next=i+length;
   for(let p=Math.ceil((i+1)/block)*block;p+block<=next;p+=block){start(p);table[slot(hash)]=p;}
   literal=i=next;
   if(i+block>size)break;
   start(i);continue;
  }
  if(i+block>=size)break;
  hash=Math.imul(hash-Math.imul(source[i],drop)|0,base)+source[i+block]|0;i++;
 }
 if(copied<size*minimum)return;
 literals.bytes(source.subarray(literal));
 const result=new Output(ops.length+literals.length+32);
 result.bytes(magic);result.varint(size);result.varint(ops.length);
 result.bytes(ops.result());result.bytes(literals.result());
 const packed=result.result();
 // A damaged model is worse than a large file. Prove the round trip first.
 const restored=unpackRepeats(packed,size);
 for(let k=0;k<size;k++)if(restored[k]!==source[k])return;
 return packed;
}

const damaged=()=>Error('軽量保存データが壊れています。');
export function readRepeatSize(bytes){return varint({bytes,at:magic.length,end:bytes.length});}
function varint(cursor){
 let value=0,scale=1;
 for(let n=0;n<5;n++){
  if(cursor.at>=cursor.end)throw damaged();
  const b=cursor.bytes[cursor.at++];
  value+=(b&127)*scale;scale*=128;
  if(b<128)return value;
 }
 throw damaged();
}
export function unpackRepeats(bytes,maxBytes=REPEAT_MAX_BYTES){
 if(!hasRepeats(bytes))throw damaged();
 const cursor={bytes,at:magic.length,end:bytes.length},size=varint(cursor);
 if(size>maxBytes||size>REPEAT_MAX_BYTES)throw damaged();
 const length=varint(cursor);
 let literal=cursor.at+length,at=0;
 if(literal>bytes.length)throw damaged();
 cursor.end=literal;
 const output=new Uint8Array(size);
 const take=n=>{
  if(literal+n>bytes.length||at+n>size)throw damaged();
  output.set(bytes.subarray(literal,literal+n),at);literal+=n;at+=n;
 };
 while(cursor.at<cursor.end){
  take(varint(cursor));
  const count=varint(cursor),distance=varint(cursor);
  if(!distance||distance>at||at+count>size)throw damaged();
  if(distance>=count)output.copyWithin(at,at-distance,at-distance+count);
  else for(let k=0;k<count;k++)output[at+k]=output[at-distance+k];
  at+=count;
 }
 take(bytes.length-literal);
 if(at!==size)throw damaged();
 return output;
}
