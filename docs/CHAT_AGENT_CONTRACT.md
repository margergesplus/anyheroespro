# anyheroes Chat Pro v2: Bebo-equivalent agent (contract)

Goal: the same behaviour as the Bebo Cut Pro Lab chat (native LLM function calling, multi-round tool loop, all tools reachable, persistent conversations with sessions and rolling summary, live activity), in the anyheroes Chat Pro design, without Bebo's license-bypass code or hardcoded paths.

## Engine (owner: engine agent): plugin-src/bridge/
- `chat-tools.cjs`: registry with `registerTool(spec)`, `listTools()`, `getOpenAITools()`, `resolveToolIdFromOpenAIName(name)`, and `execute(toolId, args, {opId, targetSequenceId, signal, confirm})`.
  - Envelope: `{ok, toolId, status, verification, result|error, errorCode}`.
  - Status taxonomy: Proposed Plan | Applied Edit | Verified Edit | Needs Review | Failed / Unsupported.
  - Seed tools:
    - every existing chat-actions read and operation (reuse their preflight/verify);
    - meta-tools `premiere.search_tools({query, limit})`, `premiere.call_tool({toolName, arguments, reason})`, `premiere.read_resource({uri})`, `premiere.batch({steps[]})` over the existing Core transport session (all 453 Core + 11 Studio tools from bridge/catalog.json + montage-map.json, schemas from tools/list);
    - `montage.open_mode({modeId})` (navigates the native studio);
    - `captions.status`, `timeline.summary`.
- Gates inside `execute()` (not prompt-only):
  - Read-only tools (annotations.readOnlyHint or catalog authority `inspect`): auto-run.
  - Mutating tools: the first mutation in a chat session on a non-working-copy auto-duplicates the active sequence (working copy), then edits apply to the copy under `AnyheroesproSharedState.withTimelineLock`, with `assertSequenceUnchanged`, re-read and verify. Each result is reported truthfully.
  - Catastrophic tools: close_project, delete_sequence, close_sequence, delete_bin, delete_project_item(s), delete_track, delete_preview_files, consolidate_*. Each needs an explicit UI confirmation ticket: return `status:'Proposed Plan'` with `ticket`.
  - Hard-blocked unless the user enables "Advanced": execute_extendscript, evaluate_expression, filesystem/encode/export-to-path, call_extension_action.
  - `fullEditingAccess` false means every mutation returns Proposed Plan.
  - Pending host recovery (HOST_RECOVERY_REQUIRED) blocks mutations and emits `anyheroes:recovery`.
- `chat-agent.cjs`: `runTurn({chatId, userText, history, summary, context, model, engine, lang, onActivity, signal}) → {reply, toolEvents[], status, pendingTicket?}`.
  - OpenAI message format.
  - System block: identity, truthful status rules, untrusted transcript wrapping, active sequence JSON, caption preview ≤6000 chars, timeline-map stages, tool list.
  - Loop: maxRounds 10. Break on no tool calls, cancel, sequence change, or pending ticket.
  - Track lockedSeqId through `newSequenceId`.
  - Round-0 safety net: Egyptian/English imperative with no tool call → retry once with tool_choice:'required'.
- Provider with tools (in plugin-src/js/anyheroes-chat-service.js, via deps):
  - fal: POST https://fal.run/openrouter/router/openai/v1/chat/completions with tools/tool_calls passthrough, `Authorization: Key` from the keystore; models from chat-director.models.
  - Vertex: OpenAI→Gemini functionDeclarations translation (sanitizeVertexSchema, thoughtSignature preserved).
  - No silent provider failover.
  - Cost guard per round if present.
- `chat-store.cjs`: `~/.anyheroespro/chats/<uuid>.json`.
  - Schema `{id, title, messages[{id, role, content, timestamp, toolEvents?[{toolId, status, ok, errorCode}]}], createdAt, updatedAt, sortOrder, contextSummary?, contextSummaryMessageCount?, sequenceId?}`.
  - API: `list()`, `create(title?)`, `load(id)`, `append(id, msg)`, `rename(id, title)`, `remove(id)`, `setSummary(id, s, n)`.
  - Atomic tmp+rename writes with a per-id generation guard.
  - Never persist keys or paths; scrub with director.isPrivate.
  - Title = first sentence ≤60 chars. Rolling summary when `len>=6 && len-count>=6` (background LLM call).
  - History sent = summary + last 8 messages.
- Service API exposed to the UI as `window.AnyheroesChatService`:
  - `ask(text, {chatId, model, lang, onActivity, onEvent})` → `{chatId, reply, toolEvents, status, ticket?}`
  - `confirm(ticketId)`, `cancel()`
  - `chats.{list, create, load, rename, remove}`
  - `models()`, `list(query, page)` (tool catalogue, unchanged), `refresh()`, `provider()`
- Activity: `js/anyheroes-chat-activity.js` = port of bebo-chat-activity.js (global `AnyheroesChatActivity`). Phases: thinking, timeline, model, tool, step_done, done, error.

## UI (owner: UI agent): chat.html, js/anyheroes-chat-pro.js, css/anyheroes-chat-pro.css
- Sessions drawer: new chat, list sorted by recent, rename, delete with confirm, resume (renders stored messages).
- Activity lane: live phase lines and per-tool step chips with status colours from the taxonomy.
- Assistant markdown rendering via textContent only (no innerHTML from the model).
- Tool event cards: toolId, status, short result.
- Confirmation card only for catastrophic tickets.
- Toggles: "Advanced tools" (off by default); Text AI is required for the agent. A local-only mode keeps the old commands.
- Keep the anyheroes design, AR/EN, the brand icon beside the model, and the tools browser.
