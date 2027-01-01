// Road coordinates are in metres, north is +z. These records are shared by
// the street renderer, collision checks, navigation, and interior transitions.
export const lots = [];
export const furniture = [];
export const obstacles = [];
export const rows = ['梧桐里','鹭溪里','金桂里','青石里','夏木里','南栖里'];

function footprint(x,z,w,d) {
  obstacles.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
}
function place(kind,x,z,w,d) {
  furniture.push({kind,x,z,w,d});
  footprint(x,z,w,d);
}

// Heights are specified by row, west to east. A zero reserves a row of
// townhouses. Pair the towers asymmetrically to preserve long sight lines.
const heights = [
  [12, 0,14, 0],
  [ 0, 0, 0, 0],
  [ 0,20, 0, 0],
  [ 0, 0, 0,18],
  [ 0, 0, 0, 0],
  [ 0,16,23, 0],
];
rows.forEach((street,row)=>{
  const front = -19.3-row*9.7;
  let unit=0;
  function build(x,w,d,floors,kind) {
    const id='s'+(row+1)+'-'+(++unit);
    const z=front-d/2;
    const name=street+unit+(kind==='tower'?'座':'号');
    lots.push({id,name,x,z,w,d,front,doorX:x,floors,kind});
    footprint(x,z,w,d);
    // Slim planted boxes are set beside the entry, never on its centre line.
    place('pot',x+Math.sign(x)*(w/2-.54),front+.28,.71,.44);
  }
  for(const [col,x] of [-27,-10.4,10.4,27].entries()){
    const h=heights[row][col];
    if(h)build(x,8.25,5.8,h,'tower');
    else if(Math.abs(x)>20)build(x,7.55,5.1,2+(row+col)%2,'house');
    else {
      build(x-2.99,4.95,4.6,2+(row+col)%2,'house');
      build(x+2.99,4.95,4.6,2+(row+col+1)%2,'house');
    }
  }
  for(const side of [-1,1]){
    place('tree',side*3.86,front-2.05,.78,.78);
    place('lamp',side*2.87,front-.56,.22,.22);
    place('tree',side*21.7,front-2.39,.78,.78);
    place('lamp',side*16.74,front-4.27,.22,.22);
    if(row%2)place('bench',side*3.94,front-4.5,.55,1.64);
    // The bike stands and boards face the avenue, with their long axis north-south.
    const kind=['bike','bins','notice'][(row+(side>0?1:0))%3];
    place(kind,side*21.74,front-4.56,.81,2.03);
  }
});
