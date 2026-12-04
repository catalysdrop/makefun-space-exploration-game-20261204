// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Planets, the station, the ship and the panels are all drawn
// with canvas shapes and text; nothing is loaded from the network.
import { FIELD, FONT, PALETTE, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_HEIGHT = 46;
const PANEL = { x: 8, y: 54, width: 196, row: 26 };
const LOG = { width: 640, height: 100 };

const KIND_COLOURS = {
  es: '#7dd3fc',
  besi: '#d08a4e',
  gas: '#e8b64c',
  bio: '#7ee787',
  kristal: '#c084fc',
  kuno: '#e5e0c8',
};

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight}|${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function fitLine(value, maxWidth, size) {
    context.font = font(size, '');
    if (context.measureText(value).width <= maxWidth) return value;
    let cut = value;
    while (cut.length > 1 && context.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
  }

  function bar(x, y, width, height, fraction, colour) {
    context.fillStyle = '#1a2438';
    context.fillRect(x, y, width, height);
    context.fillStyle = colour;
    context.fillRect(x, y, Math.max(0, Math.min(width, width * fraction)), height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      gradient.addColorStop(0, nebula.colour);
      gradient.addColorStop(1, 'rgba(10, 14, 30, 0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(nebula.x, nebula.y, nebula.radius, 0, Math.PI * 2);
      context.fill();
    }
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 1.4 + star.phase);
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe8ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(planet) {
    const colour = KIND_COLOURS[planet.kind] ?? '#9fb4d8';
    context.save();
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.clip();
    const gradient = context.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.4, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    gradient.addColorStop(0, colour);
    gradient.addColorStop(1, '#0a0e1e');
    context.fillStyle = gradient;
    context.fillRect(planet.x - planet.radius, planet.y - planet.radius, planet.radius * 2, planet.radius * 2);
    if (planet.kind === 'gas') {
      context.globalAlpha = 0.35;
      context.fillStyle = '#ffffff';
      for (let band = -2; band <= 2; band += 1) {
        context.fillRect(planet.x - planet.radius, planet.y + band * planet.radius * 0.32 - 5, planet.radius * 2, 10);
      }
      context.globalAlpha = 1;
    } else if (planet.kind === 'kristal') {
      context.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let spike = 0; spike < 5; spike += 1) {
        const angle = (spike / 5) * Math.PI * 2 + 0.5;
        const bx = planet.x + Math.cos(angle) * planet.radius * 0.55;
        const by = planet.y + Math.sin(angle) * planet.radius * 0.55;
        const tipX = planet.x + Math.cos(angle) * planet.radius * 1.05;
        const tipY = planet.y + Math.sin(angle) * planet.radius * 1.05;
        context.beginPath();
        context.moveTo(bx - 6, by + 6);
        context.lineTo(tipX, tipY);
        context.lineTo(bx + 6, by - 6);
        context.closePath();
        context.fill();
      }
    } else {
      context.fillStyle = 'rgba(5, 7, 15, 0.4)';
      const spots = [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.16], [0.05, -0.45, 0.12], [-0.1, 0.42, 0.14]];
      for (const [ox, oy, or] of spots) {
        context.beginPath();
        context.arc(planet.x + ox * planet.radius, planet.y + oy * planet.radius, or * planet.radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
    if (planet.kind === 'gas') {
      context.strokeStyle = 'rgba(232, 182, 76, 0.75)';
      context.lineWidth = 4;
      context.beginPath();
      context.ellipse(planet.x, planet.y, planet.radius * 1.45, planet.radius * 0.32, -0.25, 0, Math.PI * 2);
      context.stroke();
      context.lineWidth = 1;
    }
    context.strokeStyle = colour;
    context.globalAlpha = planet.scanned ? 0.9 : 0.45;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius + 1.5, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    // Name tag below, and what is known about the world.
    context.textBaseline = 'alphabetic';
    text(planet.name, planet.x, planet.y + planet.radius + 20, 15, PALETTE.text, 'center', 'bold');
    const status = !planet.scanned
      ? 'belum dipindai'
      : planet.amountLeft > 0
        ? `${planet.resource} ${planet.amountLeft}`
        : `${planet.resource} habis`;
    text(status, planet.x, planet.y + planet.radius + 38, 13, planet.scanned ? colour : PALETTE.muted, 'center');
  }

  function drawStation(state) {
    const blink = Math.sin(state.elapsed * 2.4) > 0;
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#1a2438';
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius - 7, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius - 7, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.gold;
    for (let spoke = 0; spoke < 4; spoke += 1) {
      const angle = (spoke / 4) * Math.PI * 2 + Math.PI / 4;
      context.beginPath();
      context.moveTo(STATION.x + Math.cos(angle) * (STATION.radius - 7), STATION.y + Math.sin(angle) * (STATION.radius - 7));
      context.lineTo(STATION.x + Math.cos(angle) * STATION.radius, STATION.y + Math.sin(angle) * STATION.radius);
      context.stroke();
    }
    context.fillStyle = blink ? '#ffd76a' : PALETTE.gold;
    context.beginPath();
    context.arc(STATION.x, STATION.y, 5, 0, Math.PI * 2);
    context.fill();
    context.textBaseline = 'alphabetic';
    text(STATION.name, STATION.x, STATION.y + STATION.radius + 20, 15, PALETTE.text, 'center', 'bold');
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.rotation);
      context.fillStyle = '#5d6b84';
      context.beginPath();
      for (let corner = 0; corner < rock.corners.length; corner += 1) {
        const angle = (corner / rock.corners.length) * Math.PI * 2;
        const radius = rock.radius * rock.corners[corner];
        if (corner === 0) context.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        else context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      context.closePath();
      context.fill();
      context.strokeStyle = '#3a4763';
      context.stroke();
      context.restore();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      // The flame flickers with the mission clock, so a staged frame is repeatable.
      const flicker = 12 + 6 * Math.sin(state.elapsed * 42) + 3 * Math.sin(state.elapsed * 97);
      context.fillStyle = '#ff9d45';
      context.beginPath();
      context.moveTo(-12, 7);
      context.lineTo(-12 - flicker, 0);
      context.lineTo(-12, -7);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-11, 10);
    context.lineTo(-5, 0);
    context.lineTo(-11, -10);
    context.closePath();
    context.fill();
    context.fillStyle = '#0a0e1e';
    context.beginPath();
    context.arc(2, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Scan ring and mine beam, when the ship is working a planet.
    if (state.scanTarget && state.scanTarget.scanProgress > 0) {
      const planet = state.scanTarget;
      context.strokeStyle = PALETTE.scan;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (planet.scanProgress / 1.6));
      context.stroke();
      context.lineWidth = 1;
      context.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(planet.x, planet.y);
      context.stroke();
      context.textBaseline = 'alphabetic';
      text('MEMINDAI…', planet.x, planet.y - planet.radius - 18, 14, PALETTE.scan, 'center', 'bold');
    }
    if (state.mining && state.mineTarget) {
      const planet = state.mineTarget;
      context.strokeStyle = PALETTE.mine;
      context.setLineDash([7, 6]);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(planet.x, planet.y);
      context.stroke();
      context.setLineDash([]);
      context.lineWidth = 1;
      context.textBaseline = 'alphabetic';
      text('MENAMBANG…', planet.x, planet.y - planet.radius - 18, 14, PALETTE.mine, 'center', 'bold');
    }
  }

  function drawHud(state, world) {
    context.fillStyle = 'rgba(8, 12, 24, 0.82)';
    context.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    context.textBaseline = 'middle';
    const fuel = Math.round(state.ship.fuel);
    const hull = Math.round(state.ship.hull);
    text(`BAHAN BAKAR ${fuel}`, 16, 23, 17, PALETTE.text, 'left', 'bold');
    bar(175, 15, 100, 16, state.ship.fuel / 100, PALETTE.fuel);
    text(`LAMBUNG ${hull}`, 300, 23, 17, PALETTE.text, 'left', 'bold');
    bar(430, 15, 85, 16, state.ship.hull / 100, PALETTE.hull);
    const units = world.cargoUnits();
    text(`MUATAN ${units} unit`, 545, 23, 17, PALETTE.text, 'left', 'bold');
    text(`DATA ${state.data}`, 705, 23, 17, PALETTE.text, 'left', 'bold');
    text(`KREDIT ${state.credits} (+${world.cargoValue()})`, 800, 23, 17, PALETTE.gold, 'left', 'bold');
    text(`SKOR ${world.liveScore()}`, 1060, 23, 17, PALETTE.text, 'left', 'bold');
    context.textBaseline = 'alphabetic';
    if (state.flare.active) {
      const seconds = Math.max(0, Math.ceil(state.flare.remaining));
      context.fillStyle = 'rgba(120, 20, 16, 0.9)';
      const label = `BADAI MATAHARI ${seconds} dtk — thrust 2x bahan bakar`;
      context.font = font(16, 'bold');
      const width = context.measureText(label).width + 28;
      context.fillRect((FIELD.width - width) / 2, HUD_HEIGHT + 6, width, 28);
      text(label, FIELD.width / 2, HUD_HEIGHT + 26, 16, '#ffd9d4', 'center', 'bold');
    }
  }

  function drawPlanetPanel(state, world) {
    const rows = state.planets.length;
    const height = 34 + rows * PANEL.row + 30;
    context.fillStyle = 'rgba(8, 12, 24, 0.82)';
    context.fillRect(PANEL.x, PANEL.y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(PANEL.x + 0.5, PANEL.y + 0.5, PANEL.width - 1, height - 1);
    context.textBaseline = 'alphabetic';
    text('PETA SISTEM LINTANG', PANEL.x + 10, PANEL.y + 22, 14, PALETTE.muted, 'left', 'bold');
    state.planets.forEach((planet, index) => {
      const y = PANEL.y + 34 + index * PANEL.row + 16;
      context.fillStyle = KIND_COLOURS[planet.kind] ?? '#9fb4d8';
      context.beginPath();
      context.arc(PANEL.x + 16, y - 4, 5, 0, Math.PI * 2);
      context.fill();
      text(planet.name, PANEL.x + 28, y, 14, PALETTE.text, 'left');
      const status = !planet.scanned ? '○ ???' : planet.amountLeft > 0 ? '◉ dipindai' : '✓ habis';
      text(status, PANEL.x + PANEL.width - 10, y, 13, planet.scanned ? '#7ee787' : PALETTE.muted, 'right');
    });
    text(`Survei ${world.surveyedCount()}/6 • Tambang ${world.minedCount()}/6`, PANEL.x + 10, PANEL.y + height - 10, 13, PALETTE.muted, 'left');
  }

  function drawLog(state) {
    const x = (FIELD.width - LOG.width) / 2;
    const y = FIELD.height - LOG.height - 8;
    context.fillStyle = 'rgba(8, 12, 24, 0.82)';
    context.fillRect(x, y, LOG.width, LOG.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, LOG.width - 1, LOG.height - 1);
    context.textBaseline = 'alphabetic';
    text('LOG PENEMUAN', x + 12, y + 20, 13, PALETTE.muted, 'left', 'bold');
    const lines = state.log.slice(-4);
    lines.forEach((line, index) => {
      text(fitLine(line, LOG.width - 24, 14), x + 12, y + 42 + index * 18, 14, PALETTE.text, 'left');
    });
  }

  function drawScreenPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 118 + lines.length * 32 + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 12, 24, 0.94)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    context.lineWidth = 1;
    context.textBaseline = 'alphabetic';
    // Long titles (a loss reason) shrink until they fit inside the panel.
    let titleSize = 48;
    context.font = font(titleSize, 'bold');
    while (titleSize > 22 && context.measureText(title).width > width - 40) {
      titleSize -= 2;
      context.font = font(titleSize, 'bold');
    }
    text(title, FIELD.width / 2, y + 66, titleSize, accent, 'center', 'bold');
    lines.forEach((line, index) => {
      text(line.text, FIELD.width / 2, y + 118 + index * 32, line.size, line.colour ?? PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 28, 20, PALETTE.gold, 'center', 'bold');
  }

  function drawTitle(best) {
    const lines = [
      { text: 'Survei 6 planet, tambang muatan, kembali ke Stasiun Lintang.', size: 19, colour: PALETTE.text },
      { text: 'WASD / panah: thrust · Klik: autopilot · Spasi (tahan): pindai', size: 17 },
      { text: 'E (tahan): tambang · F: docking · P: jeda · M: suara', size: 17 },
    ];
    if (best > 0) lines.push({ text: `Terbaik: ${best}`, size: 17, colour: PALETTE.gold });
    drawScreenPanel('LINTANG', lines, 'Tekan Spasi atau klik untuk berangkat', PALETTE.gold);
  }

  function drawOver(state, best) {
    const won = state.over === 'win';
    const stats = `Kredit ${state.credits} • Data ${state.data} • Lambung ${Math.round(state.ship.hull)}`;
    const timing = `Waktu ${formatTime(state.finalTime)} • Skor ${state.score} • Terbaik ${Math.max(best, state.score)}`;
    if (won) {
      const stars = '★'.repeat(state.starCount) + '☆'.repeat(5 - state.starCount);
      drawScreenPanel('MISI SELESAI', [
        { text: stars, size: 34, colour: PALETTE.gold },
        { text: stats, size: 19, colour: PALETTE.text },
        { text: timing, size: 17 },
      ], 'Tekan Spasi untuk bermain lagi', PALETTE.gold);
    } else {
      drawScreenPanel(state.reason, [
        { text: stats, size: 19, colour: PALETTE.text },
        { text: timing, size: 17 },
      ], 'Tekan Spasi untuk mencoba lagi', PALETTE.danger);
    }
  }

  /** Paint one frame: the field, the HUD and panels, then the screen's own panel. */
  function draw(state, world, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(state);
    for (const planet of state.planets) drawPlanet(planet);
    drawStation(state);
    drawAsteroids(state);
    drawShip(state);
    drawHud(state, world);
    drawPlanetPanel(state, world);
    drawLog(state);
    if (screen === SCREEN_TITLE) drawTitle(best);
    else if (screen === SCREEN_PAUSED) {
      drawScreenPanel('Jeda', [{ text: 'Kapal menunggu di tempat.', size: 19, colour: PALETTE.text }], 'Tekan P untuk lanjut', PALETTE.text);
    } else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a client point to field coordinates (for click-to-fly). */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width / view.scale - view.x / view.scale,
        y: ((clientY - rect.top) / rect.height) * canvas.height / view.scale - view.y / view.scale,
      };
    },
  };
}
