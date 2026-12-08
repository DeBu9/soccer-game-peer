// Boot: size the canvas to the window, run the match on a fixed 60 Hz step whatever the
// display's rate, and render every animation frame. With ?shot=<scene> in the address the
// page stages that scene and only renders it — that is how the entry's screenshots are taken.

import { STEP, VIEW } from './config.js';
import { installInput, clearPresses } from './input.js';
import { Match } from './match.js';
import { Renderer } from './render.js';
import { makeRandom } from './random.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot');

const match = new Match(makeRandom(seed * 7919 + 13));
const renderer = new Renderer(ctx);

let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  offsetX = (canvas.width - VIEW.width * scale) / 2;
  offsetY = (canvas.height - VIEW.height * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

installInput(canvas, (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
});

if (shot) stageScene(match, shot);

let last = performance.now();
let accumulator = 0;
let lastAnnouncement = '';

function frame(nowMs) {
  const now = nowMs / 1000;
  let elapsed = (nowMs - last) / 1000;
  last = nowMs;
  if (elapsed > 0.25) elapsed = 0.25;
  if (!shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      match.update(STEP);
      accumulator -= STEP;
    }
  }
  if (match.announcement && match.announcement !== lastAnnouncement) {
    lastAnnouncement = match.announcement;
    if (status) status.textContent = match.announcement;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1f16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  renderer.draw(match, now);
  clearPresses();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
