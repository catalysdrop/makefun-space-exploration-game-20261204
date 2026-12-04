// The game's rules and state, with no drawing and no browser in it: the ship, the six
// planets, the station, the asteroids, scanning, mining, docking, solar flares and
// the mission. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react (sounds, announcements) without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { ASTEROIDS, FIELD, FLARE, MINE, PLANETS, SCAN, SHIP, STATION, STARS } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SCAN = 2;
export const EVENT_MINE = 4;
export const EVENT_DEPLETED = 8;
export const EVENT_DOCK = 16;
export const EVENT_FLARE = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;

const MISSION_LINE = 'Misi: survei 6 planet, tambang, kembali ke Stasiun Lintang.';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Thrust that flies the ship toward (tx, ty) and arrives gently: desired speed grows with distance. */
export function steerTo(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) return brake(ship);
  const want = Math.min(SHIP.maxSpeed, d * 1.2);
  const wvx = (dx / d) * want;
  const wvy = (dy / d) * want;
  let ax = wvx - ship.vx;
  let ay = wvy - ship.vy;
  const m = Math.hypot(ax, ay);
  if (m < 1) return { ax: 0, ay: 0 };
  return { ax: ax / m, ay: ay / m };
}

/** Thrust that kills the ship's velocity, or nothing once it is nearly still. */
export function brake(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5) return { ax: 0, ay: 0 };
  return { ax: -ship.vx / speed, ay: -ship.vy / speed };
}

