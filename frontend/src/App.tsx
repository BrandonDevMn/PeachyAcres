import { useEffect, useState } from "react";
import { getHealth } from "./api";

type Status = "checking" | "online" | "offline";

const STATUS_TEXT: Record<Status, string> = {
  checking: "Checking the farm gate...",
  online: "The farm is open!",
  offline: "The farm is closed. Try again soon.",
};

export default function App() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((h) => !cancelled && setStatus(h.db ? "online" : "offline"))
      .catch(() => !cancelled && setStatus("offline"));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-4xl font-bold text-amber-600">Peachy Acres</h1>
      <p role="status" className="text-stone-600">
        {STATUS_TEXT[status]}
      </p>
    </main>
  );
}
