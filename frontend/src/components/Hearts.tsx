import { balance } from "@shared/balance";
import { gameIcon } from "../icons";

/** A row of hearts, filled and empty (docs/design/news-board.md, NEWS-7). */
export default function Hearts({ count }: { count: number }) {
  const max = balance.jobs.maxHearts;
  return (
    <span role="img" aria-label={`${count} of ${max} hearts`} className="flex gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <img key={i} src={gameIcon(i < count ? "heart-full" : "heart-empty")} alt="" width={20} height={20} className="h-5 w-5" />
      ))}
    </span>
  );
}
