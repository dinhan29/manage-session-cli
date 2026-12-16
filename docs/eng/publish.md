# Publish to npm (the last step, not done yet)

Do this when you want others to install with `npm install -g manage-session-cli`.
Recommended: use it for a few days on your own machine (`npm link`) first. A published version cannot be fully removed, and a public package can be downloaded by anyone.

## Current state (checked 2026-12-13)

- `package.json` already has `bin: msc`, `files: ["dist"]`, `engines: node >=22.12`.
- `dist/index.js` has the `#!/usr/bin/env node` line.
- `npm pack --dry-run` gives a package of 12 files, 9.2 kB, containing only `dist/`, `README.md`, `package.json`.
- The name `manage-session-cli` was unused on npm when checked. **Re-check before publishing:** `npm view manage-session-cli`.
- The name `msc` belongs to another package, but we only use `msc` as the command name, not the package name.

## To do before publishing

| Task | Note |
|---|---|
| Add a `LICENSE` file | License not chosen yet (usually MIT). Needs the author's name |
| Add `license`, `author`, `repository`, `keywords`, `homepage` to `package.json` | Shown on the npm page |
| Add a `prepublishOnly` script: `npm run build && npm test` | Avoids publishing an unbuilt or failing version by mistake |
| README: add an install-from-npm section (`npm install -g manage-session-cli`) | README currently only explains cloning |
| README: add a clear warning for strangers | The tool deletes files in `~/.claude/`; it has backup, `--dry-run`, confirmation |
| Friendly error on an old Node | Node 18 currently fails with a confusing error instead of "needs Node >= 22.12" |
| Read the version from `package.json` | `--version` is hard-coded `0.0.1` in `src/index.ts` |
| Fill in `<repo-url>` in the README | Needs the GitHub repo to exist |
| Use it on a real machine for a few days (`npm link`) | Fix the bugs found before going public |
| Review which "later" items should be in the first version | Especially: more accurate detection of running sessions (affects delete safety) |

## Publish procedure

1. `nvm use 22`, `npm test`, `npm run build`.
2. `npm pack --dry-run`: check the file list is right.
3. Register on npmjs.com, enable two-factor authentication, `npm login`.
4. `npm publish`.
5. Try it as a real user, in an empty folder: `npx manage-session-cli --help`, or `npm install -g manage-session-cli` then `msc`.

## Releasing later versions

1. Change the code, `npm test`.
2. `npm version patch` (or `minor`/`major`): bumps the version in `package.json` and tags the version in commit history.
3. `npm publish`.

## Not checked yet

- Never installed from a `.tgz` file or from npm on a clean machine.
- Never run `npm publish` (needs an account).
