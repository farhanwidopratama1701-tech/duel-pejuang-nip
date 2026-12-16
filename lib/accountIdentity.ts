const ACCOUNT_ID_PATTERN = /^[a-z0-9_-]{3,20}$/;
const PIN_PATTERN = /^\d{6,12}$/;
const INTERNAL_AUTH_DOMAIN = 'accounts.duel-pejuang-nip.invalid';

export function normalizeAccountId(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidAccountId(value: string): boolean {
  return ACCOUNT_ID_PATTERN.test(normalizeAccountId(value));
}

export function isValidAccountPin(value: string): boolean {
  return PIN_PATTERN.test(value);
}

export function createInternalAuthEmail(accountId: string): string {
  const normalizedId = normalizeAccountId(accountId);
  if (!ACCOUNT_ID_PATTERN.test(normalizedId)) {
    throw new Error('ID akun harus 3–20 karakter: huruf, angka, _ atau -.');
  }
  return `player-${normalizedId}@${INTERNAL_AUTH_DOMAIN}`;
}
