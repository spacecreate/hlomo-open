'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const targets = [
  path.join(root, 'public', 'join-community.html'),
  path.join(root, 'dist', 'join-community.html'),
];

for (const file of targets) {
  if (fs.existsSync(file)) {
    fs.rmSync(file, { force: true });
    console.log(`[predeploy] removed ${path.relative(root, file)}`);
  } else {
    console.log(`[predeploy] not found ${path.relative(root, file)} (ok)`);
  }
}
