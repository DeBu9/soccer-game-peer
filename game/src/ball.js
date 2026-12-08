// The ball: position and velocity on the pitch, a height (z) for shots that rise, an owner
// when a player is dribbling it, and the small state a loose ball needs after a tackle.

import { BALL, PITCH } from './config.js';

export class Ball {
  constructor() {
    this.x = PITCH.w / 2;
    this.y = PITCH.h / 2;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
    this.owner = null; // a Player dribbling the ball, or null while it travels
    this.intended = null; // the Player a pass was aimed at, who picks it up first
    this.lastTouch = null; // team id that touched it last, for throw-ins and goal kicks
    this.looseTimer = 0; // seconds nobody may pick it up (just tackled free)
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** Put the ball at the centre spot, dead, for a kickoff. */
  resetToCentre() {
    this.x = PITCH.w / 2;
    this.y = PITCH.h / 2;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
    this.owner = null;
    this.intended = null;
    this.looseTimer = 0;
  }

  /** Kick the ball from wherever it is: it leaves its owner and flies. */
  kick(vx, vy, vz = 0) {
    this.owner = null;
    this.intended = null;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    if (this.z <= 0 && vz > 0) this.z = 0.01;
  }

  /** Pass toward a point: fast and flat, arriving slower than it left. */
  passToward(x, y, receiver) {
    const dx = x - this.x;
    const dy = y - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = Math.min(BALL.passSpeed, 260 + dist * 1.15);
    this.kick((dx / dist) * speed, (dy / dist) * speed, 0);
    this.intended = receiver ?? null;
  }

  /** Shoot toward a point: the fastest kick, rising when struck from distance. */
  shootToward(x, y, power = 1) {
    const dx = x - this.x;
    const dy = y - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = BALL.shotSpeed * power;
    const rise = dist > 170 ? 300 : 90;
    this.kick((dx / dist) * speed, (dy / dist) * speed, rise);
  }

  /**
   * Advance a free ball one step: roll with friction, bounce the height, and report when it
   * crosses a goal line or a touchline so the match can rule on it.
   * Returns 'goal-left' | 'goal-right' | 'line-left' | 'line-right' | 'touchline' | null.
   */
  updateFree(dt, goal) {
    const decay = Math.pow(BALL.friction, dt);
    this.vx *= decay;
    this.vy *= decay;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= BALL.gravity * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = this.vz < -140 ? -this.vz * BALL.bounce : 0;
      }
    }
    if (this.looseTimer > 0) this.looseTimer -= dt;

    const centreY = PITCH.h / 2;
    if (this.x < 0) {
      return Math.abs(this.y - centreY) < goal.mouthHalf ? 'goal-left' : 'line-left';
    }
    if (this.x > PITCH.w) {
      return Math.abs(this.y - centreY) < goal.mouthHalf ? 'goal-right' : 'line-right';
    }
    if (this.y < BALL.radius || this.y > PITCH.h - BALL.radius) {
      this.y = Math.min(Math.max(this.y, BALL.radius), PITCH.h - BALL.radius);
      this.vy = -this.vy * 0.4;
      if (this.speed > 60) return 'touchline';
    }
    return null;
  }

  /** While owned, the ball sits just ahead of its owner, where they are facing. */
  followOwner() {
    const owner = this.owner;
    if (!owner) return;
    this.x = owner.x + owner.faceX * BALL.dribbleOffset;
    this.y = owner.y + owner.faceY * BALL.dribbleOffset;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
  }
}
