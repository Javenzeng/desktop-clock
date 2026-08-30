import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPngAlphaCoverage } from '../scripts/png-visibility.mjs';

describe('generated icon assets', () => {
  it('contains a substantial visible logo instead of a transparent frame', () => {
    const coverage = readPngAlphaCoverage(path.resolve('build/icon.png'));

    expect(coverage).toBeGreaterThan(0.45);
  });
});
