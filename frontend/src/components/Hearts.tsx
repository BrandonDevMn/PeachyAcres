import { balance } from "@shared/balance";
import { gameIcon } from "../icons";

const QUARTERS = ["", "¼", "½", "¾"];
/** NEWS-6: "¼", "2", "2½". */
export function heartsText(count: number): string {
  const whole = Math.floor(count);
  const part = QUARTERS[Math.round((count - whole) * 4)] ?? "";
  return whole > 0 || !part ? `${whole}${part}` : part;
}

/** The heart picture's own left edge and width, in percent: a quarter is a quarter of the heart, not of its square. */
const EDGE = 6.25;
const WIDTH = 87.5;

/** A row of hearts, filled, part filled from the left, and empty (docs/design/news-board.md, NEWS-7). */
export default function Hearts({ count }: { count: number }) {
  const max = balance.jobs.maxHearts;
  return (
    <span role="img" aria-label={`${heartsText(count)} of ${max} hearts`} className="flex gap-0.5">
      {Array.from({ length: max }, (_, i) => {
        const fill = Math.min(1, Math.max(0, count - i));
        return (
          <span key={i} className="relative h-5 w-5">
            <img src={gameIcon(fill === 1 ? "heart-full" : "heart-empty")} alt="" width={20} height={20} className="h-5 w-5" />
            {fill > 0 && fill < 1 && (
              <img
                src={gameIcon("heart-full")}
                alt=""
                data-fill={fill}
                width={20}
                height={20}
                style={{ clipPath: `inset(0 ${100 - EDGE - WIDTH * fill}% 0 0)` }}
                className="absolute inset-0 h-5 w-5"
              />
            )}
          </span>
        );
      })}
    </span>
  );
}
