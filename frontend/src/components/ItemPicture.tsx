import type { RuneId } from "@shared/magic";
import { glowOf } from "../enchanted";
import { itemIcon } from "../icons";

/**
 * An item's picture on its patch. MAGICUI-5: an enchanted tool glows in its rune's color. The patch is a box of its own then, so the glow follows
 * the tool's shape and not the square.
 */
export default function ItemPicture({ id, size, glows, className }: { id: string; size: number; glows?: RuneId | null; className: string }) {
  if (!glows) return <img src={itemIcon(id)} alt="" width={size} height={size} className={className} />;
  return (
    <span className={`block ${className}`}>
      <img src={itemIcon(id)} alt="" width={size} height={size} className={`${glowOf(glows)} block h-full w-full`} />
    </span>
  );
}
