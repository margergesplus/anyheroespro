'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Bridge Center probes active Premiere project and sequence on open even when external headless engines own the bridge folder', async () => {
  const ui = read('plugin-src/js/bridge-center.js');
  // Previously `if (bridge && bridge.snapshot().owned) check();` skipped check() when external engines owned the folder,
  // leavingProcessed/Sequence stale or unprobed until manual Check click.
  assert.doesNotMatch(
    ui,
    /if\s*\(\s*bridge\s*&&\s*bridge\.snapshot\(\)\.owned\s*\)\s*check\(\)/,
    'open() must probe Premiere even when owned === false (external headless engines running)'
  );
  assert.match(
    ui,
    /if\s*\(\s*bridge\s*\)\s*check\(\)/,
    'open() must run check() whenever bridge is attached'
  );
});

test('hostscript.jsx opens cloned/activated sequences visually via app.project.openSequence(sequenceID) and preserves music tracks during speed edits', () => {
  const jsx = read('plugin/jsx/hostscript.jsx');

  // 1. Sequence activation must call app.project.openSequence(seq.sequenceID) so Premiere switches the visible Timeline tab
  assert.match(
    jsx,
    /app\.project\.openSequence\s*\(/,
    'hostscript.jsx must call app.project.openSequence(...) so cloned/target sequences actually open in the Premiere Timeline UI'
  );

  // 2. QE setSpeed must compute target durationTicks from DOM clip duration and skip music tracks (A2+) unless explicitly requested
  assert.match(
    jsx,
    /function\s+anyheroesproSmartSpeedRampTimeline\s*\(/,
    'hostscript.jsx must expose anyheroesproSmartSpeedRampTimeline for non-destructive smart speed-ramping with 1.0x music preservation'
  );
  assert.match(
    jsx,
    /var\s+maxAudioTrackForSpeed\s*=\s*ops\.includeMusicTracks\s*\?\s*qeSeqSpd\.numAudioTracks\s*:\s*1/,
    'executeAnyheroesproChatExtendScriptOps speedFactor must default to A1 dialogue only and never warp A2+ music tracks'
  );
});

test('Studio Add Effects includes Smart Speed-Ramp & 1.0x Music Safe-Ducking option wired end-to-end in chat-studio and anyheroes-chat-service', async () => {
  const studio = require('../plugin-src/bridge/chat-studio.cjs');
  const addEffects = studio.TOOL_MAP.get('add_effects');
  assert.ok(addEffects, 'add_effects Studio tool exists');
  const vfxControl = addEffects.controls.find((c) => c.id === 'vfxPreset');
  assert.ok(vfxControl, 'vfxPreset control exists');
  const optionIds = vfxControl.options.map((o) => o[0]);
  assert.ok(
    optionIds.includes('smart_speed_music_safe'),
    'vfxPreset options must include smart_speed_music_safe'
  );

  // Verify anyheroes-chat-service.js wires smart_speed_music_safe to anyheroesproSmartSpeedRampTimeline
  const svcJs = read('plugin-src/js/anyheroes-chat-service.js');
  assert.match(
    svcJs,
    /smart_speed_music_safe/,
    'anyheroes-chat-service.js must handle smart_speed_music_safe'
  );
  assert.match(
    svcJs,
    /anyheroesproSmartSpeedRampTimeline/,
    'anyheroes-chat-service.js must invoke anyheroesproSmartSpeedRampTimeline on the host'
  );
});

test('anyheroesproSmartSpeedRampTimeline logic keeps A2 music at 1.0x, auto-ducks spoken 1.0x spans, and opens the new sequence', () => {
  const jsx = read('plugin/jsx/hostscript.jsx');
  const startIdx = jsx.indexOf('function anyheroesproSmartSpeedRampTimeline(');
  assert.ok(startIdx > 0, 'anyheroesproSmartSpeedRampTimeline function found');

  // Extract function body and execute in a simulated Premiere ExtendScript DOM sandbox
  let depth = 0;
  let endIdx = -1;
  let started = false;
  for (let i = startIdx; i < jsx.length; i++) {
    if (jsx[i] === '{') {
      depth++;
      started = true;
    } else if (jsx[i] === '}') {
      depth--;
      if (started && depth === 0) {
        endIdx = i + 1;
        break;
      }
    }
  }
  assert.ok(endIdx > startIdx, 'Extracted complete function body');
  const fnCode = jsx.slice(startIdx, endIdx);

  const TICKS = 254016000000;
  let openedSeqId = null;
  let qeSpeedCalls = [];
  let addedKeyframes = [];

  function makeVolumeComp(initialVal) {
    let val = initialVal;
    let tv = false;
    return {
      displayName: 'Volume',
      properties: {
        numItems: 2,
        0: { displayName: 'Bypass', getValue: () => false, setTimeVarying() {}, setValue() {} },
        1: {
          displayName: 'Level',
          getValue: () => val,
          setValue: (v) => { val = v; },
          setTimeVarying: (b) => { tv = b; },
          isTimeVarying: () => tv,
          addKey: (t) => { addedKeyframes.push({ op: 'add', t }); },
          setValueAtKey: (t, v) => { addedKeyframes.push({ op: 'set', t, v }); }
        }
      }
    };
  }

  function makeClip(name, startSec, endSec, inSec, outSec, speed) {
    const vol = makeVolumeComp(0.17782793939114);
    return {
      name,
      start: { seconds: startSec, ticks: String(Math.round(startSec * TICKS)) },
      end: { seconds: endSec, ticks: String(Math.round(endSec * TICKS)) },
      duration: { seconds: endSec - startSec, ticks: String(Math.round((endSec - startSec) * TICKS)) },
      inPoint: { seconds: inSec, ticks: String(Math.round(inSec * TICKS)) },
      outPoint: { seconds: outSec, ticks: String(Math.round(outSec * TICKS)) },
      getSpeed: () => speed,
      disabled: false,
      components: { numItems: 1, 0: vol }
    };
  }

  const origSeq = {
    name: 'Sequence 01',
    sequenceID: 'seq-orig',
    end: String(Math.round(300 * TICKS)),
    setPlayerPosition() {},
    clone() {
      const cloned = {
        name: 'Sequence 01 Copy',
        sequenceID: 'seq-clone',
        end: String(Math.round(150 * TICKS)),
        setPlayerPosition() {},
        videoTracks: {
          numTracks: 3,
          0: { clips: { numItems: 2, 0: makeClip('vid.mp4', 0, 100, 0, 100, 1), 1: makeClip('vid.mp4', 100, 300, 100, 300, 2.5) } },
          1: { clips: { numItems: 0 } },
          2: { clips: { numItems: 1, 0: makeClip('logo.png', 0, 300, 0, 300, 1) } }
        },
        audioTracks: {
          numTracks: 2,
          0: { clips: { numItems: 2, 0: makeClip('vid.mp4', 0, 100, 0, 100, 1), 1: makeClip('vid.mp4', 100, 300, 100, 300, 2.5) } },
          1: { clips: { numItems: 1, 0: makeClip('music.wav', 0, 300, 0, 300, 1) } }
        }
      };
      sandbox.app.project.sequences.push(cloned);
      sandbox.app.project.sequences.numSequences = sandbox.app.project.sequences.length;
    },
    videoTracks: {
      numTracks: 3,
      0: { clips: { numItems: 2, 0: makeClip('vid.mp4', 0, 100, 0, 100, 1), 1: makeClip('vid.mp4', 100, 300, 100, 300, 2.5) } },
      1: { clips: { numItems: 0 } },
      2: { clips: { numItems: 1, 0: makeClip('logo.png', 0, 300, 0, 300, 1) } }
    },
    audioTracks: {
      numTracks: 2,
      0: { clips: { numItems: 2, 0: makeClip('vid.mp4', 0, 100, 0, 100, 1), 1: makeClip('vid.mp4', 100, 300, 100, 300, 2.5) } },
      1: { clips: { numItems: 1, 0: makeClip('music.wav', 0, 300, 0, 300, 1) } }
    }
  };

  const seqArr = [origSeq];
  seqArr.numSequences = 1;

  const sandbox = {
    JSON,
    Math,
    Number,
    String,
    Boolean,
    parseFloat,
    parseInt,
    isNaN,
    Time: function () { this.seconds = 0; this.ticks = '0'; },
    app: {
      enableQE() {},
      project: {
        activeSequence: origSeq,
        sequences: seqArr,
        openSequence(id) {
          openedSeqId = id;
          const found = seqArr.find((s) => s.sequenceID === id);
          if (found) this.activeSequence = found;
          return true;
        }
      }
    },
    qe: {
      project: {
        getActiveSequence: () => ({
          numVideoTracks: 3,
          numAudioTracks: 2,
          getVideoTrackAt: (t) => ({
            numItems: t === 0 ? 2 : 0,
            getItemAt: (idx) => ({
              setSpeed: (ratio, ticks, rev, pitch, rip) => {
                qeSpeedCalls.push({ trackType: 'video', track: t, idx, ratio, ticks, rip });
              }
            })
          }),
          getAudioTrackAt: (t) => ({
            numItems: t === 0 ? 2 : 1,
            getItemAt: (idx) => ({
              setSpeed: (ratio, ticks, rev, pitch, rip) => {
                qeSpeedCalls.push({ trackType: 'audio', track: t, idx, ratio, ticks, rip });
              }
            })
          })
        })
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(fnCode, sandbox);

  const rawOut = sandbox.anyheroesproSmartSpeedRampTimeline(JSON.stringify({
    targetMaxSeconds: 180,
    loadingSpeedFactor: 4.0,
    preserveMusicTrackIndex: 1
  }));
  const res = JSON.parse(rawOut);
  assert.equal(res.success, true);
  assert.equal(openedSeqId, 'seq-clone', 'Must call app.project.openSequence on the working clone');
  // Verify A2 music track (audio track 1) NEVER received a setSpeed call!
  assert.equal(
    qeSpeedCalls.filter((c) => c.trackType === 'audio' && c.track === 1).length,
    0,
    'A2 music track must never be speed-warped'
  );
  assert.ok(addedKeyframes.length >= 4, 'Music track receives auto-ducking & fade-out keyframes');
});
