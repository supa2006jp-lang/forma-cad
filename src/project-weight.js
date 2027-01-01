// Below this, readable JSON is worth more than the saved space.
const threshold=1_000_000;
export function heavyOrganic(features,limit=threshold){
 let size=0;
 for(const f of features){
  if(f.spec?.type!=='organic')continue;
  for(const o of f.outputs||[])if((size+=(o.brep?.length||0)+(o.vertices?.length||0)*12)>=limit)return true;
 }
 return false;
}
