import { randomBytes } from "node:crypto";
import { redis } from "@/lib/redis";

export const linkCookie = "kora_identity_link";
export const linkLifetime = 300;
const key = (nonce: string) => `identity-link:${nonce}`;

export async function issueLinkIntent(userId: string, provider: string) {
  const nonce = randomBytes(32).toString("hex");
  await redis.set(key(nonce), JSON.stringify([userId, provider]), "EX", linkLifetime);
  return nonce;
}

export async function consumeLinkIntent(nonce: string | undefined, userId: string, provider: string) {
  if (!nonce || !/^[0-9a-f]{64}$/.test(nonce)) return false;
  return await redis.getdel(key(nonce)) === JSON.stringify([userId, provider]);
}