export function createWorld(random) {
  // The fixed backdrop: three soft nebula blobs and about 220 stars, all seeded.
  const nebulae = [];
  const nebulaColours = ['#1c2b52', '#3a1f4d', '#123a2e'];
  for (let index = 0; index < 3; index += 1) {
    nebulae.push({
      x: 200 + random() * (FIELD.width - 400),
      y: 120 + random() * (FIELD.height - 240),
      radius: 190 + random() * 130,
      colour: nebulaColours[index],
    });
  }
  const stars = [];
  for (let index = 0; index < 220; index += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, size: 0.5 + random() * 1.4, phase: random() * Math.PI * 2 });
  }

  const ship = { x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: 0, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false };
  const planets = PLANETS.map((planet) => ({
    ...planet,
    amountLeft: planet.amount,
    mined: 0,
    scanned: false,
    scanProgress: 0,
  }));
  const asteroids = [];
  for (let index = 0; index < ASTEROIDS.count; index += 1) {
    let x = 0;
    let y = 0;
    let clear = false;
    while (!clear) {
      x = 40 + random() * (FIELD.width - 80);
      y = 40 + random() * (FIELD.height - 80);
      clear = distance(x, y, STATION.x, STATION.y) >= ASTEROIDS.clearOfStation
        && distance(x, y, SHIP.startX, SHIP.startY) >= ASTEROIDS.clearOfStart;
    }
    const angle = random() * Math.PI * 2;
    const speed = ASTEROIDS.minSpeed + random() * (ASTEROIDS.maxSpeed - ASTEROIDS.minSpeed);
    const corners = [];
    for (let corner = 0; corner < 8; corner += 1) corners.push(0.72 + random() * 0.42);
    asteroids.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      rotation: random() * Math.PI * 2,
      spin: (random() - 0.5) * 1.1,
      harmlessUntil: 0,
      corners,
    });
  }

  const state = {
    ship,
    planets,
    asteroids,
    nebulae,
    stars,
    cargo: {},
    credits: 0,
    data: 0,
    elapsed: 0,
    docked: false,
    over: null,
    reason: '',
    starCount: 0,
    score: 0,
    finalTime: 0,
    flare: { active: false, remaining: 0, nextAt: FLARE.firstAt },
    scanTarget: null,
    mineTarget: null,
    /** True while the ship is actually mining this step (key held, target in range). */
    mining: false,
    mineTimer: 0,
    log: [MISSION_LINE],
  };

  function logLine(line) {
    state.log.push(line);
  }

  function cargoUnits() {
    let total = 0;
    for (const resource of Object.keys(state.cargo)) total += state.cargo[resource];
    return total;
  }

  function cargoValue() {
    let total = 0;
    for (const planet of planets) total += (state.cargo[planet.resource] ?? 0) * planet.value;
    return total;
  }

  function surveyedCount() {
    let count = 0;
    for (const planet of planets) if (planet.scanned) count += 1;
    return count;
  }

  function minedCount() {
    let count = 0;
    for (const planet of planets) if (planet.mined >= 1) count += 1;
    return count;
  }

  /** Live score during play: credits + data x2 + hull. */
  function liveScore() {
    return state.credits + state.data * 2 + Math.round(state.ship.hull);
  }

  function nearestPlanet(predicate, range) {
    let best = null;
    let bestGap = Infinity;
    for (const planet of planets) {
      if (!predicate(planet)) continue;
      const gap = distance(state.ship.x, state.ship.y, planet.x, planet.y) - planet.radius;
      if (gap <= range && gap < bestGap) {
        best = planet;
        bestGap = gap;
      }
    }
    return best;
  }

  function finish(win, reason) {
    state.over = win ? 'win' : 'lose';
    state.reason = reason;
    state.finalTime = state.elapsed;
    state.score = win ? liveScore() : state.credits + state.data * 2;
    if (win) {
      state.starCount = 1;
      for (const band of STARS) {
        if (state.score >= band.at) {
          state.starCount = band.stars;
          break;
        }
      }
    }
  }

  function dock() {
    const units = cargoUnits();
    const sale = cargoValue();
    const fuelNeed = Math.floor(SHIP.fuelMax - state.ship.fuel);
    const repairNeed = Math.floor(SHIP.hullMax - state.ship.hull);
    let left = sale;
    const fuelBought = Math.min(fuelNeed, left);
    left -= fuelBought;
    const repaired = Math.min(repairNeed, Math.floor(left / STATION.repairPrice));
    left -= repaired * STATION.repairPrice;
    state.ship.fuel += fuelBought;
    state.ship.hull += repaired;
    state.credits += left;
    state.cargo = {};
    state.docked = true;
    logLine(`Berdocking di Stasiun Lintang: jual ${units} unit = ${sale} kredit, isi ${fuelBought} bahan bakar, perbaiki ${repaired} lambung, untung ${left} kredit.`);
    if (surveyedCount() === planets.length && minedCount() === planets.length) {
      finish(true, 'MISI SELESAI');
      return EVENT_DOCK | EVENT_WIN | EVENT_OVER;
    }
    return EVENT_DOCK;
  }

  function reset() {
    ship.x = SHIP.startX;
    ship.y = SHIP.startY;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.thrusting = false;
    for (const planet of planets) {
      planet.amountLeft = planet.amount;
      planet.mined = 0;
      planet.scanned = false;
      planet.scanProgress = 0;
    }
    state.cargo = {};
    state.credits = 0;
    state.data = 0;
    state.elapsed = 0;
    state.docked = false;
    state.over = null;
    state.reason = '';
    state.starCount = 0;
    state.score = 0;
    state.finalTime = 0;
    state.flare.active = false;
    state.flare.remaining = 0;
    state.flare.nextAt = FLARE.firstAt;
    state.scanTarget = null;
    state.mineTarget = null;
    state.mining = false;
    state.mineTimer = 0;
    state.log = [MISSION_LINE];
  }

  /**
   * One fixed step. `ctl` holds the thrust axes (-1..1), the held scan/mine keys,
   * and a one-shot dock request. Returns EVENT_* flags for what happened.
   */
  function step(dt, ctl) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;

    // Solar flares: the first at 55 s, then every 70 s, blowing for 12 s.
    if (!state.flare.active && state.elapsed >= state.flare.nextAt) {
      state.flare.active = true;
      state.flare.remaining = FLARE.lasts;
      state.flare.nextAt += FLARE.every;
      logLine('PERINGATAN: badai matahari! Thrust menghabiskan bahan bakar 2x.');
      events |= EVENT_FLARE;
    }
    if (state.flare.active) {
      state.flare.remaining -= dt;
      if (state.flare.remaining <= 0) state.flare.active = false;
    }

    const thrusting = (ctl.ax !== 0 || ctl.ay !== 0) && state.ship.fuel > 0;
    if (state.docked) {
      // Thrusting away undocks the ship; otherwise it stays parked at the hub.
      if (ctl.ax !== 0 || ctl.ay !== 0) state.docked = false;
      else {
        state.ship.vx = 0;
        state.ship.vy = 0;
        state.ship.thrusting = false;
      }
    }
    if (!state.docked) {
      if (thrusting) {
        const magnitude = Math.hypot(ctl.ax, ctl.ay) || 1;
        const nx = ctl.ax / magnitude;
        const ny = ctl.ay / magnitude;
        state.ship.vx += nx * SHIP.thrust * dt;
        state.ship.vy += ny * SHIP.thrust * dt;
        state.ship.angle = Math.atan2(ny, nx);
        state.ship.fuel = Math.max(0, state.ship.fuel - SHIP.burnPerSecond * (state.flare.active ? FLARE.fuelTimes : 1) * dt);
      }
      state.ship.thrusting = thrusting;
      const drag = Math.exp(-SHIP.drag * dt);
      state.ship.vx *= drag;
      state.ship.vy *= drag;
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (speed > SHIP.maxSpeed) {
        state.ship.vx = (state.ship.vx / speed) * SHIP.maxSpeed;
        state.ship.vy = (state.ship.vy / speed) * SHIP.maxSpeed;
      }
      state.ship.x += state.ship.vx * dt;
      state.ship.y += state.ship.vy * dt;
      if (state.ship.x < SHIP.radius) { state.ship.x = SHIP.radius; state.ship.vx = Math.max(0, state.ship.vx); }
      if (state.ship.x > FIELD.width - SHIP.radius) { state.ship.x = FIELD.width - SHIP.radius; state.ship.vx = Math.min(0, state.ship.vx); }
      if (state.ship.y < SHIP.radius) { state.ship.y = SHIP.radius; state.ship.vy = Math.max(0, state.ship.vy); }
      if (state.ship.y > FIELD.height - SHIP.radius) { state.ship.y = FIELD.height - SHIP.radius; state.ship.vy = Math.min(0, state.ship.vy); }
    }

    // Fuel out, far from home: the run ends here.
    if (state.ship.fuel <= 0 && !state.docked) {
      const gap = distance(state.ship.x, state.ship.y, STATION.x, STATION.y) - STATION.radius;
      if (gap > STATION.dockRange) {
        finish(false, 'Bahan bakar habis di antariksa.');
        return events | EVENT_OVER;
      }
    }

    // Asteroids drift, spin, bounce off the field edges, and hurt on contact.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      if (rock.x < rock.radius) { rock.x = rock.radius; rock.vx = Math.abs(rock.vx); }
      if (rock.x > FIELD.width - rock.radius) { rock.x = FIELD.width - rock.radius; rock.vx = -Math.abs(rock.vx); }
      if (rock.y < rock.radius) { rock.y = rock.radius; rock.vy = Math.abs(rock.vy); }
      if (rock.y > FIELD.height - rock.radius) { rock.y = FIELD.height - rock.radius; rock.vy = -Math.abs(rock.vy); }
      if (state.docked || state.over) continue;
      if (state.elapsed < rock.harmlessUntil) continue;
      if (distance(rock.x, rock.y, state.ship.x, state.ship.y) < rock.radius + SHIP.radius) {
        const dx = state.ship.x - rock.x;
        const dy = state.ship.y - rock.y;
        const d = Math.hypot(dx, dy) || 1;
        state.ship.vx += (dx / d) * 170;
        state.ship.vy += (dy / d) * 170;
        state.ship.hull = Math.max(0, state.ship.hull - ASTEROIDS.damage);
        rock.harmlessUntil = state.elapsed + ASTEROIDS.grace;
        logLine('Tabrakan asteroid! Lambung -14.');
        events |= EVENT_HIT;
        if (state.ship.hull <= 0) {
          finish(false, 'Kapal hancur oleh asteroid.');
          return events | EVENT_OVER;
        }
      }
    }

    // Scanning: hold the key near an unscanned planet for a steady 1.6 s.
    // Letting go of the key resets the beam on every planet.
    const scanTarget = nearestPlanet((planet) => !planet.scanned, SCAN.range);
    state.scanTarget = scanTarget;
    if (ctl.scan && scanTarget && !state.docked) {
      scanTarget.scanProgress += dt;
      if (scanTarget.scanProgress >= SCAN.seconds) {
        scanTarget.scanned = true;
        scanTarget.scanProgress = 0;
        state.data += scanTarget.data;
        logLine(`Dipindai: ${scanTarget.name} — ${scanTarget.note}. +${scanTarget.data} data, ${scanTarget.resource} tersedia.`);
        events |= EVENT_SCAN;
      }
    } else {
      for (const planet of planets) planet.scanProgress = 0;
    }

    // Mining: hold the key near a scanned planet with ore left, one unit a second.
    const mineTarget = nearestPlanet((planet) => planet.scanned && planet.amountLeft > 0, MINE.range);
    state.mineTarget = mineTarget;
    state.mining = Boolean(ctl.mine && mineTarget && !state.docked);
    if (state.mining) {
      state.mineTimer += dt;
      while (state.mineTimer >= MINE.secondsPerUnit && mineTarget.amountLeft > 0) {
        state.mineTimer -= MINE.secondsPerUnit;
        mineTarget.amountLeft -= 1;
        mineTarget.mined += 1;
        state.cargo[mineTarget.resource] = (state.cargo[mineTarget.resource] ?? 0) + 1;
        events |= EVENT_MINE;
        if (mineTarget.amountLeft === 0) {
          logLine(`${mineTarget.name} habis ditambang (${mineTarget.mined} unit ${mineTarget.resource}).`);
          events |= EVENT_DEPLETED;
        }
      }
    } else {
      state.mineTimer = 0;
    }

    // Docking: slow, close to the station, on the F press.
    if (ctl.dock && !state.docked && !state.over) {
      const gap = distance(state.ship.x, state.ship.y, STATION.x, STATION.y) - STATION.radius;
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (gap <= STATION.dockRange && speed < STATION.dockMaxSpeed) {
        events |= dock();
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, cargoUnits, cargoValue, surveyedCount, minedCount, liveScore };
}
