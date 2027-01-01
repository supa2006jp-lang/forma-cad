import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Quaternion,SphereGeometry} from 'three';
import {smoothNormals,organicBodies} from '../src/smooth-display.js';
import {penForce,pullToward} from '../src/organic-paint-input.js';
import {paintSurface,readGestures} from '../src/organic-brush.js';
import {creationSteps,stepOf} from '../src/organic-progress.js';
import {organicPreset} from '../src/organic-profile.js';
import {organicSurface} from '../src/organic-field.js';
import {tabGroups,tabNames,tabs} from '../src/organic-design-fields.js';
import {findTasks,manuals,searchManuals} from '../src/manual-catalog.js';
import {inspectSculptSurface} from '../src/sculpt-safety.js';

test('smooth shading joins shallow facets, keeps square edges and never edits the real normals',()=>{
 const ball=new SphereGeometry(10,24,16).toNonIndexed();ball.computeVertexNormals();
 const before=ball.attributes.normal.array.slice(),out=smoothNormals(ball),p=ball.attributes.position;
 let worst=1;
 for(let i=0;i<p.count;i++)worst=Math.min(worst,(p.getX(i)*out[i*3]+p.getY(i)*out[i*3+1]+p.getZ(i)*out[i*3+2])/10);
 assert.ok(worst>.985,String(worst));assert.deepEqual(ball.attributes.normal.array,before);
 const box=new BoxGeometry(10,10,10);
 smoothNormals(box).forEach((n,i)=>assert.ok(Math.abs(n-box.attributes.normal.array[i])<1e-6));
 assert.deepEqual([...organicBodies([{spec:{type:'organic',mode:'shape',id:'a'},outputs:[{id:'b'}]},{spec:{type:'organic',mode:'fit',id:'c'}},{spec:{type:'shell',id:'d'}}])],['a','b']);
});
test('pulling a facing surface lifts it, while the silhouette follows the pointer',()=>{
 const q=new Quaternion(),front=pullToward(30,0,[0,0,1],q),edge=pullToward(30,0,[1,0,0],q);
 assert.ok(front.z>20&&front.x>8);assert.deepEqual(edge.toArray(),[30,0,0]);
});
test('pen pressure scales each part of a stroke and is validated with its path',()=>{
 assert.equal(penForce(1),1);assert.ok(penForce(.1)<.3&&penForce(0)>.1);
 const g=new SphereGeometry(10,32,24),mesh=organicSurface({...organicPreset('sphere')});g.dispose();
 const base={brush:'inflate',path:[[0,0,0,0,0,1]],radius:6,strength:1};
 const top=Math.max(...mesh.vertices.filter((_,i)=>i%3===2)),x=mesh.vertices.findIndex((z,i)=>i%3===2&&z===top)-2;
 base.path=[[...mesh.vertices.slice(x,x+3),0,0,1]];
 const moved=press=>{const r=paintSurface(mesh,press?{...base,press:[press]}:base);return Math.max(...r.vertices.map((n,i)=>Math.abs(n-mesh.vertices[i])));};
 assert.ok(moved(.25)<moved()*.4);assert.ok(Math.abs(moved(1)-moved())<1e-9);
 assert.throws(()=>readGestures([{...base,press:[.5,.5]}]),/筆圧/);
});
test('fine tips add faces only to new shapes and keep one closed shell',()=>{
 for(const name of ['cat','tail','doll']){
  const s=organicPreset(name);assert.equal(s.fineTips,true);
  const fine=organicSurface(s),plain=organicSurface({...s,fineTips:undefined});
  assert.ok(fine.triangles.length>plain.triangles.length&&fine.triangles.length/3<=9600,name);
  assert.ok(inspectSculptSurface(fine).ok,name);
 }
});
test('every arrangement item belongs to exactly one of five groups',()=>{
 assert.equal(tabGroups.length,5);
 assert.deepEqual(tabGroups.flatMap(g=>g[2]).sort(),Object.keys(tabNames).sort());
 assert.ok(tabs(organicPreset('cat')).length>9);
});
test('creation messages advance through the four visible steps',()=>{
 assert.equal(creationSteps.length,4);
 assert.deepEqual(['輪郭と接続を計算しています','表面の加工と保護を確認しています','接続と面の向きを検査してソリッドに変換しています','色ごとにボディを分けています','デザインに追加しています'].map(stepOf),[0,1,2,1,3]);
});
test('the organic manual answers goals in everyday words',()=>{
 const {tasks}=manuals.organic,hit=q=>findTasks(tasks,q).map(i=>tasks[i][0]);
 assert.ok(hit('目 彫る').includes('目をくぼませる・彫る'));assert.deepEqual(hit('倒れ'),['倒れないようにする']);
 assert.equal(hit('').length,tasks.length);assert.ok(searchManuals('筆圧').includes('organic'));
});
