import { describe, expect, it, vi } from "vitest";
import { getHealth } from "../src/api";

describe("getHealth", () => {
  it("returns the parsed health response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true, db: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getHealth()).resolves.toEqual({ ok: true, db: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/health", expect.anything());
  });

  it("throws when the server answers with an error status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));

    await expect(getHealth()).rejects.toThrow("Health check failed: 500");
  });
});
