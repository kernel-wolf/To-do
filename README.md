# Todo

A warm, light-theme calendar todo tracker. Works as a static web app and as a personal Android APK (built with Capacitor).

## Features

- Calendar with per-day tasks (add, delete, check off with strikethrough)
- Day progress bar and month completion bar
- Daily activity chart showing which days still had open tasks
- Markdown export (`.md`)
- Tasks saved locally on the device (`localStorage`)
- Mobile-first layout with subtle animations and horizontal swipe between months

## Run in a browser

No build step required for the web version:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Build the Android APK (personal / sideloaded)

Requires JDK 21 and the Android SDK (`platforms;android-36`, `build-tools;36.0.0`).

```bash
npm install
npm run prepare:web
npx cap sync android
npm run build:apk
```

`npm run build:apk` copies the finished debug APK to:

```
/work/todo/build-apk/Todo.apk
```

(Ready to upload right now: `build-apk/Todo.apk`, ~3.8 MB.)

If you ever regenerate `android/` from scratch, run `node scripts/apply-android-overrides.js` afterwards to restore the `DownloadSaver` plugin registration and warm theme. Keep `.android/debug.keystore` intact — it is the signing key, and keeping it ensures future APKs can update over your installed app without uninstalling.

### Install on your phone

1. Upload `build-apk/Todo.apk` to Google Drive (or any file transfer method).
2. On your Android phone, open it from Drive and tap **Download**.
3. Tap the downloaded APK. Allow **Install unknown apps** for the app you opened it from when Android asks.
4. Tap **Install**. Never touches the Play Store.

### Exporting data on Android

Tapping **Export .md** writes `todo-export-DD-MM-YYYY.md` directly into your phone's **Downloads** folder (`/storage/emulated/0/Download/`) and shows a confirmation toast. Dates inside the app and export use `DD-MM-YYYY` and times use 24-hour `HH:mm`.

Data is stored locally inside the app, so uninstalling the app deletes the stored todos — export first if you want a backup.

### Project layout

- `index.html`, `styles.css`, `app.js` — the app itself
- `capacitor.config.json` — Capacitor config (appId `com.personal.todo`, webDir `www`)
- `android/` — generated native Android project (commit includes the Google Tasks–style app icon and `DownloadSaver` plugin registration)
- `plugins-src/DownloadSaver.java` — native plugin source (copied into `android/app/src/main/java/com/personal/todo/` if `android/` is regenerated)
- `scripts/prepare-web.js` — copies `index.html`, `styles.css`, `app.js` into `www/`
- `scripts/build-apk.js` — runs Gradle `assembleDebug` and copies `Todo.apk` to `build-apk/`
