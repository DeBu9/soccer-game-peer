// Staged scenes for the entry's screenshots, chosen with ?shot=start|play|end&seed=N.
// Each scene sets the match to a real, reachable state — kickoff under the title panel,
// a second-half attack, the full-time panel — and the page then only renders, never
// updates, so the picture is the game's own render of that state, identical every run.

import { MATCH, PITCH } from './config.js';

function place(match, teamId, index, fx, fy) {
  const player = match.players.find((p) => p.team.id === teamId && p.index === index);
  player.x = fx * PITCH.w;
  player.y = fy * PITCH.h;
  return player;
}

export function stageScene(match, name) {
  if (name === 'start') {
    match.state = 'title';
    match.resetForKickoff(match.home);
    return;
  }
  if (name === 'play') {
    match.half = 2;
    match.home.attackDir = 1;
    match.away.attackDir = -1;
    for (const player of match.players) player.resetToFormation();
    match.home.score = 1;
    match.away.score = 0;
    // The stadium clock reads 63:24.
    const displayInHalf = 63 * 60 + 24 - 45 * 60;
    match.halfTime = displayInHalf / MATCH.clockScale;
    match.state = 'play';
    // A Tidewater attack, staged mid-move down the right side.
    const carrier = place(match, 'home', 4, 0.74, 0.42);
    carrier.faceX = 1;
    carrier.faceY = 0.1;
    match.ball.owner = carrier;
    match.ball.followOwner();
    place(match, 'home', 3, 0.58, 0.63);
    place(match, 'home', 1, 0.30, 0.28);
    place(match, 'home', 2, 0.33, 0.72);
    place(match, 'home', 0, 0.035, 0.50);
    place(match, 'away', 0, 0.965, 0.46);
    place(match, 'away', 1, 0.86, 0.30);
    place(match, 'away', 2, 0.85, 0.66);
    const presser = place(match, 'away', 3, 0.665, 0.47);
    presser.faceX = 1;
    place(match, 'away', 4, 0.48, 0.36);
    for (const p of match.players) p.controlled = p === carrier;
    match.controlled = carrier;
    return;
  }
  if (name === 'end') {
    match.half = 2;
    match.halfTime = MATCH.halfSeconds;
    match.home.score = 2;
    match.away.score = 1;
    match.state = 'fulltime';
    for (const player of match.players) player.resetToFormation();
    place(match, 'home', 4, 0.52, 0.44);
    place(match, 'home', 3, 0.47, 0.58);
    place(match, 'away', 4, 0.55, 0.52);
    match.ball.resetToCentre();
    return;
  }
  match.state = 'title';
}
