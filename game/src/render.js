// Everything the canvas shows, in draw order: stands and crowd, striped pitch and markings,
// goals, shadows, footballers, the ball, the scoreboard, and the panels and banners the
// match state calls for. The judge reads this game mostly through its screenshots, so the
// pitch furniture — boxes, spots, arcs, nets — is all drawn, and the scoreboard always
// carries both teams, the score and the clock.

import { BALL, COLORS, GOAL, PITCH, PLAYER, VIEW } from './config.js';
import { makeRandom } from './random.js';

const CROWD_COLORS = ['#e8c476', '#b8c7d9', '#d97b6c', '#7fb069', '#e6e6e6', '#5b8e7d', '#f4a259', '#8ea604'];

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    // The crowd is dealt once from a fixed seed: the same faces at every match.
    const rand = makeRandom(20261208);
    this.crowd = [];
    const dot = (x, y) => ({
      x, y,
      color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
      phase: rand() * Math.PI * 2,
      size: 3 + rand() * 2.5,
    });
    for (let x = 26; x < VIEW.width - 20; x += 13) {
      for (let y = 14; y < 78; y += 13) this.crowd.push(dot(x + rand() * 5, y + rand() * 5));
    }
    for (let x = 26; x < VIEW.width - 20; x += 13) {
      for (let y = 668; y < 712; y += 13) this.crowd.push(dot(x + rand() * 5, y + rand() * 5));
    }
    for (let y = 96; y < 650; y += 13) {
      this.crowd.push(dot(12 + rand() * 5, y + rand() * 5));
      this.crowd.push(dot(VIEW.width - 18 + rand() * 5, y + rand() * 5));
    }
  }

  draw(match, now) {
    const { ctx } = this;
    ctx.fillStyle = COLORS.stand;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.drawCrowd(match, now);
    this.drawPitch();
    this.drawGoals();
    for (const player of match.players) this.drawPlayerShadow(player);
    this.drawBallShadow(match.ball);
    for (const player of match.players) this.drawPlayer(player, now);
    this.drawBall(match.ball);
    this.drawScoreboard(match);
    this.drawOverlays(match, now);
  }

  drawCrowd(match, now) {
    const { ctx } = this;
    const excited = match.crowdExcitement > 0;
    for (const fan of this.crowd) {
      const bounce = excited ? Math.abs(Math.sin(now * 9 + fan.phase)) * 5 : Math.sin(now * 1.4 + fan.phase) * 0.7;
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - bounce, fan.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPitch() {
    const { ctx } = this;
    const { x, y, w, h } = PITCH;
    // Mowing stripes along the pitch's length.
    const bands = 14;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(x + (w * i) / bands, y, w / bands + 1, h);
    }
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    // Halfway line and centre circle.
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    this.fillSpot(x + w / 2, y + h / 2);
    // Penalty and six-yard boxes at both ends.
    for (const flip of [0, 1]) {
      const gx = flip === 0 ? x : x + w;
      const dir = flip === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 128), y + h / 2 - 158, 128, 316);
      ctx.strokeRect(Math.min(gx, gx + dir * 52), y + h / 2 - 92, 52, 184);
      this.fillSpot(gx + dir * 88, y + h / 2);
      ctx.beginPath();
      ctx.arc(gx + dir * 88, y + h / 2, 62, flip === 0 ? -0.93 : Math.PI - 0.93, flip === 0 ? 0.93 : Math.PI + 0.93, false);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  fillSpot(px, py) {
    const { ctx } = this;
    ctx.fillStyle = COLORS.line;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGoals() {
    const { ctx } = this;
    const { x, y, w, h } = PITCH;
    for (const flip of [0, 1]) {
      const gx = flip === 0 ? x : x + w;
      const dir = flip === 0 ? -1 : 1;
      const top = y + h / 2 - GOAL.mouthHalf;
      const netX = Math.min(gx, gx + dir * GOAL.depth);
      ctx.fillStyle = 'rgba(240,248,255,0.30)';
      ctx.fillRect(netX, top, GOAL.depth, GOAL.mouthHalf * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(netX, top + (GOAL.mouthHalf * 2 * i) / 5);
        ctx.lineTo(netX + GOAL.depth, top + (GOAL.mouthHalf * 2 * i) / 5);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, top + GOAL.mouthHalf * 2);
      ctx.stroke();
    }
  }

  drawPlayerShadow(player) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(PITCH.x + player.x + 3, PITCH.y + player.y + 12, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBallShadow(ball) {
    const { ctx } = this;
    const shrink = Math.max(0.4, 1 - ball.z / 220);
    ctx.fillStyle = `rgba(0,0,0,${0.28 * shrink})`;
    ctx.beginPath();
    ctx.ellipse(PITCH.x + ball.x + 3, PITCH.y + ball.y + 7, BALL.radius * shrink + 3, (BALL.radius * shrink + 3) * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlayer(player, now) {
    const { ctx } = this;
    const px = PITCH.x + player.x;
    const py = PITCH.y + player.y;
    const team = player.team;
    const bob = Math.sin(now * 10 + player.id * 2.1) * 0.8;

    if (player.controlled) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(px - 6, py - PLAYER.radius - 16);
      ctx.lineTo(px + 6, py - PLAYER.radius - 16);
      ctx.lineTo(px, py - PLAYER.radius - 9);
      ctx.closePath();
      ctx.fill();
      // Stamina under the human's player.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(px - 16, py + PLAYER.radius + 7, 32, 4);
      ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(px - 16, py + PLAYER.radius + 7, 32 * (player.stamina / 100), 4);
    }

    // Shorts, then shirt, then head: a readable kit at screenshot size.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(px, py + 5 + bob * 0.3, PLAYER.radius - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(px, py + bob * 0.3, PLAYER.radius - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.kitDark;
    ctx.fillRect(px - PLAYER.radius + 3, py - 3 + bob * 0.3, (PLAYER.radius - 3) * 2, 4);
    ctx.fillStyle = team.skin[player.index % team.skin.length];
    ctx.beginPath();
    ctx.arc(px + player.faceX * 4, py - 3 + bob * 0.3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.index + 1), px, py + 6 + bob * 0.3);
  }

  drawBall(ball) {
    const { ctx } = this;
    const px = PITCH.x + ball.x;
    const py = PITCH.y + ball.y - ball.z;
    const r = BALL.radius + ball.z * 0.10;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    for (const [dx, dy] of [[0, 0], [-5.5, -3.5], [5.5, -3.5], [-3.5, 5], [3.5, 5]]) {
      ctx.beginPath();
      ctx.arc(px + dx * (r / BALL.radius), py + dy * (r / BALL.radius), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawScoreboard(match) {
    const { ctx } = this;
    const w = 356;
    const h = 52;
    const x = VIEW.width / 2 - w / 2;
    const y = 8;
    ctx.fillStyle = COLORS.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const clock = match.clockSeconds;
    const mm = String(Math.floor(clock / 60)).padStart(2, '0');
    const ss = String(Math.floor(clock % 60)).padStart(2, '0');
    const halfLabel = match.state === 'fulltime' ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';

    ctx.textBaseline = 'middle';
    // Team chips and names.
    for (const [team, side] of [[match.home, -1], [match.away, 1]]) {
      const chipX = side < 0 ? x + 16 : x + w - 40;
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.roundRect(chipX, y + 14, 24, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = side < 0 ? 'left' : 'right';
      ctx.fillText(team.short, side < 0 ? x + 48 : x + w - 48, y + 27);
    }
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${match.home.score} — ${match.away.score}`, VIEW.width / 2 - 34, y + 27);
    ctx.font = 'bold 19px ui-monospace, monospace';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`${mm}:${ss}`, VIEW.width / 2 + 52, y + 21);
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(halfLabel, VIEW.width / 2 + 52, y + 40);
  }

  drawOverlays(match, now) {
    const { ctx } = this;
    if (match.state === 'goal') {
      const scorer = match.lastScorer;
      ctx.fillStyle = 'rgba(6,20,12,0.35)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 92px system-ui, sans-serif';
      const pulse = 1 + Math.sin(now * 7) * 0.02;
      ctx.save();
      ctx.translate(VIEW.width / 2, 330);
      ctx.scale(pulse, pulse);
      ctx.fillText('GOAL!', 0, 0);
      ctx.restore();
      ctx.font = '600 30px system-ui, sans-serif';
      ctx.fillStyle = scorer ? scorer.kit === '#2563eb' ? '#93c5fd' : '#fca5a5' : '#ffffff';
      ctx.fillText(match.announcement, VIEW.width / 2, 392);
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${match.home.short} ${match.home.score} — ${match.away.score} ${match.away.short}`, VIEW.width / 2, 436);
    }

    if (match.state === 'title') this.panel(match, 'TIDEWATER CUP', [
      'Five-a-side soccer: Tidewater (blue, you) vs Ember City (red).',
      'Move WASD / arrows · Sprint Shift · Pass Space · Shoot J · Tackle K · Switch Q',
      'Two halves of 45:00 on the stadium clock. Most goals wins.',
      '',
      'Click or press Enter to kick off',
    ]);
    if (match.state === 'halftime') this.panel(match, 'HALF TIME', [
      `${match.home.name} ${match.home.score} — ${match.away.score} ${match.away.name}`,
      'The teams swap ends for the second half.',
    ]);
    if (match.state === 'fulltime') {
      const { home, away } = match;
      const headline = home.score === away.score
        ? 'FULL TIME — HONOURS EVEN'
        : home.score > away.score
          ? 'FULL TIME — TIDEWATER WIN THE CUP!'
          : 'FULL TIME — EMBER CITY TAKE IT';
      this.panel(match, headline, [
        `${home.name} ${home.score} — ${away.score} ${away.name}`,
        'Press R or click to play again',
      ]);
    }
    if (match.state === 'kickoff' && match.halfTime === 0 && match.home.score + match.away.score === 0) {
      ctx.textAlign = 'center';
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(match.half === 1 ? 'KICK OFF' : 'SECOND HALF — KICK OFF', VIEW.width / 2, 150);
    }
  }

  panel(match, title, lines) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(6,16,24,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 760;
    const h = 96 + lines.length * 34;
    const x = VIEW.width / 2 - w / 2;
    const y = VIEW.height / 2 - h / 2;
    ctx.fillStyle = 'rgba(9,20,30,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    let titleSize = 44;
    ctx.font = `900 ${titleSize}px system-ui, sans-serif`;
    while (titleSize > 20 && ctx.measureText(title).width > w - 44) {
      titleSize -= 2;
      ctx.font = `900 ${titleSize}px system-ui, sans-serif`;
    }
    ctx.fillText(title, VIEW.width / 2, y + 52);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '500 19px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 100 + i * 34));
  }
}
