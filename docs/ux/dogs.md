# Kennels

Rule prefix: `DOGUI` · Code: `frontend/src/components/DogScreens.tsx` · Game rules:
[design/dogs.md](../design/dogs.md) · Shared farm layout: [farm.md](farm.md)

## Rules

- **DOGUI-1** The page is titled Kennels above a 120-point, artwork-only detailed pixel-art banner showing a
  farmer playing with the dogs. The farmer may differ from farmers in other banners.
- **DOGUI-2** The first farm-wide action is “Send all dogs on adventures”. Its label shows the number
  of ready dogs it can send and total energy (“Send all · 3 of 5 dogs · 15 energy”). It remains visible and is disabled with the reason inside its
  label when there are no ready dogs, no Milk pail (DOG-8), none in use, or not enough energy for one dog.
  With no pail the page also says so, with "Visit Daisy".
- **DOGUI-3** It sends as many as energy and the pail cover (DOG-5). It requires confirmation naming the
  dog count and total energy, and how many of those weren't fed and won't find anything.
- **DOGUI-4** Every kennel is fully expanded in numeric order. Its card shows “Kennel N”, its spots in a
  two-column grid (a dog, or “Open spot”) and its trough. Tapping a dog opens its Adventure and Rename
  sheet; the farm-wide action does not replace individual controls.
- **DOGUI-5** Adventure results update every kennel, energy and Bag together. The result area names each
  dog and its outcome; one concise toast summarizes finds without discarding the individual lines.
- **DOGUI-6** “Visit Daisy to buy a dog” is the final control after all kennels. It opens Daisy’s shop.
  If no spot is open, Daisy owns the explanation and route to Walter; the Dogs page does not
  sell or place an animal directly.
- **DOGUI-7** With no kennels, the title, banner, disabled action and “No kennels yet.” line
  still appear, followed by the Daisy control.
- **DOGUI-9** Each dog's card says “Fed · ready for an adventure”, “Not fed last night” or “Back from today's
  adventure”. Under a kennel's dogs is its one trough, with its picture: “Fill”, or “Full” and not
  tappable. Fill is also greyed out without enough Feed or energy, or with no dogs in the kennel (“No
  dogs live here yet”). A line under the kennels gives the cost, says it feeds every dog in the kennel,
  and gives the real chance, as ANIMAL-13 does.
- **DOGUI-10** The second farm-wide action is “Fill all troughs”. It asks first, fills as many empty
  troughs as Feed and energy cover (only kennels with a dog, DOG-9), and says why when it can't, like ANIMALUI-4.
- **DOGUI-8** The banner is decorative. Dog names, readiness, costs, disabled reasons and adventure
  results remain textual and accessible without the artwork.

## Ideas / not now

- No farm-page control for building kennels; Walter remains the builder.
