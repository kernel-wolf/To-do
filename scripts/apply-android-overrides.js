#!/usr/bin/env node
/**
 * Applies the project's native Android customizations after generating `android/`
 * (e.g. after `npx cap add android` on a fresh checkout).
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkgDir = path.join(root, 'android', 'app', 'src', 'main', 'java', 'com', 'personal', 'todo');
const valuesDir = path.join(root, 'android', 'app', 'src', 'main', 'res', 'values');

if (!fs.existsSync(pkgDir)) {
  console.error('android/ project not found. Run "npx cap add android" first.');
  process.exit(1);
}

fs.copyFileSync(path.join(root, 'plugins-src', 'DownloadSaver.java'), path.join(pkgDir, 'DownloadSaver.java'));

fs.writeFileSync(path.join(pkgDir, 'MainActivity.java'), `package com.personal.todo;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DownloadSaver.class);
        super.onCreate(savedInstanceState);
    }
}
`);

fs.writeFileSync(path.join(valuesDir, 'colors.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#C96F4F</color>
    <color name="colorPrimaryDark">#FAF6F1</color>
    <color name="colorAccent">#C96F4F</color>
    <color name="splashBackground">#FAF6F1</color>
</resources>
`);

fs.writeFileSync(path.join(valuesDir, 'ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#FAF6F1</color>
</resources>
`);

fs.writeFileSync(path.join(valuesDir, 'styles.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>

    <!-- Base application theme. -->
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:windowLightStatusBar">true</item>
        <item name="android:statusBarColor">@color/splashBackground</item>
        <item name="android:navigationBarColor">@color/splashBackground</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowLightStatusBar">true</item>
        <item name="android:statusBarColor">@color/splashBackground</item>
        <item name="android:navigationBarColor">@color/splashBackground</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/splashBackground</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:background">@drawable/splash</item>
    </style>
</resources>
`);

console.log('Applied Android customizations (DownloadSaver, MainActivity, theme).');
