import { type LayoutChoice, setLayoutChoice, useLayoutChoice } from "../frame";

const CHOICES: readonly { id: LayoutChoice; name: string; about: string }[] = [
  { id: "auto", name: "Auto", about: "Follows your screen: turn it and the game turns too." },
  { id: "vertical", name: "Vertical", about: "Always tall, made for a phone held upright." },
  { id: "horizontal", name: "Horizontal", about: "Always wide, made for iPads and computers." },
];

/** LAYOUT-3: which layout this phone uses, in Settings. */
export default function LayoutSetting() {
  const choice = useLayoutChoice();
  return (
    <fieldset aria-describedby="layout-line" className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-peach-100">
      <legend className="sr-only">Layout</legend>
      <span aria-hidden="true" className="font-bold">
        Layout
      </span>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-peach-100/60 p-1">
        {CHOICES.map(({ id, name }) => (
          <label key={id} className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl px-1 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-peach-600 ${choice === id ? "bg-peach-600 text-white" : "text-bark"}`}>
            <input type="radio" name="layout" value={id} checked={choice === id} onChange={() => setLayoutChoice(id)} className="sr-only" />
            {name}
          </label>
        ))}
      </div>
      <span id="layout-line" className="text-sm text-stone-600">
        {CHOICES.find((c) => c.id === choice)!.about}
      </span>
    </fieldset>
  );
}
