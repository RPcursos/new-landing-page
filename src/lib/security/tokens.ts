import { createHash, randomBytes, randomInt } from "node:crypto";

/** Domínio reservado (RFC 2606/6761) para identificadores internos sem e-mail real. */
export const INTERNAL_EMAIL_DOMAIN = "accounts.invalid";

export function isInternalEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${INTERNAL_EMAIL_DOMAIN}`);
}

export function makeInternalEmail(): string {
  return `u-${randomBytes(12).toString("hex")}@${INTERNAL_EMAIL_DOMAIN}`;
}

/** Token de convite: 256 bits em base64url. Somente o hash é persistido. */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "@#%+=?";

/** Senha temporária forte (16 caracteres) com todas as classes, sem caracteres ambíguos. */
export function generateTemporaryPassword(length = 16): string {
  const all = UPPER + LOWER + DIGITS + SYMBOLS;
  const chars = [
    UPPER[randomInt(UPPER.length)],
    LOWER[randomInt(LOWER.length)],
    DIGITS[randomInt(DIGITS.length)],
    SYMBOLS[randomInt(SYMBOLS.length)],
  ];
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
