import { FISH } from "@shared/fish";
import { balance } from "@shared/balance";
import { peachies } from "@shared/money";
import { NAME_MAX, NAME_MIN } from "@shared/names";
import { CATEGORY_NAME } from "../itemInfo";
import { COAT_NAME } from "../dogs";
import { PAGES, type Page } from "../menus";
import { type Part, type WikiPage, num } from "./text";

// Pages for the animals and for the player's own pages, docs/design/library.md (LIB-6).

const B = balance;

/** ANIMAL-5, DOG-3. */
const NAMES = `A new one comes with a name. Tap them on their page to rename them, as often as you like: ${NAME_MIN} to ${NAME_MAX} characters, and two can share a name.`;
const MOVING = "Tap one, then Move, to put them in another home of the same kind with room. It's free, and they stay fed and done for the day as they were.";
const KEPT = "They aren't in your Bag, can't be sold, and never leave or fall ill. Forget to feed them and they only have nothing to give that day.";

const animal = (id: string, title: string, about: string, icon: string, facts: WikiPage["facts"], parts: Part[]): WikiPage => ({ id: `animal:${id}`, section: "items", group: CATEGORY_NAME.animals, title, about, icon, facts, parts });

export const ANIMAL_PAGES: readonly WikiPage[] = [
  animal("cow", "Cow", "Gives Milk once a day", "/icons/animal-cow.png", [
    { label: "Costs", value: `${peachies(B.animals.cowPrice)}, from [[person:daisy]]` },
    { label: "Lives in", value: "[[place:barns]]" },
    { label: "Gives", value: "[[item:milk]]" },
    { label: "Milking costs", value: `${B.skills.toolEnergy.wooden} to ${B.skills.toolEnergy.necronium} energy` },
  ], [{ lines: ["Feed her tonight and she can give Milk tomorrow. [[how:animals]] has the roll."] }, { title: "Names and moving", lines: [NAMES, MOVING] }, { lines: [KEPT] }]),
  animal("chicken", "Chicken", "Lays an Egg once a day", "/icons/animal-chicken.png", [
    { label: "Costs", value: `${peachies(B.animals.chickenPrice)}, from [[person:daisy]]` },
    { label: "Lives in", value: "[[place:coops]]" },
    { label: "Gives", value: "[[item:egg]]" },
    { label: "Gathering costs", value: `${B.skills.toolEnergy.wooden} to ${B.skills.toolEnergy.necronium} energy` },
  ], [{ lines: ["Feed her tonight and she can lay an Egg for tomorrow. [[how:animals]] has the roll. Gathering eggs takes a [[item:milk-pail|Milk pail]] too."] }, { title: "Names and moving", lines: [NAMES, MOVING] }, { lines: [KEPT] }]),
  animal("cavalier", "Cavalier", "Goes on an adventure once a day", "/icons/animal-cavalier.png", [
    { label: "Costs", value: `${peachies(B.animals.cavalierPrice)}, from [[person:daisy]]` },
    { label: "Lives in", value: "[[place:dogs]]" },
    { label: "Coats", value: `${COAT_NAME.blenheim}, or ${COAT_NAME["black-tan"]}` },
    { label: "Can find", value: "[[item:oak-wood]], [[item:stone]] or [[item:trout]]" },
    { label: "An adventure costs", value: `${B.skills.toolEnergy.wooden} to ${B.skills.toolEnergy.necronium} energy` },
  ], [{ lines: ["You pick the coat when you buy one. It's only for looks: both find the same things.", "Feed them tonight and they can find something tomorrow. [[how:dogs]] has the rolls."] }, { title: "Names", lines: [NAMES] }, { lines: [KEPT] }]),
];

const own = (page: Page, under: string, about: string, parts: Part[], icon = PAGES[page].iconSrc): WikiPage => ({
  id: `place:${page === "empty-launcher" ? "todos" : page}`,
  section: "places",
  group: "Your own pages",
  title: PAGES[page].name,
  about,
  icon,
  facts: [{ label: "Find it in", value: `The Crossroads, under ${under}` }],
  parts,
});

export const OWN_PAGES: readonly WikiPage[] = [
  own("empty-launcher", "You", "What there is to do now", [
    {
      lines: [
        "The game opens here. Each row is something worth doing, with what it costs and a button. Only what you can do shows up.",
        "Filling troughs, milking, gathering eggs, emptying smelters, creameries and alchemy stands, sending dogs and watering are done right there, for as many as your energy, Feed and tool can cover. Planting, loading, jobs, fishing, mining and foraging open their page.",
      ],
    },
    { title: "Handle all", lines: ["Does every one-tap row, once each, in the order they're listed: troughs first, so tomorrow's milk and eggs are safe before your energy runs low. It skips what it can't do."] },
    { title: "Time to sleep", lines: [`With less than ${B.todos.sleepBelow} energy the only row is Sleep. Some things cost less than that, and [[how:cooking|food]] can keep you going, so you don't have to.`] },
  ]),
  own("fishe-dex", "You", "Every fish, filled in as you find them", [
    {
      lines: [
        `All ${FISH.length} fish, each with its own number. One you've had shows its picture and name. One you haven't is a dark shape, with its rarity and when it's in the pond as hints.`,
        "All, Missing and In the pond now choose which ones you see. Tap a fish to open it, and use the arrows to go to the next.",
        "[[how:fishing]] says what fills it in.",
      ],
    },
  ]),
  own("profile", "You", "Your name, skills, avatar and clothes", [{ lines: ["Your own level and how many skill levels the next one takes, then each skill's level and XP. [[how:skills]] explains them.", "The pencil changes your name: see [[how:farmers]]."] }, { title: "Avatar", lines: ["Your farmer: skin, eyes, hair and beard, and their colors. It's all free, and you can change it as often as you like. Tap Save when you're done.", "Everyone sees it, wherever there was a picture of you. Your farmer does the fishing, mining, chopping and fighting too, and visits the shops."] }, { title: "Wardrobe", lines: ["The hats, shirts, pants, shoes, glasses and scarves in your Bag. Tap one to try it on, then Save.", "Show armor, under Shirts, puts the armor you're using on your farmer. Hiding it doesn't take it off: it protects you just the same."] }]),
  own("relationships", "You", "Your hearts with everyone", [{ lines: [`The ten townspeople who post jobs, each with your hearts out of ${B.jobs.maxHearts}. You earn them with [[how:jobs|jobs]].`] }]),
  own("mailbox", "Your farm", "Letters, medals and gifts", [{ lines: ["Gifts from your [[how:guilds|guildmates]] come here. Open one and tap Take to put it in your Bag. It waits until you do.", "[[person:bonnie]] writes when you win a [[item:medals|medal]]. Open the letter and tap Take to put the medal in your Bag. The letter goes once you do, and waits until then.", "Nothing tells you a letter has come, so look on a Monday, and when a friend says they sent something."] }]),
  own("calendar", "Your farm", "This season's days, and what's coming", [
    {
      lines: [
        `The season's ${num(B.time.daysPerMonth)} days, with today filled in. It marks the day each seed may give its first fruit, the last day of each [[how:jobs|job]], and which season is next. Under it, Coming up lists them all, soonest first.`,
        "A seed's day counts on you watering it every day, today included. Each day you miss moves it back a day. See [[how:farming]].",
        "The [[how:blessings|monthly blessings]] aren't on it: they follow the real calendar.",
      ],
    },
  ]),
];
