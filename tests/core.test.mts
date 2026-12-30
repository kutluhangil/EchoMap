import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { latLngToVector3 } from '../components/globe/geo.ts';
import { WaveformSampler, meteringToAmplitude } from '../lib/audio/amplitude.ts';
import { progressFraction } from '../lib/audio/player.ts';
import { base64ToBytes, bytesToBase64 } from '../lib/utils/base64.ts';
import {
  formatCoordinates,
  formatDate,
  formatDuration,
  formatRelativeAge,
} from '../lib/utils/format.ts';
import { withTimeout } from '../lib/utils/with-timeout.ts';

void test('formatDuration formats ms cleanly as m:ss', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(-500), '0:00');
  assert.equal(formatDuration(7000), '0:07');
  assert.equal(formatDuration(92_000), '1:32');
});

void test('formatCoordinates formats to 4 decimal places', () => {
  assert.equal(formatCoordinates(41.00824, 28.97836), '41.0082, 28.9784');
});

void test('formatDate and formatRelativeAge return localized strings', () => {
  const now = Date.UTC(2026, 11, 30, 12, 0, 0);
  const threeDaysAgo = now - 3 * 86_400_000;
  assert.ok(formatDate(threeDaysAgo, 'en').includes('2026'));
  assert.match(formatRelativeAge(threeDaysAgo, 'en', now), /3 days ago/i);
  assert.match(formatRelativeAge(threeDaysAgo, 'tr', now), /3 gün önce/i);
  assert.equal(formatRelativeAge(now, 'en', now), 'now');
});

void test('base64ToBytes and bytesToBase64 round-trip binary payloads', () => {
  assert.deepEqual(base64ToBytes(bytesToBase64(new Uint8Array())), new Uint8Array());

  const fullRange = Uint8Array.from({ length: 256 }, (_, i) => i);
  assert.deepEqual(base64ToBytes(bytesToBase64(fullRange)), fullRange);

  // Larger than the 0x8000 chunk size to cover chunked encoding.
  const large = new Uint8Array(40_000);
  for (let i = 0; i < large.length; i += 1) large[i] = i % 251;
  assert.deepEqual(base64ToBytes(bytesToBase64(large)), large);
});

void test('withTimeout settles with value, fallback on timeout, and fallback on rejection', async () => {
  const fast = await withTimeout(Promise.resolve('ok'), 50, 'fallback');
  assert.equal(fast, 'ok');

  const slow = await withTimeout(
    new Promise<string>((resolve) => setTimeout(() => resolve('late'), 80)),
    15,
    'fallback',
  );
  assert.equal(slow, 'fallback');

  const failed = await withTimeout(Promise.reject(new Error('boom')), 50, 'fallback');
  assert.equal(failed, 'fallback');
});

void test('meteringToAmplitude normalizes dBFS and handles edge cases', () => {
  assert.equal(meteringToAmplitude(undefined), 0);
  assert.equal(meteringToAmplitude(Number.NaN), 0);
  assert.equal(meteringToAmplitude(-120), 0);
  assert.equal(meteringToAmplitude(-60), 0);
  assert.equal(meteringToAmplitude(-30), 0.5);
  assert.equal(meteringToAmplitude(0), 1);
  assert.equal(meteringToAmplitude(6), 1);
});

void test('WaveformSampler returns fixed-length downsampled bars', () => {
  const empty = new WaveformSampler();
  assert.equal(empty.toBars(16).length, 16);
  assert.ok(empty.toBars(16).every((v) => v === 0));

  const sampler = new WaveformSampler();
  for (let i = 0; i < 96; i += 1) sampler.push(i < 48 ? 0.25 : 0.75);
  const bars = sampler.toBars(4);
  assert.deepEqual(bars, [0.25, 0.25, 0.75, 0.75]);
});

void test('progressFraction clamps playback position safely', () => {
  assert.equal(progressFraction(5, 0), 0);
  assert.equal(progressFraction(-1, 10), 0);
  assert.equal(progressFraction(5, 10), 0.5);
  assert.equal(progressFraction(15, 10), 1);
});

void test('latLngToVector3 preserves radius and cardinal axes', () => {
  const north = latLngToVector3(90, 0, 2);
  assert.ok(Math.abs(north.y - 2) < 1e-6);
  assert.ok(Math.abs(north.length() - 2) < 1e-6);

  const south = latLngToVector3(-90, 0, 1);
  assert.ok(Math.abs(south.y + 1) < 1e-6);

  const istanbul = latLngToVector3(41.0082, 28.9784, 1);
  assert.ok(Math.abs(istanbul.length() - 1) < 1e-6);
});

void test('locale files en.json and tr.json have identical key sets', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const en = JSON.parse(fs.readFileSync(path.join(root, 'locales/en.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  const tr = JSON.parse(fs.readFileSync(path.join(root, 'locales/tr.json'), 'utf8')) as Record<
    string,
    unknown
  >;

  const flatten = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj).flatMap(([k, v]) => {
      const next = prefix ? `${prefix}.${k}` : k;
      return v && typeof v === 'object' && !Array.isArray(v)
        ? flatten(v as Record<string, unknown>, next)
        : [next];
    });

  assert.deepEqual(flatten(en).sort(), flatten(tr).sort());
});
