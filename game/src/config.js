// Every tuning number for Tidewater Cup in one place. The world is a fixed 1280x720 logical
// canvas; the pitch lives inside it and all gameplay happens in pitch coordinates
// (x: 0..PITCH.w left goal to right goal, y: 0..PITCH.h touchline to touchline).

export const VIEW = { width: 1280, height: 720 };

/** Where the grass sits inside the view: room at the edges for the stands and the scoreboard. */
export const PITCH = { x: 70, y: 96, w: 1140, h: 552 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GOAL = {
  /** Half the goal mouth's height, in pitch units: the mouth spans centre +/- mouthHalf. */
  mouthHalf: 76,
  /** How far the net box sticks out behind each goal line. */
  depth: 30,
};

export const MATCH = {
  /** Real seconds in one half; the stadium clock shows 45:00 a half, so it runs 30x fast. */
  halfSeconds: 100,
  clockScale: 45 * 60 / 100,
  /** Seconds the kickoff formation holds before play starts. */
  kickoffHold: 1.2,
  /** Seconds a goal celebration lasts before the next kickoff. */
  goalHold: 3.2,
  /** Seconds the half-time and full-time panels hold (full time waits for a restart key). */
  breakHold: 3.5,
};

export const BALL = {
  radius: 9,
  friction: 0.55, // velocity multiplier per second while rolling free
  dribbleOffset: 17, // how far ahead of its owner the ball sits
  pickupRadius: 20,
  passSpeed: 640,
  shotSpeed: 980,
  gravity: 1500,
  bounce: 0.45,
};

export const PLAYER = {
  radius: 14,
  walkSpeed: 215,
  sprintSpeed: 305,
  aiSpeed: 205,
  keeperSpeed: 265,
  staminaMax: 100,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 15, // per second otherwise
  tiredFloor: 0.72, // speed multiplier at zero stamina
  tackleRange: 30,
  tackleCooldown: 1.1,
  shotRange: 430, // AI shoots inside this distance of the goal it attacks
};

export const COLORS = {
  grassA: '#3d9950',
  grassB: '#359548',
  line: 'rgba(255,255,255,0.92)',
  stand: '#20303f',
  panel: 'rgba(10,18,26,0.88)',
};
