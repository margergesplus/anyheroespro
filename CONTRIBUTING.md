# Contributing to anyheroespro

Contributions in English and Arabic are welcome. Start with the [guides](docs/README.md) or [open an issue](https://github.com/margergesplus/anyheroespro/issues/new/choose). For a security concern, use the [private reporting process](SECURITY.md) instead.

## Before you change anything

1. Search existing issues. For a new editing workflow, describe the task, current workaround and expected result before building it.
2. Fork the repository and create a focused branch from `main`. Use **Node.js 22** to match [CI](.github/workflows/ci.yml).
3. Work with synthetic media and a disposable Premiere project. Never submit credentials, private project names, client footage, local preferences or unredacted logs. Keep `plugin/keys/` free of real keys.

## Where to work

| Area | Source and checks |
| --- | --- |
| Panel and Bridge | Edit [panel sources](plugin-src/). For Bridge changes, run `node scripts/build-bridge.mjs --sync` and review the generated [panel files](plugin/). Include the corresponding generated changes. |
| Captions and dialogue | Check the [editing doctrine](docs/EDITING_DOCTRINE.md) and [caption rules](docs/MASTER_CAPTION_RULESET.md). Include a small regression case with timing or mixed-language text. |
| Website | Edit [website](website/), run `node scripts/build-squarespace.mjs` and include the regenerated [embed](squarespace/). Check English, Arabic, narrow layouts and reduced motion. |
| Server | In [server](server/), run `npm install --no-audit --no-fund` and then `npm test`. |
| Documentation | Update the relevant [guide](docs/README.md), check local links and keep English and Arabic instructions consistent. |

## Check your work

From the repository root, run the relevant checks. These examples use Node's test runner; they do not prove an edit succeeded in Premiere.

```sh
node scripts/check-branding.mjs
node scripts/check-assets.mjs
node scripts/render-tool-guide.cjs --check
node --test scripts/test-bridge-ui.cjs scripts/test-chat-actions.cjs scripts/test-chat-cut.cjs
node --test scripts/test-caption-studio.cjs scripts/test-super-studio.cjs scripts/test-website.cjs
```

- **Editing changes:** exercise preview, cancellation and a changed selection. Preserve the working-copy and confirmation checks. If a result is uncertain, inspect the timeline before repeating the action.
- **UI changes:** keep the name **anyheroespro**. Check keyboard access, English and Arabic direction, compact panels and reduced motion. Attach only sanitized screenshots.
- **Evidence:** distinguish a simulation, a local file check, a Premiere read and a confirmed change. A searchable tool or preview is not proof of execution.

## Open a pull request

Use the [pull request template](.github/pull_request_template.md). Explain the user-visible change, tests and any missing coverage. For live Premiere checks, include the OS, Premiere build and panel version. If you couldn't test in Premiere, say so. Keep unrelated generated files and release archives out of the change.
