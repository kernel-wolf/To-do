#!/usr/bin/env node
/**
 * Builds the debug APK from the generated Capacitor android/ project.
 *
 * Honors JAVA_HOME / ANDROID_HOME if already set, otherwise falls back to
 * the toolchain location used in this environment.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const androidDir = path.join(root, 'android');
const home = process.env.HOME || '';

const env = Object.assign({}, process.env);

if (!env.JAVA_HOME) {
  const candidate = path.join(home, 'android-toolchain', 'jdk');
  if (fs.existsSync(path.join(candidate, 'bin', 'java'))) {
    env.JAVA_HOME = candidate;
  }
}
if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
  const candidate = path.join(home, 'android-toolchain', 'sdk');
  if (fs.existsSync(candidate)) {
    env.ANDROID_HOME = candidate;
    env.ANDROID_SDK_ROOT = candidate;
  }
}
env.PATH = [
  env.JAVA_HOME ? path.join(env.JAVA_HOME, 'bin') : null,
  env.ANDROID_HOME ? path.join(env.ANDROID_HOME, 'platform-tools') : null,
  process.env.PATH
].filter(Boolean).join(path.delimiter);

if (!fs.existsSync(androidDir)) {
  console.error('android/ project does not exist yet. Run "npx cap add android" first.');
  process.exit(1);
}

const gradlew = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
if (!fs.existsSync(gradlew)) {
  console.error('gradlew not found in android/');
  process.exit(1);
}
fs.chmodSync(gradlew, 0o755);

execFileSync(gradlew, ['assembleDebug'], {
  cwd: androidDir,
  env,
  stdio: 'inherit'
});

const apk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!fs.existsSync(apk)) {
  console.error('Expected APK was not produced:', apk);
  process.exit(1);
}

// Copy to a convenient top-level folder for uploading to Google Drive etc.
const outDir = path.join(root, 'build-apk');
fs.mkdirSync(outDir, { recursive: true });
const dest = path.join(outDir, 'Todo.apk');
fs.copyFileSync(apk, dest);

const sizeMb = (fs.statSync(dest).size / (1024 * 1024)).toFixed(2);
console.log('\nAPK ready:\n  ' + dest + ' (' + sizeMb + ' MB)');
