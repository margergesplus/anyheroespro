// Adapted from premiere-pro-mcp 1.33.0 cep-plugin/main.js (MIT, see LICENSE).
module.exports = function createTransport(cs, window, log) {
var MCPPanelCommands = require('./panel-commands.cjs');
var MCPBridgeDirectorySecurity = require('./bridge-directory-security.cjs');
var document = { getElementById: function () { return null; } };
var bridgeRunning = false;
var pollInterval = null;
var commandCount = 0;
var tempDir = "";
var POLL_MS = 200;
var HEARTBEAT_MS = 1000;
var heartbeatInterval = null;

// The visible panel exists only while a project is open: closing the last
// project unloads it, and any reply it owes is lost. The headless instance
// survives, so it advertises itself and takes commands named *.headless.jsx.
var IS_HEADLESS_ENGINE = false;
try { IS_HEADLESS_ENGINE = /\.headless$/.test(String(window.__adobe_cep__.getExtensionId())); } catch (e) {}
var HEADLESS_ENGINE_FILE = "headless-engine.json";
var HEADLESS_ENGINE_FRESH_MS = 3000;

function nodeRequire(moduleName) {
  if (typeof require !== "undefined") return require(moduleName);

  var cepNode = typeof cep_node !== "undefined" ? cep_node : typeof window !== "undefined" ? window.cep_node : null;
  if (cepNode && typeof cepNode.require === "function") return cepNode.require(moduleName);

  throw new Error(
    'Node.js is not available in this CEP panel, so "' + moduleName + '" could not be loaded. ' +
      "Check that CSXS/manifest.xml has <Parameter>--enable-nodejs</Parameter>, then fully quit and reopen Premiere Pro."
  );
}

var fs = nodeRequire("fs");
var path = nodeRequire("path");
var os = nodeRequire("os");
var https = nodeRequire("https");
var nodeProcess = nodeRequire("process");
var childProcess = nodeRequire("child_process");
var bridgeDirectorySecurity = MCPBridgeDirectorySecurity.createBridgeDirectorySecurity({
  fs: fs,
  path: path,
  platform: os.platform(),
  process: nodeProcess,
  childProcess: childProcess,
  Buffer: Buffer,
});
function ensureDir(dir) {
  return bridgeDirectorySecurity.ensurePrivateBridgeDirectory(dir);
}

// Stop is saved in the private bridge folder because the visible panel and the
// headless engine both take commands from it. Only an explicit Start clears it.
var BRIDGE_STOPPED_FILE = "bridge-stopped.json";
function bridgeStopRequested() {
  try { return !!tempDir && fs.existsSync(path.join(tempDir, BRIDGE_STOPPED_FILE)); } catch (e) { return false; }
}

function headlessEngineIsLive() {
  try {
    var age = new Date().getTime() - fs.statSync(path.join(tempDir, HEADLESS_ENGINE_FILE)).mtime.getTime();
    return age >= 0 && age < HEADLESS_ENGINE_FRESH_MS;
  } catch (e) {
    return false;
  }
}

function listCommandFiles() {
  try {
    if (!fs.existsSync(tempDir)) return [];
    var files = fs.readdirSync(tempDir);
    // Leave headless-routed commands to a live headless engine; without one,
    // run them here as older connectors do.
    var leaveHeadless = !IS_HEADLESS_ENGINE && headlessEngineIsLive();
    return files
      .filter(function (f) { return f.indexOf("cmd_") === 0 && f.slice(-4) === ".jsx"; })
      .filter(function (f) { return !(leaveHeadless && f.slice(-13) === ".headless.jsx"); })
      .sort(); // process in order
  } catch (e) {
    return [];
  }
}

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch (e) {
    return null;
  }
}

function writeFile(filePath, content) {
  return writeResponseFile(filePath, content);
}

// Publish responses atomically so the MCP process never sees a partially-written
// JSON file. The staging suffix is not a response filename the server will read.
function writeResponseFile(filePath, content) {
  var stagedPath = filePath + ".staged";
  var stagedOwned = false;
  try {
    var descriptor = fs.openSync(stagedPath, "wx", 384);
    stagedOwned = true;
    try { fs.writeFileSync(descriptor, content, "utf-8"); }
    finally { fs.closeSync(descriptor); }
    fs.renameSync(stagedPath, filePath);
    return true;
  } catch (e) {
    if (stagedOwned) deleteFile(stagedPath);
    log("Error publishing " + filePath + ": " + e.message, "err");
    return false;
  }
}

function deleteFile(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (e) {}
}

