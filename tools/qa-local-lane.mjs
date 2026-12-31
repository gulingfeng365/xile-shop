import {sandbox,guest} from '../development/society/preview.mjs';

// Developer-only. The production Worker must never import this module.
// No caller-supplied environment, database path, identity, cookie or assets.
export async function createLocalQaLane(){
 const env=sandbox(':memory:');
 try{
  const player=await guest(env.db,60);
  return {env,player,dispose:()=>env.db.close()};
 }catch(error){
  env.db.close();
  throw error;
 }
}
