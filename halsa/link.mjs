// Prints a one-time link for choosing a password, and the SQL that makes the link work.
// Usage: node halsa/link.mjs
import { createHash, randomBytes } from "node:crypto";

const key = `hk_${randomBytes(16).toString("hex")}`;
const hash = createHash("sha256").update(key).digest("hex");
console.log(`https://auroramedia.se/halsa#valj=${key}\n`);
console.log(`insert into public.halsa_keys(hash, scope, label) values ('${hash}', 'link', 'Engångslänk');`);
