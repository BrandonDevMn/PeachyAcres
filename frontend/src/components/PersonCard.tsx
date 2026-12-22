import { type PersonIcon, personIcon } from "../icons";

/** A town page's person, docs/ux/town-screens.md TOWNUI-2: portrait, full name, what they do, and their speech bubble. */
export default function PersonCard({ portrait, name, line, says, testId }: { portrait: PersonIcon; name: string; line: string; says: string; testId: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <img src={personIcon(portrait)} alt={name} width={112} height={112} className="h-28 w-28 shrink-0 rounded-2xl bg-peach-100" />
        <div className="min-w-0">
          <p className="font-rounded text-xl font-bold">{name}</p>
          <p className="text-sm text-bark/80">{line}</p>
        </div>
      </div>
      <p data-testid={testId} aria-live="polite" className="relative rounded-2xl bg-peach-100 p-3 font-semibold">
        <span aria-hidden="true" className="absolute -top-1.5 left-12 h-3 w-3 rotate-45 bg-peach-100" />
        {says}
      </p>
    </div>
  );
}
