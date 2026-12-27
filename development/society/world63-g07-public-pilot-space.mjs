import {expand} from '../../site/city2d-roam.js';
import {region, simulate} from '../../site/city2d-region.js';
import {localDay} from '../../site/city2d-leisure.js';
import {workplaceRoute, workplaceSpace} from './world63-workplace-space.mjs';

export const minute = 60_000;
export const dayMinutes = 24 * 60;

export function isOpen(now, hours) {
  const day = localDay(now);
  const minuteOfDay = Math.floor((now + 8 * 60 * minute) / minute) - day * dayMinutes;
  // Epoch day zero in the world calendar is Thursday.
  return hours.days.includes((day + 4) % 7) &&
    minuteOfDay >= hours.startMinute && minuteOfDay < hours.endMinute;
}

export function pilotWorkplace(plotId, floor = 1) {
  const map = expand(region(simulate(0)), 0, () => {});
  const space = workplaceSpace(map, plotId, floor);
  if (!space) throw new Error('公共服务试点的地图入口无法核验');
  const from = {room: space.room, position: space.landing};
  const reachable = space.stations.filter(station =>
    workplaceRoute(map, {plotId, floor, from, target: station.id, others: []}));
  return {space, reachable};
}

export function nearStation(spot, station, radius = 24) {
  return spot?.room === station.room && Number.isSafeInteger(spot.x) && Number.isSafeInteger(spot.y) &&
    Math.hypot(spot.x - station.position[0], spot.y - station.position[1]) <= radius;
}

export function publicAddress(space) {
  return {
    plotId: space.plotId, name: space.name, city: space.city, floor: space.floor,
    room: space.room, streetPosition: [...space.entrance.position],
    approach: [...space.entrance.approach], facing: space.entrance.facing
  };
}
