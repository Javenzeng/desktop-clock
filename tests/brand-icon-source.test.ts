import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const appSource = fs.readFileSync('src/App.tsx', 'utf8');
const brandIconSource = fs.readFileSync('src/components/ui/BrandIcon.tsx', 'utf8');
const masterSvg = fs.readFileSync('build/icon.svg', 'utf8').trim();
const faviconSvg = fs.readFileSync('public/favicon.svg', 'utf8').trim();
const assetVerifier = fs.readFileSync('scripts/verify-build-assets.mjs', 'utf8');
const iconGenerator = fs.readFileSync('scripts/generate-icons.mjs', 'utf8');
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));

describe('single-source WhenDeck temporal layers brand icon', () => {
  it('uses the shared BrandIcon component in the titlebar instead of a text glyph', () => {
    expect(appSource).toContain("import { BrandIcon } from './components/ui/BrandIcon'");
    expect(appSource).toContain('<BrandIcon className="brand-mark-title" />');
    expect(appSource).not.toContain('aria-hidden="true">J</span>');
    expect(masterSvg).toContain('aria-label="WhenDeck temporal layers logo"');
    expect(masterSvg).toContain('fill="#5667F2"');
    expect(masterSvg).toContain('scale(1.5 1.3)');
    expect(masterSvg).toContain('translate(256 4)');
    expect(masterSvg).toContain('translate(256 177)');
    expect(masterSvg).toContain('translate(256 350)');
    expect(masterSvg).not.toContain('Desktop Clock J logo');
  });

  it('resolves the titlebar icon under both Vite dev and packaged file URLs', () => {
    expect(brandIconSource).toContain('import.meta.env.BASE_URL');
    expect(brandIconSource).not.toContain('src="/favicon.svg"');
  });

  it('keeps the public SVG byte-identical to the build master', () => {
    expect(faviconSvg).toBe(masterSvg);
  });

  it('generates icons before validating and packaging them', () => {
    expect(packageJson.scripts['generate:icons']).toBe('electron scripts/generate-icons.mjs');
    expect(packageJson.scripts['electron:build']).toContain('npm run generate:icons');
  });

  it('requires every Windows small-icon and large-icon size', () => {
    expect(assetVerifier).toContain('16, 20, 24, 32, 40, 48, 64, 256');
    expect(assetVerifier).toContain('Missing ICO size');
    expect(assetVerifier).toContain('coverage <= 0.45');
  });

  it('captures the decoded SVG page instead of trusting the first offscreen paint', () => {
    expect(iconGenerator).toContain('webContents.capturePage');
    expect(iconGenerator).not.toContain("webContents.on('paint'");
  });

  it('normalizes high-DPI captures back to the 512px icon master', () => {
    expect(iconGenerator).toContain("captured.resize({ width: 512, height: 512, quality: 'best' })");
  });

  it('encodes Windows-compatible 32-bit DIB frames inside the ICO', () => {
    expect(iconGenerator).toContain('createBmpIconFrame');
    expect(iconGenerator).toContain('header.writeUInt32LE(size * 2, 8)');
  });
});
