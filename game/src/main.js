// Boot and the one loop: input is read every frame, each keypress is one turn, and
// the renderer paints what is there. The game moves between three screens: title,
// play and the run's end (win or death — permadeath, no restart of the same run).
//
// ?seed=N fixes the mountain. ?shot=cover|encounter|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { DEFAULT_SEED } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_PICKUP, ACTION_RELIGHT, ACTION_RESTART,
  ACTION_STANCE_GUARD, ACTION_STANCE_SLIP, ACTION_STANCE_STRIKE,
  ACTION_USE, ACTION_WAIT, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const status = document.getElementById('status');
let world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(document);
// Debug hook for the scripted playthrough: the world, nothing else.
window.__mountain = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(document.getElementById('game'));
  let screen = SCREEN_TITLE;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${seed}. ${world.state.quest.verb}.`);
  }

  function newRun() {
    const nextSeed = Math.floor(Math.random() * 100000);
    world = createWorld(createRandom(nextSeed), nextSeed);
    window.__mountain = world;
    screen = SCREEN_TITLE;
    announce(`A new mountain. Seed ${nextSeed}. Press Enter to begin.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const move = input.takeMove();
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_RESTART) newRun();
    } else if (screen === SCREEN_PLAY) {
      if (move) {
        world.move(move[0], move[1]);
      } else if (actions & ACTION_STANCE_GUARD) {
        world.setStance('guard');
      } else if (actions & ACTION_STANCE_STRIKE) {
        world.setStance('strike');
      } else if (actions & ACTION_STANCE_SLIP) {
        world.setStance('slip');
      } else if (actions & ACTION_PICKUP) {
        world.pickup();
      } else if (actions & ACTION_USE) {
        world.useItem();
      } else if (actions & ACTION_RELIGHT) {
        world.relight();
      } else if (actions & ACTION_WAIT) {
        world.wait();
      }
      if (world.state.over) {
        screen = SCREEN_OVER;
        announce(world.state.won ? 'The mountain lets you go. Quest done.' : `You died. ${world.state.cause}`);
      }
    }
    renderer.draw(world, screen);
  }

  announce('When the Mountain Calls. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
