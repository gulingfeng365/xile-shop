import {isG102CabinLeg,isG102CabinRoom} from './city2d-g102-cabin.js';
import {transitCabinLocation} from './city2d-rail-resume.js';

const commands=Object.freeze({Home:'row1',End:'row8'});
// The local coach has numbered rows, but no authenticated mapping to the
// locomotive. These are camera directions, never track bearings.
export function g102CabinEndYaw({leg,room,inside,windowSide,blocked,command}={}){
 if(inside!==true||windowSide!==0||blocked!==false||!isG102CabinLeg(leg)||!isG102CabinRoom(room)||
    room!==transitCabinLocation('高铁','G102',leg.from,leg.to)+':1')return null;
 return command==='row1'?0:command==='row8'?180:null
}

export function g102CabinEndKey(event,focusInRide){
 if(focusInRide!==true||event?.repeat||event?.altKey||event?.ctrlKey||event?.metaKey||event?.shiftKey||
    event?.target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(event?.target?.tagName))return null;
 return Object.hasOwn(commands,event?.code)?commands[event.code]:null
}
