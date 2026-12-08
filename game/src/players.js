// The ten footballers: one class, and the brain every non-human one shares. The brain is
// deliberately legible — keep your shape, press the carrier, pass before you are pressed,
// shoot when the goal is close — so a move looks shaped rather than chased.

import { BALL, PITCH, PLAYER } from './config.js';
import { formationSpot, ownGoal, targetGoal } from './teams.js';

let nextPlayerId = 1;

export class Player {
  constructor(team, index, role) {
    this.id = nextPlayerId++;
    this.team = team;
    this.index = index;
    this.role = role;
    this.x = 0;
    this.y = 0;
    this.faceX = team.attackDir;
    this.faceY = 0;
    this.stamina = PLAYER.staminaMax;
    this.tackleCooldown = 0;
    this.decisionTimer = Math.random() * 0.2;
    this.plan = { kind: 'hold' };
    this.controlled = false; // the human's current player (home team only)
  }

  get isKeeper() {
    return this.role === 'keeper';
  }

  /** Reset to the formation spot for a kickoff, facing the way the team attacks. */
  resetToFormation(pitch = PITCH) {
    const spot = formationSpot(this.team, this.index, pitch);
    this.x = spot.x;
    this.y = spot.y;
    this.faceX = this.team.attackDir;
    this.faceY = 0;
    this.tackleCooldown = 0;
    this.plan = { kind: 'hold' };
  }

  speedNow(sprinting) {
    const tired = PLAYER.tiredFloor + (1 - PLAYER.tiredFloor) * (this.stamina / PLAYER.staminaMax);
    const base = this.isKeeper ? PLAYER.keeperSpeed : sprinting ? PLAYER.sprintSpeed : PLAYER.aiSpeed;
    return base * tired;
  }

  /** Move toward a point for one step, facing the way we travel. Returns distance left. */
  moveToward(tx, ty, dt, sprinting = false) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return dist;
    const step = Math.min(dist, this.speedNow(sprinting) * dt);
    const ux = dx / dist;
    const uy = dy / dist;
    this.x += ux * step;
    this.y += uy * step;
    this.faceX = ux;
    this.faceY = uy;
    if (sprinting && !this.isKeeper) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrain * dt);
    } else {
      this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaRegen * dt);
    }
    this.x = Math.min(Math.max(this.x, PLAYER.radius), PITCH.w - PLAYER.radius);
    this.y = Math.min(Math.max(this.y, PLAYER.radius), PITCH.h - PLAYER.radius);
    return dist - step;
  }

  faceToward(tx, ty) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    this.faceX = dx / dist;
    this.faceY = dy / dist;
  }
}

