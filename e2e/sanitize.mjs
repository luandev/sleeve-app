export const secret = 'amber-fixture-secret';

const patterns = [
  new RegExp(secret, 'g'),
  /token=synthetic/gi,
  /PLEX_TOKEN[=:][^\s"]+/gi,
  /\/home\/[^\s"]+/g,
  /\/opt\/[^\s"]+/g
];

export function sanitizeText(value) {
  let text = String(value ?? '');
  for (const pattern of patterns) text = text.replace(pattern, '[redacted]');
  return text;
}

export function sanitizeEvidence(value) {
  if (typeof value === 'string') return sanitizeText(value);
  if (Array.isArray(value)) return value.map(sanitizeEvidence);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, sanitizeEvidence(entry)]));
  }
  return value;
}
