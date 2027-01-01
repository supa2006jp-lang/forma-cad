// Below this, readable JSON is worth more than the saved space.
const threshold=1_000_000;
// Estimate the JSON size from lengths alone. Curved faces such as fillets
// are almost entirely coordinates, normals and triangle indices.
export function heavyProject(features,limit=threshold){
 let size=0;
 for(const f of features){
  for(const o of f.cadResult?.outputs||f.outputs||[]){
   size+=(o.brep?.length||0)+((o.vertices?.length||0)+(o.normals?.length||0))*16+(o.triangles?.length||0)*5;
   if(size>=limit)return true;
  }
 }
 return false;
}
