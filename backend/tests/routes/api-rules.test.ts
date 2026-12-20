import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// docs/tech/backend.md, the API shape (BE-1 to BE-5).

const app = createApp(() => NOW);

const OLD = [
  ["GET", "/api/health"],
  ["GET", "/api/version"],
  ["GET", "/api/auth/me"],
  ["POST", "/api/auth/register/options"],
  ["POST", "/api/auth/login/options"],
  ["GET", "/api/character"],
  ["POST", "/api/character/name"],
  ["GET", "/api/farm"],
  ["POST", "/api/farm/name"],
  ["GET", "/api/inventory"],
  ["DELETE", "/api/account"],
] as const;

const NEW_SIGNED_IN = [
  ["GET", "/api/v1/me"],
  ["GET", "/api/v1/me/character"],
  ["GET", "/api/v1/me/character/name-suggestion"],
  ["GET", "/api/v1/me/farm"],
  ["GET", "/api/v1/me/farm/name-suggestion"],
  ["GET", "/api/v1/me/inventory"],
] as const;

describe("BE-1, BE-2: everything lives under /api/v1, the player's things under /me", () => {
  it.each(OLD)("the old %s %s is gone (404, error shape)", async (method, path) => {
    const res = await call(app, method, path, await signedInFarm());
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
  });

  it.each(NEW_SIGNED_IN)("%s %s answers 200 when signed in", async (method, path) => {
    expect((await call(app, method, path, await signedInFarm())).status).toBe(200);
  });

  it("health, version and the passkey option endpoints need no session", async () => {
    for (const [method, path] of [
      ["GET", "/api/v1/health"],
      ["GET", "/api/v1/version"],
      ["POST", "/api/v1/auth/register/options"],
      ["POST", "/api/v1/auth/login/options"],
    ] as const) {
      expect((await call(app, method, path)).status, path).toBe(200);
    }
  });
});

describe("BE-3: created is 201, deleted is 204 with no body", () => {
  it("making a character answers 201; deleting the account answers 204", async () => {
    const cookie = await signedInFarm();
    const made = await call(app, "POST", "/api/v1/me/character", cookie, { userName: "Statuscheck7", iconId: "fox" });
    expect(made.status).toBe(201);
    const gone = await call(app, "DELETE", "/api/v1/me", cookie);
    expect(gone.status).toBe(204);
    expect(await gone.text()).toBe("");
  });
});

describe("BE-4: one error shape", () => {
  it.each([...NEW_SIGNED_IN, ["DELETE", "/api/v1/me"], ["POST", "/api/v1/me/character"]] as const)(
    "%s %s without a session: 401 not_signed_in",
    async (method, path) => {
      const res = await call(app, method, path);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: { code: "not_signed_in", message: "Not signed in" } });
    },
  );

  it("bad input says which code", async () => {
    const cookie = await signedInFarm();
    const codeOf = async (body: unknown) =>
      ((await (await call(app, "POST", "/api/v1/me/character", cookie, body)).json()) as { error: { code: string } }).error.code;
    expect(await codeOf("not json")).toBe("bad_request");
    expect(await codeOf({ userName: "No", iconId: "fox" })).toBe("invalid_name"); // docs/design/player.md: too short
    expect(await codeOf({ userName: "SunnyPeach42", iconId: "dragon" })).toBe("invalid_icon");
    const passkey = (await (await call(app, "POST", "/api/v1/auth/login/verify", undefined, "nope")).json()) as {
      error: { code: string };
    };
    expect(passkey.error.code).toBe("passkey_rejected");
  });
});

describe("BE-5: nothing is cached", () => {
  it("every answer under /api has Cache-Control: no-store, errors included", async () => {
    const cookie = await signedInFarm();
    for (const res of [
      await call(app, "GET", "/api/v1/health"),
      await call(app, "GET", "/api/v1/version"),
      await call(app, "GET", "/api/v1/me", cookie),
      await call(app, "GET", "/api/v1/me"),
      await call(app, "GET", "/api/v1/nope"),
      await call(app, "GET", "/api/inventory"),
    ]) {
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });
});
