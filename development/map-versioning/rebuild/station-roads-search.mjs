// Positive-cost search over actual pavement corners. A new edge consumes
// budget only when it is traversed, not when its name occurs on an adjacent
// zebra. The proposed graph is never evidence that a citizen can use it.
import {metre} from '../../../site/city2d-grid.js';
import {createStreetNetwork,streetId} from '../../../site/city2d-rebuild-streets.js';
const distance=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const length=points=>points.reduce((n,p,i)=>i?n+distance(points[i-1],p):0,0);
const limit=800*metre;

function heap(){
  const q=[];
  function push(item){
    let i=q.length;
    while(i>0){
      const j=(i-1)>>1;
      if(item.score>=q[j].score)break;
      q[i]=q[j];i=j;
    }
    q[i]=item;
  }
  function pop(){
    const head=q[0],tail=q.pop();
    if(q.length){
      let i=0;
      for(;;){
        let j=i*2+1;
        if(j>=q.length)break;
        if(j+1<q.length&&q[j+1].score<q[j].score)j++;
        if(q[j].score>=tail.score)break;
        q[i]=q[j];i=j;
      }
      q[i]=tail;
    }
    return head;
  }
  return {push,pop};
}

export function roadSearch(view,survey){
  const denied=new Set();
  const graph=createStreetNetwork({...view,external:(i,j,k)=>{
    const id=streetId(i,j,k);
    return survey.previous.has(id)||!denied.has(id)&&!!survey.review(i,j,k);
  }});
  function avoid(edge){denied.add(edge.id);graph.invalidate()}
  function find(home,shop,budget,selected){
    const origins=graph.anchors(home.point),targets=graph.anchors(shop.point);
    if(!origins.length||!targets.length)return null;
    const queue=heap(),best=new Map(),goals=new Map();
    for(const {node,path} of targets)goals.set(node.key,Math.min(goals.get(node.key)??Infinity,length(path)));
    function visit({node,path,id},parent){
      const d=(parent?.d??0)+length(path),estimate=d+distance(node.p,shop.point);
      if(estimate>limit)return;
      const travel=parent&&(parent.node.i!==node.i||parent.node.j!==node.j);
      const link=travel&&!selected.has(id)?survey.found.get(id):null;
      const count=(parent?.count??0)+(link?1:0);
      if(count>budget)return;
      let record=best.get(node.key);
      if(!record){record=Array(budget+1).fill(Infinity);best.set(node.key,record)}
      // Compare only with paths requiring no more new construction.
      if(record[count]<=d)return;
      for(let i=count;i<=budget&&record[i]>d;i++)record[i]=d;
      queue.push({node,d,count,link,parent,score:estimate+count*limit});
    }
    for(const a of origins)visit(a,null);
    for(let cur=queue.pop();cur;cur=queue.pop()){
      if(cur.d>best.get(cur.node.key)[cur.count])continue;
      if(cur.d+goals.get(cur.node.key)<=limit){
        const links=new Map();
        for(let row=cur;row;row=row.parent)if(row.link)links.set(row.link.id,row.link);
        return [...links.values()];
      }
      for(const step of graph.neighbours(cur.node))visit(step,cur);
    }
    return null;
  }
  return {avoid,find};
}
