const EMAIL_CANDIDATE_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,24}$/;

const EMAIL_BLACKLIST_PATTERNS = [
  'example.com',
  'test.com',
  'email.com',
  'domain.com',
  'noreply@',
  'no-reply@',
  'mailer-daemon@',
  'wixpress.com',
  'sentry.io',
  'googleapis.com',
  'w3.org',
  'schema.org',
  'facebook.com',
  'google.com',
];

function cleanEmailCandidate(email: string) {
  return email
    .replace(/^mailto:/i, '')
    .split('?')[0]
    .trim()
    .toLowerCase()
    .replace(/^[<("'[\s]+/, '')
    .replace(/[>)"'\],.;:\s]+$/, '');
}

function isValidEmail(email: string) {
  const cleaned = cleanEmailCandidate(email);
  if (!cleaned || cleaned.length > 100) return false;
  if (!STRICT_EMAIL_REGEX.test(cleaned)) return false;
  if (EMAIL_BLACKLIST_PATTERNS.some(pattern => cleaned.includes(pattern))) return false;

  const [localPart, domain] = cleaned.split('@');
  if (!localPart || !domain) return false;
  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) return false;

  const labels = domain.split('.');
  return labels.every(label => label && !label.startsWith('-') && !label.endsWith('-'));
}

export function normalizeEmailList(input: string | null | undefined, maxEmails = 2) {
  if (!input || maxEmails <= 0) return [];

  const candidates = input.match(EMAIL_CANDIDATE_REGEX) || [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const candidate of candidates) {
    const email = cleanEmailCandidate(candidate);
    if (!isValidEmail(email) || seen.has(email)) continue;

    seen.add(email);
    result.push(email);
    if (result.length >= maxEmails) break;
  }

  return result;
}

export function getPrimaryEmail(input: string | null | undefined) {
  return normalizeEmailList(input, 1)[0] || null;
}