// The heartbeat carries only protocol state. It is published by rename so a
// server never observes partial JSON, and an older server can ignore it.
function writeBridgeHeartbeat() {
  if (!tempDir || conflict || (published && !ownsHeartbeat())) return;
  var heartbeatPath = path.join(tempDir, "bridge-heartbeat.json");
  var stagedPath = heartbeatPath + "." + ENGINE_ID + ".staged";
  var stagedOwned = false;
  try {
    var descriptor = fs.openSync(stagedPath, "wx", 384);
    stagedOwned = true;
    try { fs.writeFileSync(descriptor, JSON.stringify({
      protocolVersion: 1, listener: ENGINE_ID,
      commandSchemaVersion: 1,
      receiptVersion: 1,
      state: bridgeRunning && !bridgeStopRequested() ? "running" : "waiting"
    }), "utf-8"); }
    finally { fs.closeSync(descriptor); }
    fs.renameSync(stagedPath, heartbeatPath); published = true;
  } catch (e) {
    if (stagedOwned) deleteFile(stagedPath);
  }
  if (IS_HEADLESS_ENGINE && bridgeRunning && !bridgeStopRequested()) {
    var enginePath = path.join(tempDir, HEADLESS_ENGINE_FILE);
    var engineStaged = enginePath + "." + ENGINE_ID + ".staged";
    var engineStagedOwned = false;
    try {
      var engineDescriptor = fs.openSync(engineStaged, "wx", 384);
      engineStagedOwned = true;
      try { fs.writeFileSync(engineDescriptor, JSON.stringify({ engine: ENGINE_ID }), "utf-8"); }
      finally { fs.closeSync(engineDescriptor); }
      fs.renameSync(engineStaged, enginePath);
    } catch (engineError) {
      if (engineStagedOwned) deleteFile(engineStaged);
    }
  }
}

function startBridgeHeartbeat() {
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  writeBridgeHeartbeat();
  heartbeatInterval = setInterval(writeBridgeHeartbeat, HEARTBEAT_MS);
}

function stopBridgeHeartbeat() {
  if (heartbeatInterval) clearInterval(heartbeatInterval);
  heartbeatInterval = null;
  // Keep the last heartbeat in place. Its age lets newer servers diagnose a
  // stopped connector, while concurrent visible/headless panels stay isolated.
}

// ---- Script Execution ----
function executeScript(script, callback) {
  // Script is already wrapped in an IIFE by the MCP server's buildScript(),
  // so we pass it directly to avoid double-wrapping.
  cs.evalScript(script, function (result) {
    callback(result);
  });
}

// ---- Command Processing ----
function processCommands() {
  if (bridgeStopRequested() || !ownsHeartbeat()) return;
  if (commandInFlight) return;
  var cmdFiles = listCommandFiles();
  // Premiere's scripting engine is stateful. Starting every discovered command
  // at once lets overlapping edits race each other and overload the host. The
  // atomic claim below still prevents duplicate work across the visible and
  // headless panels, while this panel dispatches strictly one command at a time.
  if (cmdFiles.length > 0) processOneCommand(cmdFiles[0]);
}

// Both the visible panel and the headless auto-start instance run this file.
// A rename is atomic on the same volume, so whichever engine renames first owns
// the command; the loser's rename throws and it skips the file.
var ENGINE_ID = Math.random().toString(36).slice(2, 8);
var commandInFlight = false;

