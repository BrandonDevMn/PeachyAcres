import type { InventoryItem } from "@shared/items";
import type { PlotsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buyPlot, getPlots } from "../api";
import { plotStatus } from "../home";
import { fieldIcon, itemIcon } from "../icons";
import ConfirmDialog from "./ConfirmDialog";
import MenuItemRow from "./MenuItemRow";
import type { Toast } from "./Toasts";

// Plots, docs/specs/044-plots.md: your plots with a short status each, then a row to buy the next
// one (a confirm first). The server decides prices and whether you can pay.

const gold = (n: number) => `${n.toLocaleString("en-US")} Gold`;

export default function PlotsScreen({
  gold: have,
  onOpen,
  onItems,
  onOffline,
  onToast,
}: {
  /** Gold in the Bag, if known: under the price, the buy row greys out. */
  gold: number | null;
  onOpen: (plot: number) => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
}) {
  const [list, setList] = useState<PlotsResponse | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = () =>
    getPlots()
      .then(setList)
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!list) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Walking out to the fields…
      </p>
    );
  }

  const next = list.plots.length + 1;
  const short = have !== null && have < list.nextPrice;

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await buyPlot(next);
      if (answer.kind === "bought") {
        const { items, ...plots } = answer.answer;
        setList(plots);
        setMessage(null);
        onItems?.(items);
        onToast?.({ icon: itemIcon("gold"), text: `−${gold(list.nextPrice)}` });
      } else {
        setMessage(answer.message);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <>
      <ul aria-label="Your plots" className="flex flex-col gap-3">
        {list.plots.map((p) => (
          <li key={p.plot}>
            <MenuItemRow iconSrc={fieldIcon("soil")} name={`Plot ${p.plot}`} description={plotStatus(p)} onClick={() => onOpen(p.plot)} />
          </li>
        ))}
      </ul>
      <ul aria-label="Buy land" className="mt-3 flex flex-col gap-3">
        <li>
          <MenuItemRow
            iconSrc={fieldIcon("sprout")}
            name={`Buy Plot ${next}`}
            description={short ? `You need ${gold(list.nextPrice)}` : gold(list.nextPrice)}
            disabled={short || busy}
            onClick={() => setAsking(true)}
          />
        </li>
      </ul>
      {message && (
        <p role="status" className="mt-3 text-center font-semibold text-peach-600">
          {message}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          tone="normal"
          title={`Buy Plot ${next}?`}
          text={`Buy Plot ${next} for ${gold(list.nextPrice)}?`}
          confirmLabel="Buy"
          cancelLabel="Not now"
          onConfirm={() => {
            setAsking(false);
            void buy();
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}
