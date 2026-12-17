// Reuse the panel's reviewed, transparent, web-sized VP9 clips and still without transcoding.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const out = path.join(__dirname, 'assets', 'img');
const clips = ['motion','thinking','audio','loading','link','arrange','focus','caption','export','done'];
for (const file of ['anyheroespro-portrait.png', ...clips.map(x => `anyheroespro-motion.${x}.webm`)]) {
  const dst = path.join(out, file);
  fs.copyFileSync(path.join(__dirname, '..', 'plugin', 'assets', file), dst);
  console.log(file, fs.statSync(dst).size, 'bytes');
}
