import { itemIcon } from "../icons";

/** TOWNUI-3: opens the Bag with only what this person buys (BAG-11). */
export default function SellButton({ name, onSell }: { name: string; onSell?: () => void }) {
  return (
    <button type="button" onClick={onSell} className="flex min-h-11 min-w-11 w-full py-3 items-center justify-center gap-2 rounded-2xl bg-card font-semibold text-peach-600 shadow-sm ring-2 ring-peach-600 active:bg-peach-100">
      <img src={itemIcon("gold")} alt="" width={28} height={28} className="h-7 w-7" />
      Sell to {name.split(" ")[0]}
    </button>
  );
}
