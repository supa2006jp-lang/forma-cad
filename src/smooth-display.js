import {BufferAttribute} from 'three';

// Organic solids are stored as thousands of flat CAD faces. Shade them as one
// continuous surface without touching the real normals: picking, rebuilds and
// exports keep reading the exact facets.
const settingKey='forma.organic.smooth-display.v1';
const amount={value:1};
try{if(localStorage.getItem(settingKey)==='off')amount.value=0;}catch{}
export const smoothDisplay=()=>amount.value>0;
export function setSmoothDisplay(on){
 amount.value=on?1:0;
 try{localStorage.setItem(settingKey,on?'on':'off');}catch{}
}
export function organicBodies(features){
 const ids=new Set();
 for(const f of features)if(f.spec?.type==='organic'&&['shape','merge'].includes(f.spec.mode)){
  ids.add(f.spec.id);
  for(const o of f.outputs||[])ids.add(o.id);
 }
 return ids;
}
// Join faces across every shared edge flatter than the crease angle, then
// average each joined fan. Opposite sides of a pointed tip meet through their
// neighbours and shade evenly, while sockets and flat soles stay crisp.
export function smoothNormals(geometry,crease=58){
 const p=geometry.attributes.position,n=geometry.attributes.normal,ix=geometry.index;
 if(!p||!n)return null;
 const total=ix?.count??p.count,limit=Math.cos(crease*Math.PI/180);
 const ids=new Int32Array(p.count),points=new Map();
 for(let i=0;i<p.count;i++){
  const key=Math.round(p.getX(i)*2e3)+','+Math.round(p.getY(i)*2e3)+','+Math.round(p.getZ(i)*2e3);
  let id=points.get(key);
  if(id===undefined)points.set(key,id=points.size);
  ids[i]=id;
 }
 const faces=new Float32Array(total),around=Array.from({length:points.size},()=>[]);
 const at=i=>ix?ix.getX(i):i,owner=new Int32Array(p.count).fill(-1);
 for(let i=0;i<total;i+=3){
  const a=at(i),b=at(i+1),c=at(i+2);
  const x=p.getX(b)-p.getX(a),y=p.getY(b)-p.getY(a),z=p.getZ(b)-p.getZ(a);
  const u=p.getX(c)-p.getX(a),v=p.getY(c)-p.getY(a),w=p.getZ(c)-p.getZ(a);
  faces[i]=y*w-z*v;faces[i+1]=z*u-x*w;faces[i+2]=x*v-y*u;
  for(const j of [a,b,c]){around[ids[j]].push(i);owner[j]=i;}
 }
 const unit=(f,k)=>faces[f+k]/(Math.hypot(faces[f],faces[f+1],faces[f+2])||1);
 // Fans around one point: face -> summed area vector of its smooth group.
 function fans(id){
  const list=around[id],parent=list.map((_,i)=>i),edges=new Map();
  const root=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
  list.forEach((f,i)=>{
   for(let k=0;k<3;k++){
    const other=ids[at(f+k)];if(other===id)continue;
    const j=edges.get(other);
    if(j===undefined){edges.set(other,i);continue;}
    const g=list[j];
    if(unit(f,0)*unit(g,0)+unit(f,1)*unit(g,1)+unit(f,2)*unit(g,2)>=limit)parent[root(i)]=root(j);
   }
  });
  const sums=new Map(),out=new Map();
  list.forEach((f,i)=>{
   const r=root(i);let v=sums.get(r);
   if(!v)sums.set(r,v=[0,0,0]);
   for(let k=0;k<3;k++)v[k]+=faces[f+k];
   out.set(f,v);
  });
  return out;
 }
 const groups=new Array(points.size);
 const out=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){
  const fan=groups[ids[i]]??=fans(ids[i]),[x,y,z]=fan.get(owner[i])||[0,0,0];
  const len=Math.hypot(x,y,z);
  out.set(len>1e-12?[x/len,y/len,z/len]:[n.getX(i),n.getY(i),n.getZ(i)],i*3);
 }
 return out;
}
// A missing attribute reads as zero in WebGL, so a replaced geometry falls
// back to its own normals.
export function applySmoothDisplay(mesh){
 const normals=smoothNormals(mesh.geometry);
 if(!normals)return;
 mesh.geometry.setAttribute('smoothNormal',new BufferAttribute(normals,3));
 const material=mesh.material;
 material.onBeforeCompile=shader=>{
  shader.uniforms.formaSmooth=amount;
  shader.vertexShader='attribute vec3 smoothNormal;\nuniform float formaSmooth;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',
   '#include <beginnormal_vertex>\n if(formaSmooth>.5&&dot(smoothNormal,smoothNormal)>.1)objectNormal=smoothNormal;');
 };
 material.customProgramCacheKey=()=>'forma-smooth';
 material.needsUpdate=true;
}
// Facet lines only scribble over an ear or a tail. Shapes with sockets, pins
// or split parts keep theirs, and the facet view shows all of them again.
export function softenEdges(lines,id,features){
 const spec=features.find(f=>f.spec?.type==='organic'&&(f.spec.id===id||f.outputs?.some(o=>o.id===id)))?.spec;
 if(!spec||spec.joint||spec.kit||spec.articulations?.length||spec.printPack||spec.fittings||spec.pedestal)return;
 const material=lines.material;
 material.onBeforeCompile=shader=>{
  shader.uniforms.formaSmooth=amount;
  shader.fragmentShader='uniform float formaSmooth;\n'+shader.fragmentShader.replace('void main() {','void main() {\n if(formaSmooth>.5)discard;');
 };
 material.customProgramCacheKey=()=>'forma-smooth-edges';
}
