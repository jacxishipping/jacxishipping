const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
]);

export function extractStateCode(text?: string | null): string | null {
  if (!text) return null;
  const trimmed = text.trim().toUpperCase();
  if (trimmed.length === 2 && US_STATE_CODES.has(trimmed)) return trimmed;
  const match = trimmed.match(/\b([A-Z]{2})\b/);
  if (match && US_STATE_CODES.has(match[1])) return match[1];
  return null;
}
