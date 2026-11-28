import { createState } from '../src/core/state.js';

export const half = () => 0.5;

export const stateWith = (patch = {}) => Object.assign(createState(half), patch);

export function close(assert, actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)),
    message ?? `${actual} ≠ ${expected}`);
}
