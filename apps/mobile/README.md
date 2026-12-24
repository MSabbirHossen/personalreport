# BPS Report phone app

Android and iPhone app. It shows the screens of `apps/web`, bundled inside a native app with [Capacitor](https://capacitorjs.com), so a change to the site is a change to the app after the next build.

## What the app does differently

These differences live in `apps/web/src/lib/platform.ts`. The website build leaves them out.

- Sign-in is by email and password only. Google blocks its sign-in inside an app's web view. Someone who joined with Google sets a password once through "Forgot your password?".
- Printing uses the phone's print sheet, and the data download opens the share sheet.
- Android's back button closes an open window, then goes back, then leaves the app.
- Invitation and confirmation links open the website, not the app. Accept there, then sign in to the app.

## Try it with made-up data

From the repository root, in two terminals:

```bash
npm run api:demo -w apps/mobile
```

```bash
npm run build:app:demo -w apps/mobile
```

Then `npm run open:ios -w apps/mobile` and press Run in Xcode. If port 4000 is taken, put `PORT=4010` before the first command and `API_PORT=4010` before the second.

For Android (needs Android Studio), `npm run open:android -w apps/mobile`, run `adb reverse tcp:4000 tcp:4000` once per device, and press Run. This only works in debug builds.

Without Android Studio, Java 21 and the Android SDK are enough. With Java from Homebrew:

```bash
cd apps/mobile/android && JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home" ANDROID_HOME="$HOME/Library/Android/sdk" ./gradlew assembleDebug
```

The app file is then `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

## Build the real app

1. Put the live addresses in `apps/mobile/.env` (copy `.env.example`). Firebase settings come from `apps/web/.env`.
2. Add `capacitor://localhost,https://localhost` to `CORS_ORIGIN` on the live API, next to the site's address. Without this every request from the app is refused.
3. Run `npm run build:app -w apps/mobile`, then archive in Xcode or make a signed bundle in Android Studio.

Before the first store release:

- Decide on the app id. `com.bpsreport.app` is set in `capacitor.config.json` and in both native projects, and can never change after publishing.
- Choose your team under Signing in Xcode, and create and safely keep an Android upload key.
- Raise the version for every release: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in Xcode, `versionName` and `versionCode` in `android/app/build.gradle`.

## Icons

Edit `assets/emblem.svg`, then run `swift scripts/make-icons.swift` on a Mac.
