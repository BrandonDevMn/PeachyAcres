import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";

function mockFetch(impl: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(impl));
}

describe("App", () => {
  it("shows the game title", () => {
    mockFetch(() => new Promise(() => {})); // never resolves
    render(<App />);
    expect(screen.getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
  });

  it("shows a checking message while waiting for the server", () => {
    mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking the farm gate...");
  });

  it("says the farm is open when the server and database are healthy", async () => {
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(await screen.findByText("The farm is open!")).toBeInTheDocument();
  });

  it("says the farm is closed when the database is down", async () => {
    mockFetch(async () => Response.json({ ok: true, db: false }));
    render(<App />);
    expect(await screen.findByText("The farm is closed. Try again soon.")).toBeInTheDocument();
  });

  it("says the farm is closed when the request fails", async () => {
    mockFetch(async () => {
      throw new Error("network down");
    });
    render(<App />);
    expect(await screen.findByText("The farm is closed. Try again soon.")).toBeInTheDocument();
  });

  it("ignores a response that arrives after unmounting", async () => {
    let resolve!: (r: Response) => void;
    mockFetch(() => new Promise<Response>((r) => (resolve = r)));
    const { unmount } = render(<App />);
    unmount();
    resolve(Response.json({ ok: true, db: true }));
    await Promise.resolve();
    expect(screen.queryByText("The farm is open!")).not.toBeInTheDocument();
  });

  it("ignores a failure that arrives after unmounting", async () => {
    let reject!: (e: Error) => void;
    mockFetch(() => new Promise<Response>((_, rej) => (reject = rej)));
    const { unmount } = render(<App />);
    unmount();
    reject(new Error("late failure"));
    await Promise.resolve();
    expect(screen.queryByText("The farm is closed. Try again soon.")).not.toBeInTheDocument();
  });
});
