// Position within one settlement's construction batch, independent of plots,
// street numbers and occupants. Ordinals are zero-based; floors and slots
// are one-based. "beds" always means beds per unit, never per building.
const count = n => Number.isSafeInteger(n) && n>=0;
function pairedFloors(site,levels) {
  if (!Number.isSafeInteger(levels) || levels<1 ||
      !Array.isArray(site?.bySize) || site.bySize.length!==4)
    throw new RangeError('无效楼层上限或户型');
  const [a,b,c,d]=site.bySize;
  if (!count(a) || !count(b) || !count(c) || !count(d) ||
      !count(site.units) || a+b+c+d!==site.units)
    throw new RangeError('户型与补建套数不符');
  return Math.floor(a/2);
}

// Only the initial paired studios consume two ordinals per physical floor.
// A remaining single receives a whole two-bed flat, never a phantom second unit.
function layout(bins,ordinal) {
  const [a,b,c]=bins;
  if (ordinal<a) return ordinal===a-1 && a%2
    ? {targetSize:1,beds:2,slots:1}
    : {targetSize:1,beds:1,slots:2};
  const size=ordinal<a+b ? 2 : ordinal<a+b+c ? 3 : 4;
  return {targetSize:size,beds:size,slots:1};
}

export function buildingCount(site,levels) {
  return Math.ceil((site.units-pairedFloors(site,levels))/levels);
}

export function buildingPlan(site,levels,buildingIndex) {
  const pairs=pairedFloors(site,levels);
  const total=site.units-pairs;
  if (!count(buildingIndex) || buildingIndex>=Math.ceil(total/levels)) return null;
  const start=buildingIndex*levels;
  const first=start+Math.min(start,pairs);
  const height=Math.min(levels,total-start);
  const floors=[];
  let ordinal=first;
  for (let floor=1;floor<=height;floor++) {
    const spec=layout(site.bySize,ordinal);
    floors.push({floor,first:ordinal,...spec});
    ordinal+=spec.slots;
  }
  return {levels:height,first,units:ordinal-first,floors};
}

export function locateUnit(site,levels,ordinal) {
  const pairs=pairedFloors(site,levels);
  if (!count(ordinal) || ordinal>=site.units) return null;
  const paired=ordinal<2*pairs;
  const index=paired ? Math.floor(ordinal/2) : ordinal-pairs;
  const {beds,targetSize}=layout(site.bySize,ordinal);
  return {buildingIndex:Math.floor(index/levels),floor:1+index%levels,
    slot:paired ? 1+ordinal%2 : 1,beds,targetSize};
}
