# Releasing to npm

Users install with `npm install -g manage-session-cli` (or `npx manage-session-cli`). A published version cannot be fully removed, and a public package can be downloaded by anyone.

## Ready (checked 2026-12-17)

- `package.json`: `bin: msc` pointing at `dist/bin.js`, `license: MIT`, `author`, `keywords`, `engines: node >=22.12`, `files: [dist, README.vi.md]`.
- `LICENSE` (MIT).
- `src/bin.ts` checks the Node version before loading the app, so an old Node prints "needs Node >= 22.12" instead of a confusing error.
- `--version` is read from `package.json`.
- `prepublishOnly`: `typecheck`, `test`, `build`; a failure blocks publishing.
- Tried: `npm pack`, install from the `.tgz` into an empty folder, run `msc --version`, `--help`, `projects` on fake data.
- The name `manage-session-cli` was unused on npm when checked. **Re-check before publishing:** `npm view manage-session-cli`.
- The name `msc` belongs to another package, but we only use `msc` as the command name, not the package name.

## Only the project owner can do

| Task | Note |
|---|---|
| Create the GitHub repo and push | Then add `repository`, `homepage`, `bugs` to `package.json` and fill in `<repo-url>` in the README |
| npmjs.com account, enable 2FA, `npm login` | Required to publish |
| Use it on a real machine for a few days (`npm link`) | Fix the bugs found before going public |

## Publish procedure

1. `npm test` (Node 22.12+), `npm run build`.
2. `npm pack --dry-run`: check the file list is right.
3. `npm login`, then `npm publish` (`prepublishOnly` runs typecheck, test, build).
4. Try it like a real user, in an empty folder: `npx manage-session-cli --help`, or `npm install -g manage-session-cli` then `msc`.
5. Create a GitHub Release: `git tag v0.1.0 && git push --tags`, attach the `.tgz` from `npm pack`.

## Releasing later versions

1. Change code, `npm test`.
2. `npm version patch` (or `minor`/`major`): bumps the version and creates a git tag.
3. `npm publish`, then `git push --follow-tags`.
