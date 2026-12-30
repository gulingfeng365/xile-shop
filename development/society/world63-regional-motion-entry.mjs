// Cloudflare-specific entry, exported only by the explicitly requested pilot
// build. The ordinary production build does not import this module.
import {DurableObject} from 'cloudflare:workers';
import {RegionalMotionOwner} from './world63-regional-motion-owner.mjs';
export {withRegionalMotion} from './world63-regional-motion-owner.mjs';

export class World63RegionalMotionOwner extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.controller=new RegionalMotionOwner(ctx,env)}
 fetch(request){return this.controller.fetch(request)}
 alarm(){return this.controller.alarm()}
}
