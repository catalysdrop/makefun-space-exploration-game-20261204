// The autopilot that flies the staged screenshot scenes: it drives the ship through
// the whole mission — one visit per planet, scan it, then mine 25 units — and is
// also the play scene's proof that the game can be completed. Every target is a
// standoff point just outside a planet's edge, approached along the line from the
// planet's centre — the ship must hold still in scan/mine range, so the pilot
// brakes to a stop and stays put while a beam is held. The standoff sits far
// enough inside the beam's range that the ship's stopping wobble never parks it
// just outside the range.
import { MINE, SCAN, SHIP, STATION } from './config.js';
import { brake, steerTo } from './world.js';

const HOME_FUEL = 40;
const STATION_ARRIVE = 60;
/** Units mined from each planet before moving on: enough for a five-star score. */
const MINE_QUOTA = 25;
/** Standoff margin inside the beam range, so arrival wobble stays in range. */
const SCAN_SPOT = SCAN.range - 45;
const MINE_SPOT = MINE.range - 45;
/** How close to the spot, and how slow, the ship must be before a beam is held. */
const SPOT_CLOSE = 30;
const STILL = 25;

/** A point off the planet's edge on the side the ship is approaching from. */
function standoff(planet, ship, extra) {
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  const d = Math.hypot(dx, dy) || 1;
  const reach = planet.radius + extra;
  return { x: planet.x + (dx / d) * reach, y: planet.y + (dy / d) * reach };
}

/** The nearest planet passing a test, by distance from the ship. */
function nearest(planets, ship, test) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of planets) {
    if (!test(planet)) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (d < bestDistance) {
      best = planet;
      bestDistance = d;
    }
  }
  return best;
}

function gapTo(ship, body, radius) {
  return Math.hypot(ship.x - body.x, ship.y - body.y) - radius;
}

/** Fly to the station and dock on arrival, or null when already docking. */
function goHome(ship, speed) {
  const gap = gapTo(ship, STATION, STATION.radius);
  if (gap <= STATION.dockRange && speed < STATION.dockMaxSpeed) return { ax: 0, ay: 0, scan: false, mine: false, dock: true };
  if (gap < STATION_ARRIVE) return { ...brake(ship), scan: false, mine: false, dock: false };
  const leg = steerTo(ship, STATION.x, STATION.y);
  return { ...leg, scan: false, mine: false, dock: false };
}

/**
 * Work one planet: steer to its standoff point, stop there, then hold the beam.
 * `beam` is 'scan' or 'mine'. The beam is only held when this planet is the
 * nearest one to the ship: the world always works the nearest planet in range,
 * so holding a beam mid-transit between two close planets would work the wrong
 * one. When a rival planet is nearer, the ship stands on the far side of this
 * planet from the rival, where this planet is unambiguously the nearest.
 * Returns the step's control, or null when the leg is done.
 */
function workPlanet(ship, planet, planets, extra, range, beam) {
  const speed = Math.hypot(ship.vx, ship.vy);
  const gap = gapTo(ship, planet, planet.radius);
  let rival = null;
  let rivalGap = Infinity;
  for (const other of planets) {
    if (other === planet) continue;
    const otherGap = gapTo(ship, other, other.radius);
    if (otherGap < rivalGap) {
      rival = other;
      rivalGap = otherGap;
    }
  }
  const nearest = rivalGap >= gap;
  let spot;
  if (!nearest && rival) {
    // Stand on the far side of this planet from the rival planet.
    const dx = planet.x - rival.x;
    const dy = planet.y - rival.y;
    const d = Math.hypot(dx, dy) || 1;
    spot = { x: planet.x + (dx / d) * (planet.radius + extra), y: planet.y + (dy / d) * (planet.radius + extra) };
  } else {
    spot = standoff(planet, ship, extra);
  }
  const atSpot = Math.hypot(ship.x - spot.x, ship.y - spot.y);
  if (gap <= range && atSpot < SPOT_CLOSE && speed < STILL && nearest) {
    return { ax: 0, ay: 0, scan: beam === 'scan', mine: beam === 'mine', dock: false };
  }
  if (atSpot < SPOT_CLOSE) return { ...brake(ship), scan: false, mine: false, dock: false };
  const leg = steerTo(ship, spot.x, spot.y);
  return { ...leg, scan: false, mine: false, dock: false };
}

/** Build one step's control from the world state, or null once the mission is over. */
export function autopilot(world) {
  const state = world.state;
  if (state.over) return null;
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);

  const pending = nearest(state.planets, ship, (planet) => !planet.scanned);
  // Finish mining the planet at hand before surveying the next one: the ship is
  // already parked there, so one visit per planet covers both jobs.
  const toMine = nearest(state.planets, ship, (planet) => planet.scanned && planet.amountLeft > 0 && planet.mined < MINE_QUOTA);
  const cargoUnits = Object.values(state.cargo).reduce((total, units) => total + units, 0);

  // Low on fuel, or battered with cargo to sell: come home first.
  if ((!state.docked && state.ship.fuel < HOME_FUEL) || (state.ship.hull <= 40 && cargoUnits > 0 && !state.docked)) {
    return goHome(ship, speed);
  }

  // Mine the nearest planet that still owes units, then survey the next one.
  if (toMine) return workPlanet(ship, toMine, state.planets, MINE_SPOT, MINE.range, 'mine');

  // Survey the nearest unscanned planet: stop in range, hold the scan.
  if (pending) return workPlanet(ship, pending, state.planets, SCAN_SPOT, SCAN.range, 'scan');

  // Everything surveyed and mined: come home and dock to finish.
  return goHome(ship, speed);
}
