// The match itself: two teams, a clock, a score, and the state machine that walks
// title -> kickoff -> play -> goal -> kickoff ... -> half time -> second half -> full time.
// The human plays Tidewater (home): they steer one player, and the rest of the team
// runs the same brain as the visitors.

import { GOAL, MATCH, PITCH, PLAYER } from './config.js';
import { Ball } from './ball.js';
import { Player, bestPassTarget, decidePlayer, tryKeeperSave, tryPickup, tryTackle } from './players.js';
import { AWAY, HOME, ROLES, formationSpot, targetGoal } from './teams.js';
import { isHeld, moveVector, pointerPosition, takePress } from './input.js';
import { soundGoalCheer, soundKick, soundPass, soundTackle, soundWhistle, unlockAudio } from './audio.js';

export class Match {
  constructor(rand) {
    this.rand = rand;
    this.ball = new Ball();
    this.home = { ...HOME, attackDir: 1, score: 0 };
    this.away = { ...AWAY, attackDir: -1, score: 0 };
    this.players = [];
    for (const team of [this.home, this.away]) {
      ROLES.forEach((role, index) => this.players.push(new Player(team, index, role)));
    }
    this.state = 'title';
    this.stateTimer = 0;
    this.half = 1;
    this.halfTime = 0; // real seconds played in this half
    this.lastScorer = null;
    this.kickoffTeam = this.home;
    this.controlled = null;
    this.crowdExcitement = 0;
    this.announcement = '';
    this.onKick = (kind) => {
      if (kind === 'shoot') soundKick();
      else if (kind === 'pass') soundPass();
      else if (kind === 'tackle') soundTackle();
    };
    this.resetForKickoff(this.home);
  }

  /** The stadium clock, in displayed seconds: 0 at kickoff, 45:00 at half time, 90:00 at the end. */
  get clockSeconds() {
    const inHalf = Math.min(this.halfTime, MATCH.halfSeconds) * MATCH.clockScale;
    return (this.half - 1) * 45 * 60 + inHalf;
  }

  resetForKickoff(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (const player of this.players) player.resetToFormation();
    this.ball.resetToCentre();
    // The kickoff team's midfielder takes the ball at the centre spot.
    const taker = this.players.find((p) => p.team === kickoffTeam && p.role === 'midfielder');
    taker.x = PITCH.w / 2 - kickoffTeam.attackDir * 16;
    taker.y = PITCH.h / 2;
    this.ball.owner = taker;
    this.ball.followOwner();
    this.pickControlled();
  }

  /** The human steers: the carrier when Tidewater have it, else the nearest outfielder. */
  pickControlled() {
    const mine = this.players.filter((p) => p.team === this.home && !p.isKeeper);
    let chosen;
    if (this.ball.owner && this.ball.owner.team === this.home && !this.ball.owner.isKeeper) {
      chosen = this.ball.owner;
    } else {
      chosen = mine.reduce((a, b) =>
        Math.hypot(a.x - this.ball.x, a.y - this.ball.y) < Math.hypot(b.x - this.ball.x, b.y - this.ball.y) ? a : b,
      );
    }
    for (const p of this.players) p.controlled = p === chosen;
    this.controlled = chosen;
  }

  startMatch() {
    this.home.score = 0;
    this.away.score = 0;
    this.half = 1;
    this.halfTime = 0;
    this.home.attackDir = 1;
    this.away.attackDir = -1;
    this.state = 'kickoff';
    this.stateTimer = MATCH.kickoffHold;
    this.resetForKickoff(this.home);
    soundWhistle(1);
  }

  update(dt) {
    this.stateTimer -= dt;
    if (this.crowdExcitement > 0) this.crowdExcitement -= dt;

    switch (this.state) {
      case 'title':
        if (takePress('start')) {
          unlockAudio();
          this.startMatch();
        }
        return;
      case 'kickoff':
        this.idlePlayers(dt);
        if (this.stateTimer <= 0) this.state = 'play';
        return;
      case 'goal':
        this.idlePlayers(dt);
        if (this.stateTimer <= 0) {
          this.state = 'kickoff';
          this.stateTimer = MATCH.kickoffHold;
          this.resetForKickoff(this.lastScorer === this.home ? this.away : this.home);
        }
        return;
      case 'halftime':
        this.idlePlayers(dt);
        if (this.stateTimer <= 0) {
          this.half = 2;
          this.halfTime = 0;
          this.home.attackDir = -1;
          this.away.attackDir = 1;
          this.state = 'kickoff';
          this.stateTimer = MATCH.kickoffHold;
          this.resetForKickoff(this.away);
          soundWhistle(1);
        }
        return;
      case 'fulltime':
        this.idlePlayers(dt);
        if (takePress('start')) {
          unlockAudio();
          this.startMatch();
        }
        return;
      case 'play':
        this.updatePlay(dt);
        return;
    }
  }

  /** During breaks the players drift back to their spots and the ball stays where it lies. */
  idlePlayers(dt) {
    for (const player of this.players) {
      if (this.ball.owner === player) continue;
      const spot = formationSpot(player.team, player.index, PITCH);
      player.moveToward(spot.x, spot.y, dt, false);
    }
    if (this.ball.owner) this.ball.followOwner();
  }

