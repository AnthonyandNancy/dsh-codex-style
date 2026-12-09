# Anthony Package Identity Implementation Plan

> Integration note: Commit `9f9f566` contains the package identity migration. This is the original implementation plan; merging this record does not publish a package or verify the release archives.

> **For agentic workers:** Use Superpowers `executing-plans` with `test-driven-development` to implement these steps in the isolated branch. Check off only verified steps.

**Goal:** Make the current DSH plugin and newly generated release archives use `anthony`, without requiring any npm publication.

**Architecture:** Use `@anthony/dsh-codex-style` as the manifest's active bundle identity, including its submodule paths; the original builder still embeds the manifest name. The existing Windows installer recognises the former scoped identity only as a compatible managed local installation. Its existing transactional link, profile, lock and rollback steps handle the change of name. The TGZ is generated locally by npm; the ZIP has the same file bytes at archive root.

**Tech Stack:** Node.js (20+), `node:test`, Git Bash, npm local packing, Windows PowerShell ZIP, DSH desktop profile.

## Global Constraints

- User confirmed complete active identity rename to `anthony` with a managed ZIP upgrade and rollback; no npm publishing or dependency on an npm release.
- Keep the current uncommitted `0.5.6` release work, version, new GitHub origin URL, slot IDs, component defaults, paths for local data, and the existing pack file list. Older releases and accurate historical links stay intact.
- The older scoped package may remain in historical text and in installer compatibility handling/tests. It must not be used as the active bundle, component, CSS, remote or archive identity.
- Do not adopt unsupported registry or unmanaged installs automatically. Test only disposable DSH profiles. Preserve unrelated drafts and commits; no push, publication, or rewriting old archives.

### Task 1: Establish base and protect the new identity with tests

**Files:** `scripts/test-install.mjs`, `scripts/test-client.mjs`.

- [ ] Create the external worktree `../worktrees/anthony-package-identity` from the checked-out branch, not `main`. Copy its exact Git diff for the existing release into the isolated index; save the baseline patch, tree ID and current checksums. Run `npm ci --offline --no-audit --no-fund`, `npm run build`, `npm test`; the build must match the copied release and the suite must have no failures. Record the local baseline tarball and file manifest.
- [ ] In the existing pack test, assert `packed.name === '@anthony/dsh-codex-style'` and `packed.filename === 'anthony-dsh-codex-style-' + manifest.version + '.tgz'`. Assert the shipped skin and package-lock root agree. Set the existing support-section test's bundle input to `{ name: '@anthony/dsh-codex-style' }` while leaving its GitHub and byline checks unchanged. Add a managed previous-identity fixture with and without a lock: previous `link:` dependency plus real symlink/junction, old and unrelated patch rows, saved disabled flags, old lock entry if applicable. Assert the new install replaces the old identity, and rollback restores original bytes and link. Add a registry fixture that expects refusal without writes.
- [ ] Run `node --test --test-name-pattern='anthony package identity|managed legacy scope|legacy registry scope|npm pack includes both|plugin support credits anthony' scripts/test-install.mjs scripts/test-client.mjs`. Check red on the old configured identity, not test infrastructure.

### Task 2: Switch active identity and migrate the managed local installation

**Files:** `package.json`, `package-lock.json`, `skin.json`, `cordis.patch.yml`, `src/style.css`, `src/skills.js`, `scripts/install.mjs`, `scripts/test-client.mjs`, `scripts/test-body-reasoning.mjs`, `scripts/test-body-work-steps.mjs`, `scripts/fixtures/body-markdown-fixture.mjs`, `scripts/test-image-annotations-integration.mjs`, `lib/client.js`, `README.md`, `CHANGELOG.md`.

- [ ] Replace exact active scoped package strings with `@anthony/dsh-codex-style` in manifests, CSS and test fixtures; the internal skills package uses the injected `PLUGIN_PACKAGE`. Keep component entry points and the repository name unchanged. Build `lib/client.js` via `npm run build`; only this generated file should differ against the copied release.
- [ ] Extend the existing installer candidate list to `[manifest.name, '@xinxing1708/dsh-codex-style', 'dsh-codex-style']`. Keep matching link/manifest, managed path and ambiguity guards. On a real identity migration, update exact old names on known optional-component override rows as well as the existing root row. Preserve IDs, disabled flags, comments, other rows, and unchanged rollback code.
- [ ] Change the current README installation and updates to the local Windows ZIP (`anthony-dsh-codex-style-0.5.6-windows.zip`) and explain that the former registry installation is not automatically migrated. Add a `0.5.6` changelog bullet without rewriting old release history.
- [ ] Run Task 1's tests green. Run the full test list from `package.json`, with installed rc.5 ASAR and existing Playwright/Chrome, using `node --test --test-concurrency=1 <unchanged npm test file list>` to avoid known browser timing flakes. Also run `git diff --check` and inspect all remaining former names.

### Task 3: Verify and deliver both local archives

- [ ] Run `npm pack --dry-run --ignore-scripts --json` and compare sorted paths/modes with the original release. Run `npm pack --ignore-scripts --pack-destination <audit>/after`. Extract and check the new manifest and loader identity.
- [ ] Create `anthony-dsh-codex-style-0.5.6-windows.zip` from the extracted TGZ root with PowerShell `Compress-Archive`. Use `Expand-Archive` and `diff -rq` to compare its contents to the TGZ, and `unzip -tq` to test the ZIP.
- [ ] Run old then new extracted installers with fixed temporary DSH homes for unlocked and locked profiles. Confirm link/dependency/name change, same component preferences, and successful rollback to the old package; confirm both profile backups are restored byte-for-byte.
- [ ] If the source checkout's base and existing release patch still match, apply only the verified incremental diff and place the new files in its `dist/`. Append their SHA-256 entries while retaining legacy entries and archives. Re-run checksum validation and verify that no unrelated draft changed. Otherwise retain the isolated implementation and report why it was not applied to the source checkout.
