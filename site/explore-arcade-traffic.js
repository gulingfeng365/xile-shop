(() => {
  'use strict';

  const FULL=3, REARM=1.05, REFILL=2.80, CAR_RELEASE=2.12;
  const NEIGHBOR_RADIUS=2.5, NEIGHBOR_COOLDOWN=3.7;

  function create({world, walkable}) {
    const {left, right, arenaEdge, north} = world;
    let active = false, elapsed = 0, nearby=null, ready=0, cooldown=0;
    const states = new Map();

    function inside(pt) {
      return !!pt && Number.isFinite(pt.x) && Number.isFinite(pt.z) &&
        pt.x > left && pt.x < right && pt.z >= arenaEdge && pt.z < north &&
        walkable(pt.x, pt.z);
    }

    function eligible(actor) {
      return actor?.sprite === 'resident' && /^NPC-\d{3}$/.test(actor.uid) &&
        actor.detail?.voluntary === true && inside(actor);
    }

    function reset() {
      active = false;
      elapsed = 0;
      nearby=null;ready=0;cooldown=0;
      states.clear();
    }

    function shield(pt, id, vehicle, attempt, neighborTag=false) {
      let s = states.get(id);
      const carDistance = vehicle ? Math.hypot(pt.x - vehicle.x, pt.z - vehicle.z) : Infinity;
      const blink = attempt?.uid === id && id !== 'local' && carDistance <= CAR_RELEASE;
      const freshCar = blink && !s?.carTouch;
      const carTouch = blink || !!s?.carTouch && carDistance <= CAR_RELEASE;
      if (!s && !carTouch && !neighborTag) return {changed:false, hit:false, carHit:false};
      if (!s) {
        s = {value:FULL, carTouch:false, rearm:0, refill:Infinity, seen:elapsed};
        states.set(id, s);
      }
      let changed = false;
      if (elapsed >= s.refill) {
        s.value = FULL;
        s.refill = Infinity;
        changed = true;
      }
      const hit = (freshCar || neighborTag) && s.value > 0 && elapsed >= s.rearm;
      if (hit) {
        s.value -= 1;
        s.rearm = elapsed + REARM;
        s.refill = elapsed + REFILL;
        changed = true;
      }
      s.carTouch = carTouch;
      s.seen = elapsed;
      return {changed, hit, carHit:hit && freshCar, neighborHit:hit && neighborTag};
    }

    // Purely local game score: no inventory, no real damage and no outside-zone effect.
    function localRound(player,actors){
      let who=null,best=Infinity;
      for(const a of actors){
        if(!eligible(a))continue;
        const resident=a.detail.homeDistrict==='arena';
        if(!resident&&!(a.detail.homeDistrict==='residential'&&a.detail.canPractice))continue;
        const d=Math.hypot(player.x-a.x,player.z-a.z);
        if(d>NEIGHBOR_RADIUS)continue;
        const rank=d+(resident?0:NEIGHBOR_RADIUS+1);
        if(rank<best){best=rank;who=a;}
      }
      if(!who){nearby=null;ready=0;return null;}
      if(nearby!==who.uid){nearby=who.uid;ready=elapsed+(who.detail.homeDistrict==='arena'?1.25:2.65);return null;}
      if(elapsed<ready||elapsed<cooldown)return null;
      cooldown=elapsed+NEIGHBOR_COOLDOWN;
      return who.detail.name||'街坊';
    }

    function update({dt, player, actors = [], enabled = true, vehicle = null, stoppedAt = null}) {
      // North membership is read from the real camera, never inferred from a car or NPC.
      if (!inside(player)) {
        const changed = active;
        reset();
        return {changed, playerHit:false, carHit:null};
      }
      const wasActive = active;
      active = true;
      if (!enabled || !Number.isFinite(dt) || dt <= 0) {
        return {changed:!wasActive, playerHit:false, carHit:null};
      }
      elapsed += Math.min(.045, dt);
      const neighbor=localRound(player,actors);
      const local=shield(player,'local',null,null,!!neighbor);
      let changed = local.changed || !wasActive;
      // The green car never passes the obstacle. Only the actual blocked attempt
      // supplied by the street controller can emit a game shield tag.
      const car = vehicle?.driving === true && inside(vehicle) ? vehicle : null;
      const attempt = car && inside(stoppedAt) ? stoppedAt : null;
      let carHit = null;
      for (const actor of actors) {
        if (eligible(actor)) {
          const result = shield(actor, actor.uid, car, attempt);
          if (result.changed) changed = true;
          if (result.carHit) carHit = actor.uid;
        } else if (typeof actor?.uid === 'string' && actor.uid !== 'local') {
          states.delete(actor.uid);
        }
      }
      for (const [id, s] of states) {
        if (id !== 'local' && elapsed - s.seen > 4) states.delete(id);
      }
      return {changed, playerHit:local.hit, neighborHit:local.neighborHit?neighbor:null, carHit};
    }

    function playerShield() {
      return states.get('local')?.value ?? FULL;
    }

    function actorShield(actor) {
      return active && eligible(actor) ? (states.get(actor.uid)?.value ?? FULL) : FULL;
    }

    function actorTilt(actor) {
      if(!active||!eligible(actor))return 0;
      const s=states.get(actor.uid);
      if(!s||s.value===FULL)return 0;
      const frame=(s.rearm-elapsed)/REARM;
      if(frame<=.19)return 0;
      return Math.sin(Math.PI*Math.max(0,Math.min(1,frame))) * (parseInt(actor.uid.slice(-1),10)%2 ? 1.18 : -1.18);
    }

    return Object.freeze({update, reset, playerShield, actorShield, actorTilt, active:() => active});
  }

  window.XileArcadeTraffic = Object.freeze({create});
})();
