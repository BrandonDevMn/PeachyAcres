import { itemIcon } from "../icons";

/**
 * An item's picture on its patch. MAGICUI-5: an enchanted tool glows. The patch is a box of its own then, so the glow follows
 * the tool's shape and not the square.
 */
export default function ItemPicture({ id, size, glows = false, className }: { id: string; size: number; glows?: boolean; className: string }) {
  if (!glows) return <img src={itemIcon(id)} alt="" width={size} height={size} className={className} />;
  return (
    <span className={`block ${className}`}>
      <img src={itemIcon(id)} alt="" width={size} height={size} className="enchanted block h-full w-full" />
    </span>
  );
}
