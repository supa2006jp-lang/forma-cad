import {sample} from './organic-lattice.js';
import {refineSculptRegion} from './sculpt-refine.js';
import {inspectSculptSurface} from './sculpt-safety.js';

const key=(a,b)=>Math.min(a,b)+','+Math.max(a,b);
const maxFaces=9600;
// Joints and split parts are cut through narrow collars. Keep the regular
// spacing there, because their clearances were tuned on it. The shallow relief
// for single-colour prints also relies on the regular cells.
export const wantsFineTips=s=>!!s.fineTips&&!s.monochrome&&!s.kit&&!s.kitCore&&!s.articulations?.length&&!s.joint&&!s.joints?.length&&!s.printPack;
// The regular grid is coarse for an ear tip, a finger or a tail while a belly
// wastes the same spacing. Split only sharply folded cells and put the new
// points back on the exact field. Return the checked input on any doubt.
export function refineTips(mesh,info,bounds,sources,h,progress){
 const {vertices:v,triangles:t}=mesh,count=t.length/3;
 if(info.forms?.length||count>maxFaces*.86)return mesh;
 const normals=new Float64Array(t.length),edges=new Map();
 for(let i=0;i<t.length;i+=3){
  const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
  const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],u=v[c]-v[a],w=v[c+1]-v[a+1],q=v[c+2]-v[a+2];
  const n=[y*q-z*w,z*u-x*q,x*w-y*u],len=Math.hypot(...n)||1;
  for(let k=0;k<3;k++){
   normals[i+k]=n[k]/len;
   const id=key(t[i+k],t[i+(k+1)%3]);
   if(edges.has(id))edges.get(id).push(i);else edges.set(id,[i]);
  }
 }
 // Grounded soles stay planar.
 const low=info.floor==null?-Infinity:info.floor+h*.35;
 const folds=[...edges].filter(([,f])=>f.length===2).map(([id,[i,j]])=>[id.split(',').map(Number),
  normals[i]*normals[j]+normals[i+1]*normals[j+1]+normals[i+2]*normals[j+2]]);
 // Every extra face also costs time when the CAD solid is sewn. Start at the
 // sharpest folds and widen the region only while about a fifth is added.
 let region=null;
 for(const turn of [55,45,37,30,24]){
  const limit=Math.cos(turn*Math.PI/180),points=new Set(),chosen=new Set();
  for(const [ends,dot] of folds)if(dot<limit)for(const p of ends)if(v[p*3+2]>low)points.add(p);
  for(let i=0;i<t.length;i+=3)if(points.has(t[i])||points.has(t[i+1])||points.has(t[i+2]))
   for(let k=0;k<3;k++)chosen.add(key(t[i+k],t[i+(k+1)%3]));
  if(region?.size&&chosen.size*2>count*.24)break;
  region=chosen;
 }
 if(!region.size)return mesh;
 progress?.({stage:'耳や指先などの細かい所を整えています'});
 try{
  const {mesh:split,added}=refineSculptRegion(mesh,{center:[0,0,0],radius:1},
   {regionEdges:region,edgeLength:h*.5,maxTriangles:Math.min(maxFaces,Math.round(count*1.24))});
  if(!added)return mesh;
  const {values:f,size:[nx,ny,nz],origin,h:s}=sample(info,bounds,sources,h*.5);
  const value=(x,y,z)=>{
   x=(x-origin[0])/s;y=(y-origin[1])/s;z=(z-origin[2])/s;
   const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
   if(i<0||j<0||k<0||i>=nx-1||j>=ny-1||k>=nz-1)return NaN;
   x-=i;y-=j;z-=k;
   const o=i+nx*(j+ny*k),mix=(a,b,q)=>a+(b-a)*q,row=p=>mix(f[p],f[p+1],x);
   return mix(mix(row(o),row(o+nx),y),mix(row(o+nx*ny),row(o+nx*ny+nx),y),z);
  };
  const next=split.vertices.slice(),sole=info.floor??-Infinity,total=next.length/3;
  // Correct the old points as well. Leaving averaged neighbours next to exact
  // ones would turn a clean ridge into small steps.
  function project(out){
   for(let id=0;id<total;id++){
    const p=id*3;let x=out[p],y=out[p+1],z=out[p+2];
    if(split.vertices[p+2]<=low)continue;
    for(let step=0;step<3;step++){
     const d=value(x,y,z),e=s*.5;
     const a=(value(x+e,y,z)-value(x-e,y,z))/(2*e),b=(value(x,y+e,z)-value(x,y-e,z))/(2*e),c=(value(x,y,z+e)-value(x,y,z-e))/(2*e);
     const sq=a*a+b*b+c*c;
     if(!(sq>.01)||!Number.isFinite(d))break;
     grad[p]=a/Math.sqrt(sq);grad[p+1]=b/Math.sqrt(sq);grad[p+2]=c/Math.sqrt(sq);
     const q=Math.max(-.35*h,Math.min(.35*h,d/Math.sqrt(sq)))/Math.sqrt(sq);
     x-=a*q;y-=b*q;z=Math.max(sole,z-c*q);
    }
    // A point that wandered belongs to a neighbouring fold of the field.
    if(Math.hypot(x-split.vertices[p],y-split.vertices[p+1],z-split.vertices[p+2])<h*.8){out[p]=x;out[p+1]=y;out[p+2]=z;}
   }
  }
  const grad=new Float64Array(next.length),around=Array.from({length:total},()=>new Set()),ft=split.triangles;
  for(let i=0;i<ft.length;i+=3)for(let k=0;k<3;k++)around[ft[i+k]].add(ft[i+(k+1)%3]).add(ft[i+(k+2)%3]);
  project(next);
  // Even out slivers inside the surface. Later brushes and raised features
  // are weakened as soon as one thin triangle would fold.
  for(let pass=0;pass<3;pass++){
   const from=next.slice();
   for(let id=0;id<total;id++){
    const p=id*3,near=around[id];
    if(split.vertices[p+2]<=low||!near.size)continue;
    let x=0,y=0,z=0;
    for(const n of near){x+=from[n*3];y+=from[n*3+1];z+=from[n*3+2];}
    x=x/near.size-from[p];y=y/near.size-from[p+1];z=z/near.size-from[p+2];
    const along=x*grad[p]+y*grad[p+1]+z*grad[p+2];
    next[p]+=.5*(x-along*grad[p]);next[p+1]+=.5*(y-along*grad[p+1]);next[p+2]=Math.max(sole,next[p+2]+.5*(z-along*grad[p+2]));
   }
   project(next);
  }
  for(const scale of [1,.6,.3]){
   const vertices=scale===1?next:split.vertices.map((n,i)=>n+(next[i]-n)*scale);
   const shape={vertices,triangles:split.triangles},checked=inspectSculptSurface(shape);
   if(checked.ok&&checked.checked.shells.length===1)return shape;
  }
 }catch{}
 return mesh;
}