function processOneCommand(cmdFileName) {
  var cmdFilePath = path.join(tempDir, cmdFileName);
  var claimPath = cmdFilePath + "." + ENGINE_ID + ".claimed";
  try {
    fs.renameSync(cmdFilePath, claimPath);
  } catch (e) {
    return; // another engine claimed this command
  }

  var script = readFile(claimPath);
  deleteFile(claimPath);
  if (!script) {
    log("Failed to read: " + cmdFileName, "err");
    return;
  }

  commandInFlight = true;

  // Derive response filename: cmd_12345.jsx -> res_12345.json
  var id = cmdFileName.replace("cmd_", "").replace(".jsx", "");
  var resFilePath = path.join(tempDir, "res_" + id + ".json");

  // Panel-side commands (list/open extensions, extension actions) need this panel's CEP
  // runtime, not ExtendScript. They are answered here with the same reply file: at once, or,
  // for an extension action that waits on another panel, when its promise settles (with the
  // busy heartbeat meanwhile, so the server keeps waiting while the action runs).
  if (typeof MCPPanelCommands !== "undefined" && MCPPanelCommands.isPanelCommand(script)) {
    log("Panel command: " + cmdFileName, "cmd");
    var finishPanelCommand = function (panelResult) {
      commandCount++;
      try {
        writeResponseFile(resFilePath, JSON.stringify(panelResult));
      } finally {
        commandInFlight = false;
      }
      try {
        var panelCount = document.getElementById("cmdCount");
        if (panelCount) panelCount.textContent = commandCount;
        log(panelResult.success ? "Result received" : "Command failed", panelResult.success ? "ok" : "err");
      } catch (panelUiError) {}
      if (bridgeRunning) processCommands();
    };
    var panelBusyPath = path.join(tempDir, "busy_" + id + ".json");
    var panelStarted = new Date().getTime();
    var panelBusyOwned = false;
    // deliver() finishes exactly once on every path (result, resolve, reject, sync throw) and
    // clears the busy heartbeat first, so commandInFlight is always released.
    MCPPanelCommands.deliver(function () {
      return MCPPanelCommands.run(script, typeof window !== "undefined" ? window.__adobe_cep__ : null, { fs: fs, path: path });
    }, {
      finish: finishPanelCommand,
      beat: function () {
        if (writeFile(panelBusyPath, '{"id":"' + id + '","elapsedMs":' + (new Date().getTime() - panelStarted) + "}")) panelBusyOwned = true;
      },
      endBusy: function () {
        if (panelBusyOwned) deleteFile(panelBusyPath);
      },
      beatMs: 2000,
    });
    return;
  }

  log("Executing: " + cmdFileName + " (" + script.length + " chars)", "cmd");

  // While evalScript is in flight, heartbeat a busy file so the MCP server can
  // tell "script still running (modal dialog?)" apart from "plugin not running".
  // This setInterval runs on CEP's own event loop. A host call that blocks that
  // loop (as long exports or a modal can) also stalls the heartbeat; absence of
  // a fresh marker is therefore not proof that Premiere is idle.
  // Only starts after 2s, so fast commands never touch the extra file.
  var busyFilePath = path.join(tempDir, "busy_" + id + ".json");
  var startedAt = new Date().getTime();
  var busyOwned = false;
  var busyTimer = setInterval(function () {
    if (writeFile(busyFilePath, '{"id":"' + id + '","elapsedMs":' + (new Date().getTime() - startedAt) + "}")) busyOwned = true;
  }, 2000);

  executeScript(script, function (result) {
    clearInterval(busyTimer);
    if (busyOwned) deleteFile(busyFilePath);
    commandCount++;

    var response;
    var responseIsError = false;
    try {
      // ExtendScript returns a string; try to parse it as JSON
      if (result && result !== "undefined" && result !== "null") {
        // Check if it's already valid JSON
        var parsed = JSON.parse(result);
        response = JSON.stringify(parsed);
        responseIsError = parsed && parsed.success === false;
      } else {
        // An empty result means evalScript gave us nothing back. That is a bridge
        // failure, not a successful command with no data — reporting it as "OK" is
        // what made this so hard to diagnose. Say so.
        responseIsError = true;
        response = JSON.stringify({
          success: false,
          error:
            "The bridge received an empty result from evalScript (got " +
            (typeof result) +
            "). The script may not have run. If every command does this, the CEP panel is stale — " +
            "close and reopen it (a reload is not enough), or reinstall the extension.",
        });
      }
    } catch (e) {
      // If result isn't JSON, wrap it
      // "EvalScript error." is CEP's generic message when the host script throws
      // outside its own try/catch or does not parse. It is a failure, not data.
      if (result && (result.indexOf("Error") === 0 || /^EvalScript error/i.test(result))) {
        responseIsError = true;
        response = JSON.stringify({
          success: false,
          error: /^EvalScript error/i.test(result)
            ? "Premiere could not run the generated script (" + result + "). No result was produced; treat the command as failed."
            : result,
        });
      } else {
        response = JSON.stringify({ success: true, data: result });
      }
    }

    // Publish the reply before touching panel UI that may disappear on close.
    try {
      writeResponseFile(resFilePath, response);
    } finally {
      commandInFlight = false;
    }
    try {
      var countElement = document.getElementById("cmdCount");
      if (countElement) countElement.textContent = commandCount;
      log(responseIsError ? "Command failed" : "Result received", responseIsError ? "err" : "ok");
    } catch (panelUiError) {}
    // Continue without waiting for the next poll interval, preserving FIFO
    // ordering while minimizing queue handoff latency.
    if (bridgeRunning) processCommands();
  });
}


// Match the owner per folder. A foreign writer wins, even during a reconnect.
var conflict = false, published = false;
function heartbeat(dir) {
  try {
    var file = path.join(dir, 'bridge-heartbeat.json');
    var stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 4096) throw Error('Invalid connector heartbeat');
    var value = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {listener:value.listener, live:value.state==='running' && Date.now()-stat.mtimeMs<3500};
  } catch(e) { if(e.code==='ENOENT')return {};throw e; }
}
function ownsHeartbeat() {
  if (conflict) return false;
  try { conflict = heartbeat(tempDir).listener !== ENGINE_ID; }
  catch (_) { conflict = true; }
  return !conflict;
}
return {
  validate: ensureDir,
  occupied: function(dir) { return heartbeat(dir).live; },
  start: function (dir) {
    if (bridgeRunning || commandInFlight || heartbeat(dir).live) return false;
    tempDir = dir;
    if (bridgeStopRequested()) return false;
    conflict = false; published = false;
    bridgeRunning = true;
    startBridgeHeartbeat();
    if (!published || !ownsHeartbeat()) { bridgeRunning=false; stopBridgeHeartbeat();return false; }
    pollInterval = setInterval(function () { if (bridgeRunning) processCommands(); }, POLL_MS);
    return true;
  },
  stop: function () {
    bridgeRunning = false;
    clearInterval(pollInterval);
    pollInterval = null;
    stopBridgeHeartbeat();
    if (published && ownsHeartbeat()) writeBridgeHeartbeat();
    published = false;
  },
  read: function () {
    return {count:commandCount, queued:bridgeRunning ? listCommandFiles().length : 0, busy:commandInFlight, stopped:bridgeStopRequested(), conflict:bridgeRunning && !ownsHeartbeat()};
  }
};
};
