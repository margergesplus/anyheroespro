// Simulates the panel's sound-library seed in a temp HOME and checks every SFX the engines reference resolves to a real file.
const fs = require('fs'), path = require('path'), os = require('os');
const EXT = process.argv[2] || path.join(process.cwd(), 'plugin'); // or pass the installed panel folder
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ahp-home-'));
global.CSInterface = function () { this.getSystemPath = () => 'file:///' + EXT.replace(/\\/g, '/'); };
const realHome = os.homedir; os.homedir = () => tmpHome;
const src = fs.readFileSync(path.join(process.cwd(), 'plugin-src', 'main-overrides.js'), 'utf8');
const seed = src.slice(src.indexOf('(function _ahpSeedSoundLibrary'), src.indexOf('})();', src.indexOf('(function _ahpSeedSoundLibrary')) + 5);
eval(seed);
const crisp = path.join(tmpHome, '.anyheroespro', 'earshot', 'takes', 'crisp');
const lock = JSON.parse(fs.readFileSync(path.join(crisp, 'kit.lock.json'), 'utf8'));
let takes = 0, missing = [];
for (const [role, r] of Object.entries(lock.roles)) for (const t of ((r && r.takes) || [])) { takes++; if (!fs.existsSync(path.join(crisp, t.file))) missing.push(role + ':' + t.file); }
const ov = JSON.parse(fs.readFileSync(path.join(crisp, 'openverse', 'openverse_index.json'), 'utf8'));
const ovBad = Object.values(ov).filter(e => !fs.existsSync(e.wavPath)).map(e => e.slug);
const cat = JSON.parse(fs.readFileSync(path.join(EXT, 'assets', 'remotion_sfx', 'remotion_sfx_catalog.json'), 'utf8'));
const catBad = Object.values(cat).filter(it => it && it.file && !fs.existsSync(path.join(EXT, 'assets', 'remotion_sfx', it.file))).length;
const hook = ['SFX_03.wav', 'SFX_08.mp3'].filter(f => !fs.existsSync(path.join(EXT, 'assets', 'sfx', f)));
console.log(JSON.stringify({ roles: Object.keys(lock.roles).length, takes, missingTakes: missing, openverse: Object.keys(ov), openverseMissing: ovBad, studioCatalog: Object.keys(cat).length, studioMissing: catBad, hookKeywordMissing: hook }, null, 1));
os.homedir = realHome; fs.rmSync(tmpHome, { recursive: true, force: true });
