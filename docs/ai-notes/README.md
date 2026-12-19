# AI notes

This is Claude's memory for the project. Claude does not use its own memory feature here,
so anything worth remembering lives in this folder, in git, where the user can read, edit,
and correct it.

**Read this folder at the start of every session. Update it often**, in the same commit as
the work it describes. If something took more than a few minutes to figure out, write it down.

## Files

| File | What goes in it |
| ---- | --------------- |
| [how-we-work.md](how-we-work.md) | Workflow, preferences, and working agreements |
| [decisions.md](decisions.md) | Choices we made and why, so we do not relitigate them |
| [issues-and-solutions.md](issues-and-solutions.md) | Tooling and environment problems, and what fixed them |
| [bugs.md](bugs.md) | Bugs in the game: cause, test, fix |
| [handoff.md](handoff.md) | Where the project stands right now and what to do next (**start here**) |
| [codebase-map.md](codebase-map.md) | Where the code lives and the patterns to copy |

Open problems that span sessions live in [`docs/issues/`](../issues/README.md).

## Rules

- Newest entries go at the top of each file, with a date.
- Be specific: exact error messages, versions, commands. Future sessions search for these.
- Notes describe what is true now. If something changes, fix or remove the old entry
  rather than leaving it to contradict the new one.
- Never put secrets, tokens, or personal data here.
