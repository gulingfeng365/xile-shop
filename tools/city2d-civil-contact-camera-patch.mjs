// #29 civil driving contact framing patch: exact shared city2d anchors.
// Apply ONLY against the currently reviewed integrated city2d.js. No
// wholesale stale-source replacement; a changed signature fails closed.
const one=(s,anchor,replacement)=>{
 if(s.split(anchor).length!==2)throw Error('civil contact camera anchor missing or duplicated');
 return s.replace(anchor,replacement);
};
export function patchCivilContactCamera(s){
 s=one(s,"createDrivingLook} from './city2d-projection.js?v=w63owner2-r149-pr71'","createDrivingLook} from './city2d-projection.js?v=w63owner2-r149-pr71-civil-contact-camera-v1'");
 s=one(s,'contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0;',
  'contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0,driveCameraContactUntil=0;');
 s=one(s,'const speed=throttle;\n throttle=0;yawRate=0;',
  'const speed=throttle;\n driveCameraContactUntil=now+550;\n throttle=0;yawRate=0;');
 s=one(s,'if(movingContact)stopOnVehicleContact(movingContact);\n        else{\n         const now=performance.now();',
  'if(movingContact)stopOnVehicleContact(movingContact);\n        else{\n         const now=performance.now();driveCameraContactUntil=now+550;');
 s=one(s,'active:car&&!indoor()&&!roadTrip&&!scene&&!drawingLandscape&&!yaw&&!perspective,heading,speed:throttle,scale\n',
  'active:car&&!indoor()&&!roadTrip&&!scene&&!drawingLandscape&&!yaw&&!perspective,heading,speed:throttle,scale,contact:t<driveCameraContactUntil\n');
 s=one(s,'drivingLook.reset();if(car!==on)roadContactEpisodes.reset();car=on;',
  'drivingLook.reset();driveCameraContactUntil=0;if(car!==on)roadContactEpisodes.reset();car=on;');
 return s;
}
