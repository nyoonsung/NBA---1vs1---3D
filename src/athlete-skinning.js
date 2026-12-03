const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export function resolveAthleteSkinWeights(position,segments) {
  if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)||!Number.isFinite(position.z)||
    !Array.isArray(segments)||!segments.length)throw new TypeError('A finite vertex and a non-empty segment list are required');
  const scored=[];
  for(const segment of segments){
    if(!segment||typeof segment.startBoneName!=='string'||typeof segment.endBoneName!=='string'||
      !segment.start||!segment.end||!Number.isFinite(segment.radius)||segment.radius<=0)
      throw new TypeError('A skin segment needs named bones, endpoints and a positive radius');
    const dx=segment.end.x-segment.start.x,dy=segment.end.y-segment.start.y,dz=segment.end.z-segment.start.z;
    const lengthSq=dx*dx+dy*dy+dz*dz;
    const t=lengthSq>1e-10?clamp(((position.x-segment.start.x)*dx+(position.y-segment.start.y)*dy+
      (position.z-segment.start.z)*dz)/lengthSq,0,1):0;
    const ox=position.x-(segment.start.x+dx*t),oy=position.y-(segment.start.y+dy*t),oz=position.z-(segment.start.z+dz*t);
    const distanceSq=ox*ox+oy*oy+oz*oz;
    scored.push({segment,t,distanceSq,score:Math.exp(-distanceSq/(2*segment.radius*segment.radius))});
  }
  scored.sort((a,b)=>b.score-a.score);
  const selected=scored.slice(0,3);
  if(selected[0].score<1e-10){selected.length=0;selected.push(scored.reduce((best,x)=>x.distanceSq<best.distanceSq?x:best,scored[0]));}
  const map=new Map();
  for(const item of selected){
    map.set(item.segment.startBoneName,(map.get(item.segment.startBoneName)||0)+item.score*(1-item.t));
    map.set(item.segment.endBoneName,(map.get(item.segment.endBoneName)||0)+item.score*item.t);
  }
  const best=[...map.entries()].filter(([,w])=>w>1e-8).sort((a,b)=>b[1]-a[1]).slice(0,4);
  const total=best.reduce((sum,[,w])=>sum+w,0);
  return total>1e-12?best.map(([name,w])=>[name,w/total]):[[selected[0].segment.startBoneName,1]];
}
