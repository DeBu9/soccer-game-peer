// The two clubs of the Tidewater Cup, their kits and their 5-a-side formations.
// Formation spots are pitch fractions (x along the pitch toward the goal the team attacks
// when attackDir is +1, y across it), so the same table serves both halves and both teams.

export const HOME = {
  id: 'home',
  short: 'TID',
  name: 'Tidewater',
  kit: '#2563eb',
  kitDark: '#1e40af',
  shorts: '#f8fafc',
  skin: ['#f2c79b', '#c68863', '#8a5a3b', '#f2c79b', '#6e4525'],
};

export const AWAY = {
  id: 'away',
  short: 'EMB',
  name: 'Ember City',
  kit: '#dc2626',
  kitDark: '#991b1b',
  shorts: '#1f2937',
  skin: ['#c68863', '#f2c79b', '#6e4525', '#f2c79b', '#8a5a3b'],
};

/** Roles in order: keeper, two defenders, one midfielder, one forward. */
export const ROLES = ['keeper', 'defender', 'defender', 'midfielder', 'forward'];

/** Home spots as fractions of pitch width/height, for a team attacking +x. */
export const FORMATION = [
  { x: 0.045, y: 0.50 }, // keeper on his line
  { x: 0.26, y: 0.24 }, // left defender
  { x: 0.26, y: 0.76 }, // right defender
  { x: 0.46, y: 0.50 }, // midfielder
  { x: 0.66, y: 0.50 }, // forward
];

/**
 * Where a formation spot sits for a team: mirrored when the team attacks -x, so a team's
 * own goal is always behind it. Returns pitch coordinates.
 */
export function formationSpot(team, index, pitch) {
  const spot = FORMATION[index];
  const fx = team.attackDir > 0 ? spot.x : 1 - spot.x;
  return { x: fx * pitch.w, y: spot.y * pitch.h };
}

/** The goal a team attacks, as a point on the goal line it shoots at. */
export function targetGoal(team, pitch) {
  return { x: team.attackDir > 0 ? pitch.w : 0, y: pitch.h / 2 };
}

/** The goal a team defends, as a point on its own goal line. */
export function ownGoal(team, pitch) {
  return { x: team.attackDir > 0 ? 0 : pitch.w, y: pitch.h / 2 };
}
