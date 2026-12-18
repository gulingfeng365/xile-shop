// Broad phase for walking, including the thousands of probes made by route planning.
// Keep the actual test on the original footprints after narrowing to a 4 m cell.
export function indexStreet(world,boxes,sprites){
  const step=4,stride=Math.ceil((world.right-world.left)/step)+2;
  const col=x=>Math.floor((x-world.left)/step),row=z=>Math.floor((z-world.south)/step);
  const cells=new Map();
  function add(x0,x1,z0,z1,blocks){
    for(let x=col(x0);x<=col(x1);x++)for(let z=row(z0);z<=row(z1);z++){
      const key=x+stride*z;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(blocks);
    }
  }
  for(const b of boxes){
    // Plan with a little more clearance than the walker radius. This keeps
    // interpolated route segments from grazing a building corner between grid
    // nodes, which is especially important on the south extension.
    const margin=.52;
    const x0=b.x0-margin,x1=b.x1+margin,z0=b.z0-margin,z1=b.z1+margin;
    add(x0,x1,z0,z1,(x,z)=>x>x0&&x<x1&&z>z0&&z<z1);
  }
  for(const p of sprites)if(p.sprite==='tree'||p.sprite==='lamplight'){
    add(p.x-.39,p.x+.39,p.z-.39,p.z+.39,(x,z)=>(x-p.x)**2+(z-p.z)**2<.39**2);
  }
  return (x,z)=>{
    if(!(x>=world.left&&x<=world.right&&z>=world.south&&z<=world.north))return false;
    const cell=cells.get(col(x)+stride*row(z));
    return !cell||!cell.some(blocks=>blocks(x,z));
  };
}