function distanceTo(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The teammate a pass should go to: open, and preferably ahead of the ball. */
export function bestPassTarget(player, world) {
  const goal = targetGoal(player.team, PITCH);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== player.team || mate === player || mate.isKeeper) continue;
    let nearestFoe = Infinity;
    for (const foe of world.players) {
      if (foe.team === player.team) continue;
      nearestFoe = Math.min(nearestFoe, distanceTo(mate, foe));
    }
    const progress = 1 - Math.abs(goal.x - mate.x) / PITCH.w;
    const score = nearestFoe * 0.7 + progress * 130 - distanceTo(player, mate) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * One step of the shared brain. world is the match: { ball, players, rand, onKick }.
 * Kicks are reported through world.onKick(kind, player) so the match can play sounds.
 */
export function decidePlayer(player, world, dt) {
  const { ball } = world;
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  player.decisionTimer -= dt;

  const myBall = ball.owner === player;
  const teamBall = ball.owner !== null && ball.owner.team === player.team;
  const loose = ball.owner === null;

  if (player.isKeeper) return decideKeeper(player, world, dt);

  if (myBall) return decideCarrier(player, world, dt);

  // Chase a loose ball only if I am one of my team's two nearest to it; everyone else
  // holds a shape shifted toward the ball while it is nobody's.
  if (loose) {
    const mates = world.players
      .filter((p) => p.team === player.team && !p.isKeeper)
      .sort((a, b) => distanceTo(a, ball) - distanceTo(b, ball));
    if (mates.indexOf(player) <= 1 && ball.looseTimer <= 0) {
      player.moveToward(ball.x, ball.y, dt, distanceTo(player, ball) > 150);
      return;
    }
    const spot = formationSpot(player.team, player.index, PITCH);
    player.moveToward(spot.x + (ball.x - spot.x) * 0.25, spot.y + (ball.y - spot.y) * 0.25, dt, false);
    player.faceToward(ball.x, ball.y);
    return;
  }

  if (teamBall) {
    // Support: hold a shape shifted toward the ball, a little ahead of my spot.
    const spot = formationSpot(player.team, player.index, PITCH);
    const tx = spot.x + (ball.x - spot.x) * 0.32;
    const ty = spot.y + (ball.y - spot.y) * 0.30;
    player.moveToward(tx, ty, dt, false);
    player.faceToward(ball.x, ball.y);
    return;
  }

  // The other team has it: the nearest presses, the next cuts the pass, the rest drop home.
  const carrier = ball.owner;
  const defenders = world.players
    .filter((p) => p.team === player.team && !p.isKeeper)
    .sort((a, b) => distanceTo(a, carrier) - distanceTo(b, carrier));
  const rank = defenders.indexOf(player);
  if (rank === 0) {
    const dist = distanceTo(player, carrier);
    player.moveToward(carrier.x, carrier.y, dt, dist > 90);
    tryTackle(player, world);
  } else if (rank === 1) {
    const target = bestPassTarget(carrier, world);
    const tx = target ? (carrier.x + target.x) / 2 : carrier.x - carrier.team.attackDir * 60;
    const ty = target ? (carrier.y + target.y) / 2 : carrier.y;
    player.moveToward(tx, ty, dt, false);
    player.faceToward(carrier.x, carrier.y);
  } else {
    const spot = formationSpot(player.team, player.index, PITCH);
    const home = ownGoal(player.team, PITCH);
    const tx = spot.x + (home.x - spot.x) * 0.18 + (ball.x - spot.x) * 0.14;
    const ty = spot.y + (ball.y - spot.y) * 0.22;
    player.moveToward(tx, ty, dt, false);
    player.faceToward(ball.x, ball.y);
  }
}

function decideCarrier(player, world, dt) {
  const { ball } = world;
  const goal = targetGoal(player.team, PITCH);
  const distGoal = Math.hypot(goal.x - player.x, goal.y - player.y);

  // The nearest opponent decides the pressure; pressure and range decide the kick.
  let nearestFoe = null;
  let nearestDist = Infinity;
  for (const foe of world.players) {
    if (foe.team === player.team) continue;
    const d = distanceTo(player, foe);
    if (d < nearestDist) {
      nearestDist = d;
      nearestFoe = foe;
    }
  }

  if (player.decisionTimer <= 0) {
    player.decisionTimer = 0.18;
    if (distGoal < PLAYER.shotRange && world.rand() < 0.75) {
      player.plan = { kind: 'shoot' };
    } else if (nearestDist < 74 || world.rand() < 0.16) {
      player.plan = { kind: 'pass' };
    } else {
      player.plan = { kind: 'dribble' };
    }
  }

  if (player.plan.kind === 'shoot') {
    const corner = world.rand() < 0.5 ? -1 : 1;
    const aimY = goal.y + corner * 52 + (world.rand() - 0.5) * 26;
    ball.shootToward(goal.x, aimY, Math.min(1, 0.72 + distGoal / 900));
    ball.lastTouch = player.team.id;
    world.onKick('shoot', player);
    player.plan = { kind: 'hold' };
    return;
  }
  if (player.plan.kind === 'pass') {
    const target = bestPassTarget(player, world);
    if (target) {
      ball.passToward(target.x, target.y, target);
      ball.lastTouch = player.team.id;
      world.onKick('pass', player);
      player.plan = { kind: 'hold' };
      return;
    }
    player.plan = { kind: 'dribble' };
  }

  // Dribble at the goal, bending away from the nearest opponent.
  let tx = goal.x;
  let ty = goal.y + Math.sin(player.id * 7.3) * 60;
  if (nearestFoe && nearestDist < 110) {
    ty = player.y + (player.y - nearestFoe.y) * 1.6;
    tx = player.x + player.team.attackDir * 160;
  }
  const sprinting = nearestDist > 130 && player.stamina > 25;
  player.moveToward(tx, ty, dt, sprinting);
  ball.followOwner();
}

function decideKeeper(player, world, dt) {
  const { ball } = world;
  const home = ownGoal(player.team, PITCH);
  const lineX = home.x + (home.x === 0 ? 20 : -20);

  if (ball.owner === player) {
    // Clear upfield to the forward after a beat.
    player.holdTimer = (player.holdTimer ?? 0) + dt;
    player.faceToward(PITCH.w / 2, PITCH.h / 2);
    if (player.holdTimer > 0.7) {
      player.holdTimer = 0;
      const mates = world.players.filter((p) => p.team === player.team && !p.isKeeper);
      const target = mates[mates.length - 1];
      ball.passToward(target.x, target.y - 30, target);
      ball.lastTouch = player.team.id;
      world.onKick('pass', player);
    }
    ball.followOwner();
    return;
  }
  player.holdTimer = 0;

  const ballComing = ball.owner === null && Math.sign(ball.vx) === (home.x === 0 ? -1 : 1) && Math.abs(ball.vx) > 240;
  const ballClose = distanceTo(player, ball) < 120;
  if ((ballComing || ballClose) && ball.looseTimer <= 0) {
    // Rush a loose or rolling ball near the box; otherwise track it along the line.
    if (ball.owner === null && distanceTo(player, ball) < 96) {
      player.moveToward(ball.x, ball.y, dt, true);
      return;
    }
  }
  const ty = Math.min(Math.max(ball.y, PITCH.h / 2 - 120), PITCH.h / 2 + 120);
  player.moveToward(lineX, ty, dt, Math.abs(ball.y - player.y) > 60);
  player.faceToward(ball.x, ball.y);
}

/** A presser in range tries to poke the ball free; success leaves it loose, not stolen. */
export function tryTackle(player, world) {
  const { ball } = world;
  if (!ball.owner || ball.owner.team === player.team) return false;
  if (player.tackleCooldown > 0) return false;
  if (distanceTo(player, ball.owner) > PLAYER.tackleRange + PLAYER.radius) return false;
  player.tackleCooldown = PLAYER.tackleCooldown;
  world.onKick('tackle', player);
  if (world.rand() < 0.55) {
    const carrier = ball.owner;
    ball.owner = null;
    ball.intended = null;
    ball.vx = (world.rand() - 0.5) * 260 + player.faceX * 120;
    ball.vy = (world.rand() - 0.5) * 260 + player.faceY * 120;
    ball.looseTimer = 0.35;
    ball.lastTouch = player.team.id;
    carrier.tackleCooldown = 0.5;
    return true;
  }
  return false;
}

/** A free ball is picked up by the first player to reach it (the pass target first). */
export function tryPickup(player, world) {
  const { ball } = world;
  if (ball.owner !== null || ball.looseTimer > 0) return false;
  if (ball.z > 42) return false; // too high to control
  const dist = distanceTo(player, ball);
  const reach = ball.intended === player ? BALL.pickupRadius + 10 : BALL.pickupRadius;
  if (dist > reach) return false;
  if (ball.speed > 560 && ball.intended !== player) return false; // a shot is not a pass
  ball.owner = player;
  ball.intended = null;
  ball.lastTouch = player.team.id;
  player.faceToward(player.x + player.team.attackDir * 10, player.y);
  return true;
}

/** The keeper's save: a fast ball close to him and low enough gets parried away. */
export function tryKeeperSave(player, world) {
  const { ball } = world;
  if (ball.owner !== null || ball.z > 58) return false;
  if (ball.speed < 300) return false;
  if (distanceTo(player, ball) > 44) return false;
  ball.vx = -ball.vx * 0.32 + (world.rand() - 0.5) * 160;
  ball.vy = (world.rand() - 0.5) * 420;
  ball.vz = 180;
  ball.z = Math.max(ball.z, 6);
  ball.intended = null;
  ball.lastTouch = player.team.id;
  world.onKick('save', player);
  return true;
}
