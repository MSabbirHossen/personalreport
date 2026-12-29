# BPS Report phone app

Android and iPhone app. It shows the screens of `apps/web`, bundled inside a native app with [Capacitor](https://capacitorjs.com), so a change to the site is a change to the app after the next build.

## What the app does differently

These differences live in `apps/web/src/lib/platform.ts`. The website build leaves them out.

- Google sign-in opens the phone's own Google window ([`@capgo/capacitor-social-login`](https://github.com/Cap-go/capacitor-social-login)) and hands the result to Firebase, because Google blocks its sign-in inside an app's web view. It appears only when the build has Google client ids (see below).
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

## Turn on Google sign-in

Do this once, in the same Firebase project as the website. Until then the app offers email and password only.

1. [Firebase console](https://console.firebase.google.com) → Authentication → Sign-in method → Google. It is already on for the website. Open "Web SDK configuration" and copy the **Web client ID**.
2. Project settings → General → Your apps → Add app → **Apple**, bundle id `com.bpsreport.app`. In the downloaded `GoogleService-Info.plist`, copy the value of `CLIENT_ID`. The file itself is not needed in the project.
3. Add app → **Android**, package name `com.bpsreport.app`. Under "SHA certificate fingerprints" add the SHA-1 and SHA-256 of every key that signs the app:
   - this computer's test key: `keytool -list -v -alias androiddebugkey -keystore ~/.android/debug.keystore -storepass android`
   - your upload key, once you have one: the same command with its file and alias
   - Google Play's own key, once the app is there: Play Console → App signing

   `google-services.json` is not needed.
4. Put both ids in `apps/mobile/.env`. They are public, not secrets:

   ```
   VITE_GOOGLE_WEB_CLIENT_ID=….apps.googleusercontent.com
   VITE_GOOGLE_IOS_CLIENT_ID=….apps.googleusercontent.com
   ```
5. Run `npm run build:app -w apps/mobile`. It also gives the iPhone app the return address Google needs (`ios/App/Google.local.xcconfig`).

If Android says Google sign-in did not work, the fingerprint of the key that signed that build is most likely missing in step 3.

App Store rule 4.8 asks an app with Google sign-in to also offer a sign-in that keeps the person's email private and does not track them. Email and password alone does not count. Sign in with Apple does, and this app does not have it yet, so add it (or leave the Google ids out) before sending the iPhone app for review.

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
