#!/usr/bin/env node
/**
 * Copies the web app into www/ so Capacitor can bundle it into the Android app
 * without dragging in node_modules or the repository's git data.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'www');

fs.mkdirSync(outDir, { recursive: true });

for (const file of ['index.html', 'styles.css', 'app.js']) {
  fs.copyFileSync(path.join(root, file), path.join(outDir, file));
}

console.log('Copied web assets to www/');
