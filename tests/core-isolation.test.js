import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../src/core/', import.meta.url);

test('ядро не обращается к DOM, часам и Math.random', () => {
  const forbidden = /\b(document|window|localStorage|requestAnimationFrame|performance)\b|Date\.now|new Date|Math\.random|from '\.\.\//;
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8');
    assert.ok(!forbidden.test(code), `${file}: ${code.match(forbidden)?.[0]}`);
  }
});
