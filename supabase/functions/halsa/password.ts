// The owner's own password is kept as a salted hash that is slow to guess against.
import { equalSecret } from "../_shared/secret.ts";

const ROUNDS = 210_000;
export const hex = (bytes: Uint8Array) => [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");

async function derive(password: string, salt: string, rounds: number) {
  const encode = (value: string) => new TextEncoder().encode(value);
  // The same letter can be typed as one character or as two. Both should work.
  const key = await crypto.subtle.importKey("raw", encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encode(salt), iterations: rounds }, key, 256)));
}

export async function sealPassword(password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return `${ROUNDS}.${salt}.${await derive(password, salt, ROUNDS)}`;
}
export async function opens(password: string, sealed: string) {
  const [rounds, salt, wanted] = sealed.split(".");
  return equalSecret(await derive(password, salt, Number(rounds)), wanted);
}
