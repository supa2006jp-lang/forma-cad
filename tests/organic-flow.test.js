import test from 'node:test';
import assert from 'node:assert/strict';
import {ConeGeometry,Vector3} from 'three';
import {smoothNormals} from '../src/smooth-display.js';
import {followable,pullDelta} from '../src/organic-paint-input.js';
import {withoutStrokes} from '../src/organic-actions.js';
import {heavyProject} from '../src/project-weight.js';
import {mainPages,moreGroups,pages} from '../src/organic-guided.js';
import {organicPreset} from '../src/organic-profile.js';
import {organicSurface} from '../src/organic-field.js';
import {finishOrganic} from '../src/organic-finish.js';

test('a pull keeps the touched point under the cursor up to its reach',()=>{
 const near=pullDelta(new Vector3(0,0,8),10,.65);
 assert.ok(Math.abs(near.delta.z*.65-8)<1e-9);assert.equal(near.part,1);
 const far=pullDelta(new Vector3(0,0,26),10,.65);
 assert.equal(far.reach,13);assert.equal(far.part,.5);assert.ok(Math.abs(far.delta.length()*.65-13)<1e-9);
 assert.ok(followable.has('grab')&&followable.has('inflate')&&!followable.has('refine')&&!followable.has('mask'));
});
test('refused strokes leave the shape and every later undo state with one step each',()=>{
 const s=(...surface)=>({surface}),a={n:1},b={n:2},c={n:3};
 const undo=[{s:s()},{s:s(a)},{s:s(a,b)}],now=s(a,b,c);
 withoutStrokes(now,[JSON.stringify(b)],undo);
 assert.deepEqual(now.surface,[a,c]);assert.deepEqual(undo.map(p=>p.s.surface),[[],[a]]);
 withoutStrokes(now,[JSON.stringify(c)],undo);
 assert.deepEqual(now.surface,[a]);assert.deepEqual(undo.map(p=>p.s.surface),[[]]);
});
test('only new preview strokes may be refused, and the ones after them still apply',()=>{
 const spec={...organicPreset('sphere'),type:'organicPreview'},base=organicSurface({...spec,surface:[]});
 // Work on the same spot again and again until the surface has to fold.
 const surface=[];let failed=false,mesh=base;
 for(let i=0;i<90&&!failed;i++){
  let near=0,best=-Infinity;const a=i*.7,aim=[Math.cos(a)*9,Math.sin(a)*9];
  for(let j=0;j<mesh.vertices.length;j+=3){
   const d=mesh.vertices[j+2]-3*Math.hypot(mesh.vertices[j]-aim[0],mesh.vertices[j+1]-aim[1]);
   if(d>best){best=d;near=j;}
  }
  surface.push({brush:'inflate',path:[[...mesh.vertices.slice(near,near+3),0,0,1]],radius:10,strength:.9,detail:true});
  try{mesh=finishOrganic(base,{...spec,surface},[]);}catch(e){failed=true;assert.match(e.message,/折り返す/);}
 }
 assert.ok(failed,'found a stroke that folds');
 const last=surface.length-1,side={brush:'inflate',path:[[base.vertices[0],base.vertices[1],base.vertices[2],0,0,1]],radius:6,strength:.3};
 const kept=finishOrganic(base,{...spec,surface:surface.slice(0,last)},[]);
 const out=finishOrganic(base,{...spec,surface,trial:[last]},[]);
 assert.deepEqual(out.finish.refused,[last]);assert.deepEqual(out.vertices,kept.vertices);
 assert.equal(finishOrganic(base,{...spec,surface:surface.slice(0,last)},[]).finish.refused,undefined);
 const more=finishOrganic(base,{...spec,surface:[...surface,side],trial:[last,last+1]},[]);
 assert.equal(more.finish.refused[0],last);
 // Creating the solid never skips a stroke silently.
 assert.throws(()=>finishOrganic(base,{...spec,type:'organic',surface,trial:[last]},[]),/折り返す/);
});
test('the tip of a cone is shaded evenly and its rim stays sharp',()=>{
 const g=new ConeGeometry(4,14,24,6).toNonIndexed();g.computeVertexNormals();
 const out=smoothNormals(g),p=g.attributes.position,tips=[],rim=[];
 for(let i=0;i<p.count;i++){
  const n=out.slice(i*3,i*3+3);
  if(p.getY(i)>6.99)tips.push(n);
  if(p.getY(i)<-6.99&&g.attributes.normal.getY(i)<-.9)rim.push(n);
 }
 assert.ok(tips.length>12&&tips.every(n=>n[1]>.99),'one normal at the tip');
 assert.ok(rim.every(n=>n[1]<-.999),'flat base');
});
test('only large projects are compressed without asking, whatever made them large',()=>{
 const f=(type,n)=>({spec:{type},outputs:[{brep:'x'.repeat(n)}]});
 assert.equal(heavyProject([f('organic',2_000_000)]),true);assert.equal(heavyProject([f('organic',5000)]),false);
 const mesh={triangles:{length:100_000},vertices:{length:50_000},normals:{length:50_000}};
 assert.equal(heavyProject([{kind:'extrusion',cadResult:{outputs:[mesh]}}]),true,'a fillet is mostly display triangles');
 assert.equal(heavyProject([{kind:'sketch'},{kind:'extrusion',cadResult:{outputs:[{}]}}]),false);
});
test('every settings page is either in sight or in one group of the folded list',()=>{
 const all=[...mainPages,...moreGroups.flatMap(g=>g[1])];
 assert.deepEqual([...all].sort(),Object.keys(pages).sort());assert.equal(new Set(all).size,all.length);
});
