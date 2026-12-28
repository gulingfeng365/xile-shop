// Alternative, explicitly selected successor to the #341 entry. Uses the
// existing class name/DO namespace; never register a second concurrent owner.
import {DurableObject} from 'cloudflare:workers';
import {RegionalMotionWithLake} from './world63-regional-lake-owner.mjs';
export {withRegionalLakeMotion as withRegionalMotion} from './world63-regional-lake-owner.mjs';
export class World63RegionalMotionOwner extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.controller=new RegionalMotionWithLake(ctx,env)}
 fetch(req){return this.controller.fetch(req)}
 alarm(){return this.controller.alarm()}
}
