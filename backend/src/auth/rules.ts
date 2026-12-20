// Fixed values for sign-in, docs/tech/backend.md (BE-19 to BE-23). Change the doc before changing these.

export const PASSKEY_LABEL = "Peachy Acres farmer";
export const RP_NAME = "Peachy Acres";
export const CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = "pa_session";

export interface Site {
  rpID: string;
  origins: string[];
}

/** The live site. Passkeys are tied to this address for good (spec 002, decided 2026-12-18). */
export const LIVE_SITE: Site = {
  rpID: "peachyacres.2cgyzybd7r.workers.dev",
  origins: ["https://peachyacres.2cgyzybd7r.workers.dev"],
};

/** Local development: Vite on 5173 and wrangler dev on 8787. */
export const LOCAL_SITE: Site = {
  rpID: "localhost",
  origins: ["http://localhost:5173", "http://localhost:8787"],
};

/** Localhost passkeys are only accepted when the dev server turns them on. */
export function siteFor(allowLocalhost: string | undefined): Site {
  return allowLocalhost === "true" ? LOCAL_SITE : LIVE_SITE;
}