  updatePlay(dt) {
    this.halfTime += dt;
    if (this.halfTime >= MATCH.halfSeconds) {
      if (this.half === 1) {
        this.state = 'halftime';
        this.stateTimer = MATCH.breakHold;
        soundWhistle(2);
      } else {
        this.state = 'fulltime';
        this.stateTimer = 0;
        soundWhistle(3);
      }
      return;
    }

    // Human first, so a switch or a kick lands before the brain moves anyone.
    this.updateHuman(dt);

    for (const player of this.players) {
      if (player === this.controlled && player.team === this.home) continue;
      decidePlayer(player, this, dt);
    }
    if (this.ball.owner && this.ball.owner !== this.controlled) this.ball.followOwner();

    // Saves and pickups for a ball in flight or loose.
    if (this.ball.owner === null) {
      for (const player of this.players) {
        if (player.isKeeper && tryKeeperSave(player, this)) break;
      }
      if (this.ball.owner === null) {
        const order = [...this.players].sort((a, b) => {
          const rank = (p) => (this.ball.intended === p ? 0 : 1);
          return rank(a) - rank(b) || Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y);
        });
        for (const player of order) {
          if (tryPickup(player, this)) {
            if (player.team === this.home) this.pickControlled();
            break;
          }
        }
      }
      const event = this.ball.updateFree(dt, GOAL);
      if (event) this.handleBallEvent(event);
    }
  }

  updateHuman(dt) {
    const me = this.controlled;
    if (!me) return;
    if (takePress('switch')) {
      const mine = this.players
        .filter((p) => p.team === this.home && !p.isKeeper && p !== me)
        .sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y));
      if (mine[0]) {
        for (const p of this.players) p.controlled = p === mine[0];
        this.controlled = mine[0];
      }
      return;
    }
    const carrier = this.ball.owner === me;
    const move = moveVector();
    const sprinting = isHeld('sprint') && me.stamina > 2;
    if (move.x !== 0 || move.y !== 0) {
      const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) *
        (PLAYER.tiredFloor + (1 - PLAYER.tiredFloor) * (me.stamina / PLAYER.staminaMax));
      me.x += move.x * speed * dt;
      me.y += move.y * speed * dt;
      me.x = Math.min(Math.max(me.x, PLAYER.radius), PITCH.w - PLAYER.radius);
      me.y = Math.min(Math.max(me.y, PLAYER.radius), PITCH.h - PLAYER.radius);
      me.faceX = move.x !== 0 || move.y !== 0 ? move.x : me.faceX;
      me.faceY = move.y;
      if (move.x !== 0) me.faceX = move.x;
      if (sprinting) me.stamina = Math.max(0, me.stamina - PLAYER.staminaDrain * dt);
      else me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);
    } else {
      me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);
      if (!carrier) me.faceToward(this.ball.x, this.ball.y);
    }

    if (carrier) {
      this.ball.followOwner();
      if (takePress('pass')) return this.humanPass(me);
      if (takePress('clickpass')) {
        const pointer = pointerPosition();
        if (pointer) {
          this.ball.passToward(pointer.x - PITCH.x, pointer.y - PITCH.y, null);
          this.ball.lastTouch = me.team.id;
          soundPass();
          this.pickControlled();
          return;
        }
      }
      if (takePress('shoot')) {
        const goal = targetGoal(me.team, PITCH);
        const corner = this.ball.y < PITCH.h / 2 ? 1 : -1;
        this.ball.shootToward(goal.x, goal.y + corner * 46, 1);
        this.ball.lastTouch = me.team.id;
        soundKick();
        return;
      }
    } else if (takePress('tackle')) {
      if (tryTackle(me, this)) soundTackle();
    }
  }

  humanPass(me) {
    const move = moveVector();
    let target = null;
    if (move.x !== 0 || move.y !== 0) {
      // Pass toward the teammate best aligned with the held direction.
      let bestScore = 0.35;
      for (const mate of this.players) {
        if (mate.team !== me.team || mate === me || mate.isKeeper) continue;
        const dx = mate.x - me.x;
        const dy = mate.y - me.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) continue;
        const dot = (dx * move.x + dy * move.y) / dist;
        if (dot > bestScore) {
          bestScore = dot;
          target = mate;
        }
      }
    }
    if (!target) target = bestPassTarget(me, this);
    if (target) {
      this.ball.passToward(target.x, target.y, target);
      this.ball.lastTouch = me.team.id;
      soundPass();
      // Follow the pass: the human takes the receiver.
      for (const p of this.players) p.controlled = p === target;
      this.controlled = target;
    }
  }

  handleBallEvent(event) {
    const centreY = PITCH.h / 2;
    if (event === 'goal-left' || event === 'goal-right') {
      // The goal at the left is attacked by the team whose target is x = 0.
      const scorer = event === 'goal-left'
        ? this.players[0].team && (this.home.attackDir < 0 ? this.home : this.away)
        : this.home.attackDir > 0 ? this.home : this.away;
      scorer.score += 1;
      this.lastScorer = scorer;
      this.announcement = `${scorer.name} scores!`;
      this.state = 'goal';
      this.stateTimer = MATCH.goalHold;
      this.crowdExcitement = MATCH.goalHold;
      this.ball.owner = null;
      soundGoalCheer();
      return;
    }
    if (event === 'line-left' || event === 'line-right') {
      // Past a goal line but wide: a goal kick — the defending keeper restarts.
      const defending = event === 'line-left'
        ? (this.home.attackDir > 0 ? this.home : this.away)
        : (this.home.attackDir > 0 ? this.away : this.home);
      const keeper = this.players.find((p) => p.team === defending && p.isKeeper);
      this.ball.x = keeper.x;
      this.ball.y = keeper.y;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.z = 0;
      this.ball.owner = keeper;
      this.ball.intended = null;
      return;
    }
    if (event === 'touchline') {
      this.announcement = '';
      void centreY;
    }
  }
}
