# Premiere Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Control the local Premiere connector and explore the full catalog from any existing panel tab.

**Architecture:** Separate the licensed upstream CEP connector from the panel with a scoped lifecycle adapter. Use a packaged, versioned metadata index for discovery even when Premiere is disconnected; authorized tools execute via the MCP server, not a new web endpoint.

**Tech Stack:** CEP, CSInterface, native HTML/CSS, JavaScript, Node tests, premiere-pro-mcp 1.32.0.

**Spec:** [Approved direction](../specs/2026-12-16-premiere-bridge-design.md)

## Global Constraints

Five tabs only. No user keys, personal paths, private footage or logs in Git. Preserve existing bridge checks and user stop. No edit on a real timeline during testing. No broad regeneration from a changing external source.

## Review Focus

- A second connector must not compete for commands.
- An unavailable host must not show a green connection.
- A saved stop must survive reopening.
- A narrow Arabic layout must keep Keys and Bridge usable.
- Catalog discovery must not grant tool authority or imply live availability.

### Task 1: Local connector and catalog

**Files:** `plugin-src/bridge/`, `scripts/build-bridge.mjs`, `scripts/test-bridge.cjs`, `scripts/port-from-source.mjs`.

**Interfaces:** `start()`, `stop()`, `reconnect()`, `diagnose()`, `snapshot()` return or resolve status snapshots. Catalog rows: `name`, `status`, `backend`, `group`, `description`, `minimumPremiereVersion`, `authority`.

- [ ] Run failing `node --test scripts/test-bridge.cjs` assertions for duplicate start, offline host, saved stop, and unique catalog entries by support level (391/1/60/1).
- [ ] Bundle the upstream MIT notices and required connector files only. Use the configured private directory, validated by upstream, never a public channel. Isolate its globals. Expose local context through a fixed read-only host query. Keep status and logs bounded, with no command contents.
- [ ] Generate metadata from the installed version, excluding user config. Make both incremental and full builds include these files. Run tests and inspect the scoped diff before committing.

### Task 2: Panel and handoff

**Files:** `plugin-src/index.template.html`, `plugin-src/css/bridge.css`, `plugin-src/js/bridge-center.js`, `plugin-src/main-overrides.js`, `plugin/` generated mirrors.

**Interfaces:** consume the connector snapshot and catalog above; share selected Master preset fields locally, with no secrets and no success claim without a receipt.

- [ ] Add red tests for five tabs, keyboard focus return, Arabic/English search, filtering, and no automatic command when selecting a tool.
- [ ] Add a compact Bridge control next to Keys and an accessible bilingual center with lifecycle controls, diagnostic state, counters, log and paginated catalog. Expose details and a copyable assistant handoff. Keep tools subject to client authority.
- [ ] Check both directions at 320 and 420 px, error and empty states; verify integration tests and review the scoped diff before committing.

### Task 3: Delivery

**Files:** `README.md`, `docs/USER_GUIDE.md`, `docs/USER_GUIDE.ar.md`, `.github/workflows/ci.yml`.

- [ ] Document local activation, prerequisites, compatibility, troubleshooting and boundaries. Run bridge tests in CI.
- [ ] Run `node --test scripts/test-*.cjs`, `node scripts/check-branding.mjs`, `node scripts/check-sound-library.cjs plugin`, JS syntax and server tests. Require zero failures and no missing media.
- [ ] Check changed files against installed copies before updating the panel only, preserving keys and custom files. Run `verify_premiere_connection` with CEP read-only; distinguish unavailable host from verified success.
- [ ] Review all changed paths and staged content for private data and unintended changes. Publish scoped commits to the existing GitHub repository and verify the remote head and CI.
