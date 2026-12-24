// A tiny in-memory stand-in for the browser's CacheStorage, keyed by URL string.

type Key = string | Request;
const keyOf = (k: Key) => (typeof k === "string" ? k : k.url);

export interface FakeCache {
  match(key: Key): Promise<Response | undefined>;
  put(key: Key, res: Response): Promise<void>;
  delete(key: Key): Promise<boolean>;
  entries: Map<string, Response>;
}

export function makeCaches() {
  const stores = new Map<string, FakeCache>();

  const open = async (name: string): Promise<FakeCache> => {
    let cache = stores.get(name);
    if (!cache) {
      const entries = new Map<string, Response>();
      cache = {
        entries,
        match: async (key) => entries.get(keyOf(key))?.clone(),
        delete: async (key) => entries.delete(keyOf(key)),
        put: async (key, res) => {
          entries.set(keyOf(key), res);
        },
      };
      stores.set(name, cache);
    }
    return cache;
  };

  return {
    stores,
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
}

/** A navigation request. The Request constructor refuses mode "navigate", so patch it on. */
export function navRequest(url: string): Request {
  const req = new Request(url);
  Object.defineProperty(req, "mode", { value: "navigate" });
  return req;
}
