import { describe, expect, it } from 'vitest';
import { FEEDBACK_URL, PROJECT_HOME_URL } from './project-links.js';

describe('WhenDeck project links', () => {
  it('keeps product links fixed to the public project surfaces', () => {
    expect(PROJECT_HOME_URL).toBe('https://github.com/Javenzeng/desktop-clock');
    expect(FEEDBACK_URL).toBe('https://github.com/Javenzeng/desktop-clock/issues/new/choose');
  });
});
