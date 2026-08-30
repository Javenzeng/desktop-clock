export const DEVELOPER_EMAIL = '157156817@qq.com';

export function buildDeveloperMailto(version) {
  const safeVersion = typeof version === 'string' && /^[0-9A-Za-z._-]{1,32}$/.test(version)
    ? version
    : 'unknown';
  const subject = encodeURIComponent(`Desktop Clock Feedback v${safeVersion}`);
  return `mailto:${DEVELOPER_EMAIL}?subject=${subject}`;
}
