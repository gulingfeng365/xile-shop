import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity } from './engine.mjs';
import { boardHighSpeedTrain, createTransportNetwork, getTrainDepartures, validateTransportNetwork } from './transport.mjs';
import { validateCityQuality } from './validator.mjs';

test('transport network creates deterministic high-speed stations and tracks', () => {
  const city = generateCity({ scope: 'region', seed: 'rail-network' });
  const first = createTransportNetwork(city);
  const second = createTransportNetwork(city);
  assert.deepEqual(first, second);
  assert.equal(validateTransportNetwork(first).ok, true);
  assert.equal(first.stations.filter(station => station.kind === 'high-speed').length >= 3, true);
  assert.equal(first.tracks.some(track => track.kind === 'high-speed' && track.points.length >= 2), true);
  assert.equal(validateCityQuality({ ...city, transit: first }).ok, true);
});

test('high-speed departures and boarding are idempotent and hand fare to the formal ledger', () => {
  const city = generateCity({ scope: 'region', seed: 'rail-board' });
  const network = createTransportNetwork(city, { worldMs: 10 });
  const stations = network.stations.filter(station => station.kind === 'high-speed');
  const departures = getTrainDepartures(network, stations[0].stationId, 10);
  assert.equal(departures.length, 6);
  const input = { requestId: 'ride-1', passengerId: 'player-1', originStationId: stations[0].stationId, destinationStationId: departures[0].destinationStationId, worldMs: 10, class: 'first-class' };
  const booked = boardHighSpeedTrain(network, input);
  assert.equal(booked.trip.status, 'booked');
  assert.equal(booked.trip.paymentHandoff, 'formal-money-ledger');
  const replay = boardHighSpeedTrain(booked.network, { ...input, destinationStationId: stations[1].stationId });
  assert.equal(replay.replayed, true);
  assert.equal(replay.trip.tripId, booked.trip.tripId);
  const rejected = boardHighSpeedTrain(network, { ...input, requestId: 'ride-bad', destinationStationId: 'station-missing' });
  assert.equal(rejected.trip, null);
  assert.equal(rejected.network.requests['ride-bad'].reason, 'route-unavailable');
});
