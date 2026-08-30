import { describe, expect, it } from 'vitest';
import { buildDeveloperMailto, DEVELOPER_EMAIL } from './contact.js';

describe('developer contact', () => {
  it('builds a fixed mailto link with the application version', () => {
    expect(buildDeveloperMailto('1.2.1')).toBe(
      `mailto:${DEVELOPER_EMAIL}?subject=Desktop%20Clock%20Feedback%20v1.2.1`,
    );
  });

  it('does not interpolate unsafe version text', () => {
    expect(buildDeveloperMailto('1.2.1&body=bad')).toContain('vunknown');
  });
});
