import {
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { and, eq, lte } from "drizzle-orm";
import { Hono } from "hono";
import { getDb } from "../db/client";
import { authChallenges, farms, passkeys } from "../db/schema";
import { apiError } from "../http/errors";
import type { SignedInResponse } from "../shared/types";
import { CHALLENGE_TTL_MS, PASSKEY_LABEL, RP_NAME, siteFor } from "./rules";
import { type AuthEnv, randomToken, startSession } from "./session";

type Kind = "register" | "login";

/** The challenge the browser signed, read from the passkey answer. */
function challengeOf(response: { response: { clientDataJSON: string } }): string {
  const json = JSON.parse(isoBase64URL.toUTF8String(response.response.clientDataJSON)) as { challenge?: unknown };
  if (typeof json.challenge !== "string") throw new Error("No challenge");
  return json.challenge;
}

/**
 * Takes a challenge out of the table, so it can be used only once. Returns its row only if it was
 * of the right kind and not yet expired; an expired or wrong one is still removed.
 */
async function useChallenge(db: ReturnType<typeof getDb>, challenge: string, kind: Kind, now: number) {
  const [row] = await db
    .delete(authChallenges)
    .where(and(eq(authChallenges.challenge, challenge), eq(authChallenges.kind, kind)))
    .returning();
  return row && row.expiresAt > now ? row : undefined;
}

async function saveChallenge(db: ReturnType<typeof getDb>, challenge: string, kind: Kind, now: number, farmId: string | null) {
  await db.delete(authChallenges).where(lte(authChallenges.expiresAt, now));
  await db.insert(authChallenges).values({ challenge, kind, farmId, expiresAt: now + CHALLENGE_TTL_MS });
}

export function authRoutes(now: () => number) {
  const auth = new Hono<AuthEnv>();
  const ok: SignedInResponse = { signedIn: true };

  auth.post("/register/options", async (c) => {
    const at = now();
    const site = siteFor(c.env.ALLOW_LOCALHOST);
    const farmId = randomToken();
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: site.rpID,
      userID: isoBase64URL.toBuffer(farmId),
      userName: PASSKEY_LABEL,
      userDisplayName: PASSKEY_LABEL,
      attestationType: "none",
      authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
    });
    await saveChallenge(getDb(c.env.DB), options.challenge, "register", at, farmId);
    return c.json(options);
  });

  auth.post("/register/verify", async (c) => {
    const at = now();
    const site = siteFor(c.env.ALLOW_LOCALHOST);
    const db = getDb(c.env.DB);
    try {
      const body = await c.req.json<RegistrationResponseJSON>();
      const row = await useChallenge(db, challengeOf(body), "register", at);
      if (!row?.farmId) return apiError(c, 400, "challenge_expired", "Sign-in expired. Try again.");
      const result = await verifyRegistrationResponse({
        response: body,
        expectedChallenge: row.challenge,
        expectedOrigin: site.origins,
        expectedRPID: site.rpID,
        requireUserVerification: false,
      });
      if (!result.verified) return apiError(c, 400, "passkey_rejected", "That passkey didn't work.");
      const { credential } = result.registrationInfo;
      await db.batch([
        db.insert(farms).values({ id: row.farmId, createdAt: at }),
        db.insert(passkeys).values({
          credentialId: credential.id,
          farmId: row.farmId,
          publicKey: isoBase64URL.fromBuffer(credential.publicKey),
          signCount: credential.counter,
          createdAt: at,
        }),
      ]);
      await startSession(c, row.farmId, at);
      return c.json(ok, 201);
    } catch {
      return apiError(c, 400, "passkey_rejected", "That passkey didn't work.");
    }
  });

  auth.post("/login/options", async (c) => {
    const at = now();
    const site = siteFor(c.env.ALLOW_LOCALHOST);
    const options = await generateAuthenticationOptions({ rpID: site.rpID, userVerification: "preferred" });
    await saveChallenge(getDb(c.env.DB), options.challenge, "login", at, null);
    return c.json(options);
  });

  auth.post("/login/verify", async (c) => {
    const at = now();
    const site = siteFor(c.env.ALLOW_LOCALHOST);
    const db = getDb(c.env.DB);
    try {
      const body = await c.req.json<AuthenticationResponseJSON>();
      const row = await useChallenge(db, challengeOf(body), "login", at);
      if (!row) return apiError(c, 401, "challenge_expired", "Sign-in expired. Try again.");
      const passkey = await db.query.passkeys.findFirst({ where: eq(passkeys.credentialId, body.id) });
      if (!passkey) return apiError(c, 401, "passkey_rejected", "That passkey didn't work.");
      const result = await verifyAuthenticationResponse({
        response: body,
        expectedChallenge: row.challenge,
        expectedOrigin: site.origins,
        expectedRPID: site.rpID,
        credential: {
          id: passkey.credentialId,
          publicKey: isoBase64URL.toBuffer(passkey.publicKey),
          counter: passkey.signCount,
        },
        requireUserVerification: false,
      });
      if (!result.verified) return apiError(c, 401, "passkey_rejected", "That passkey didn't work.");
      await db
        .update(passkeys)
        .set({ signCount: result.authenticationInfo.newCounter })
        .where(eq(passkeys.credentialId, passkey.credentialId));
      await startSession(c, passkey.farmId, at);
      return c.json(ok);
    } catch {
      return apiError(c, 401, "passkey_rejected", "That passkey didn't work.");
    }
  });

  return auth;
}
