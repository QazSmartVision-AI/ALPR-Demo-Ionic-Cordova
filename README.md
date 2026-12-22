<div align="center">

<img src="https://github.com/user-attachments/assets/68c41b0f-2298-420b-b847-31165faaa502" alt="QazSmartVision.AI" width="480">

# Vehicle Recognition SDK — Ionic / Cordova sample

**Vehicle and license plate recognition for Ionic and Cordova, on Android and iOS.**<br>
Everything runs on the device, with no network connection.

![Ionic](https://img.shields.io/badge/Ionic-Angular%2022-3880FF?logo=ionic&logoColor=white)
![Cordova](https://img.shields.io/badge/Cordova-13-E8E8E8?logo=apachecordova&logoColor=black)
![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B%20(API%2024)-3DDC84?logo=android&logoColor=white)
![iOS 16+](https://img.shields.io/badge/iOS-16%2B-000000?logo=apple&logoColor=white)
![On-device](https://img.shields.io/badge/runs-100%25%20on--device-success)

[Sample app](#sample-app) · [Cordova plugin](#cordova-plugin) · [Requirements](#requirements) · [Build and run](#build-and-run) · [Licenses](#licenses)

</div>

## Sample app

This repository contains the Vehicle Recognition SDK as a Cordova plugin (`cordova-plugin-qsvalpr`, which wraps the Android AAR and the iOS XCFramework) and one sample app, **ALPR Demo** (`alpr_demo`), built with Ionic and Angular. Use the live camera or choose a photo to detect vehicles and read license plates.

<p align="center">
  <a href="https://github.com/user-attachments/assets/62a6afdd-3490-4a59-b95b-03ffbf43e574"><img src="https://github.com/user-attachments/assets/62a6afdd-3490-4a59-b95b-03ffbf43e574" width="640" alt="Live Camera mode detecting vehicles and reading license plates in highway traffic"></a><br>
  <em>Recorded in the sample app’s Live Camera mode.</em>
</p>

<p align="center">
  <a href="https://github.com/user-attachments/assets/3ea1dfca-6fab-4c61-8358-170954630c66"><img src="https://github.com/user-attachments/assets/3ea1dfca-6fab-4c61-8358-170954630c66" width="24%" alt="ALPR Demo home screen with live camera and gallery options"></a>
  <a href="https://github.com/user-attachments/assets/7126ef1e-97a5-4157-a2dd-5fd7d959c130"><img src="https://github.com/user-attachments/assets/7126ef1e-97a5-4157-a2dd-5fd7d959c130" width="24%" alt="Gallery result showing three vehicles and plate 7497"></a>
  <a href="https://github.com/user-attachments/assets/639e7b2e-a6b6-441c-80f9-9356434dc7e5"><img src="https://github.com/user-attachments/assets/639e7b2e-a6b6-441c-80f9-9356434dc7e5" width="24%" alt="Vehicle and plate settings with confidence thresholds"></a>
  <a href="https://github.com/user-attachments/assets/bbc2896d-34e2-47ff-9ee7-43f50241f29e"><img src="https://github.com/user-attachments/assets/bbc2896d-34e2-47ff-9ee7-43f50241f29e" width="24%" alt="Quickstart guide with Swift integration code"></a><br>
  <em>The sample app’s Home, Gallery, Settings, and Quickstart screens.</em>
</p>

```text
ALPR-Demo-Ionic-Cordova/
├── cordova-plugin-qsvalpr/   Vehicle Recognition SDK plugin: JavaScript API, Android and iOS code
└── alpr_demo/                ALPR Demo app (Ionic, Angular, uses cordova-plugin-qsvalpr)
```

- **Live camera:** the back camera, in landscape on Android and iOS. Boxes and plate text are drawn over the preview.
- **Recognize photo:** choose a photo from the gallery; the boxes and the results are shown.
- **Settings:** which vehicle and plate details to read, and the thresholds.
- **Quickstart:** the steps to add the plugin and read a first result.

## Cordova plugin

`cordova-plugin-qsvalpr` is the same Vehicle Recognition SDK as the native Android and iOS libraries, packaged for Cordova. It uses the same models, the same licence and the same results. For the options, thresholds, regions and results, see the [SDK README](https://github.com/QazSmartVision-AI/ALPR-SDK-Android-iOS#readme).

### Add the plugin

From your Ionic or Cordova app, add the plugin with a path to its folder:

```sh
cordova plugin add ../cordova-plugin-qsvalpr
```

The plugin is exposed as the global `qsvalpr` after Cordova is ready (`deviceready`).

### Platform setup

- **Android:** minimum SDK 24 (Android 7.0). The plugin declares the camera permission; the user is asked when the live camera starts.
- **iOS:** minimum deployment target 16.0. The plugin adds the camera and photo-library usage descriptions and allows landscape, which the live camera uses while it runs.

### Use it

Create one engine, keep it, and close it when you no longer need it. Recognition runs in the background, off the web view's thread:

```ts
const alpr = await qsvalpr.create(licenseText, 4);     // checks the licence and loads the models

const result = await alpr.recognizePhoto(base64Jpeg, { // a JPEG or PNG, as base64 or a data: URL
  color: true,
  makeModel: true,
  inVehicleOnly: true,
  score: 0.5,
  minRecognitionScore: 0.1,
});

for (const vehicle of result.vehicles) {
  console.log(vehicle.bounds, vehicle.makeModel?.label ?? 'Vehicle');
}
for (const plate of result.plates) {
  console.log(plate.text, plate.country ?? '-', Math.round(plate.recognitionScore * 100) + '%');
}

await alpr.close();                                    // when you no longer need the engine
```

To read only part of the image, pass a region. Its values are fractions (0 to 1) of the width and height:

```ts
const part = await alpr.recognizePhoto(base64Jpeg, {
  region: { left: 0.2, top: 0.4, right: 0.8, bottom: 1.0 },
});
```

Each result has `width`, `height` and `processingMs`, the `vehicles` (bounds, score, colour, make and model, body style) and the `plates` (bounds, score, text, recognition score, country and region).

### Live camera

`qsvalpr.startCamera` shows the back camera behind the web view and reports each frame through the callback. The web page draws the boxes over it, so the web view must be transparent while the camera runs (the sample app's `camera-active` class does this).

```ts
qsvalpr.startCamera(alpr, { color: true, makeModel: true },
  (result) => drawBoxes(result),                       // one result per frame
  (error) => showError(error.message));

// when the page closes
qsvalpr.stopCamera();
```

Boxes are in the pixels of `result.width` and `result.height`. The preview fills the web view the way the sample app's overlay expects (centre crop). Scale the boxes to the web view as the sample app's live page does.

### Errors

Errors arrive as an object with a `code` and a `message`:

- `license`: the licence is missing, is for another application ID or bundle identifier, or has expired. The message says which.
- `invalid_argument`: the engine was closed, the image could not be read, or a threshold or region is out of range.
- `engine`: the SDK could not finish the call.
- `permission` (Android): the user did not allow the camera.

## Requirements

**Android**

- Node 22.11 or later, Cordova 13, Ionic CLI 7
- Android Studio with an Android SDK, and JDK 21 for the Gradle build
- An Android 7.0 (API 24) or later device. The emulator's camera shows a test scene, so test the live camera on a device.

**iOS**

- Node 22.11 or later, Xcode 16 or later, CocoaPods 1.16 or later
- An iPhone or iPad with iOS 16 or later, and an Apple developer team for signing

## Build and run

1. Clone the repository, then get the packages for the sample app:

   ```sh
   cd alpr_demo
   npm install
   ```

2. Set your own signing team in `alpr_demo/config.xml` for iOS (`DEVELOPMENT_TEAM`).

3. Add the platforms and build:

   ```sh
   cordova platform add android ios
   npm run build
   cordova build android
   cordova build ios
   ```

   The Android build uses Kotlin 2.4.0, which `config.xml` sets (`GradlePluginKotlinVersion`), because the SDK was built with it.

4. Run on a device:

   ```sh
   cordova run android --device
   cordova run ios --device
   ```

For the iOS build, the bundle identifier must be `ai.qazsmartvision.alpr.demo.ios` for the sample licence to apply (the Android identifier is `ai.qazsmartvision.alpr.demo`). Check it in Xcode after `cordova prepare ios`.

## Licenses

The SDK needs a license to run. Get a license for your app (below), then pass it to `qsvalpr.create` as a string that starts with `QSVL1.`. On Android the license is for your app's application ID; on iOS it is for your app's bundle identifier. The sample app includes a development license for its identifiers (`ai.qazsmartvision.alpr.demo` on Android and `ai.qazsmartvision.alpr.demo.ios` on iOS), so it runs as soon as you build it. Set your own in `alpr_demo/src/app/sdk/licenses.ts`.

**Free 30-day trial (self-service).** Sign up at [lic.qazsmartvision.com](https://lic.qazsmartvision.com/) with your company name and work email. The sign-in code arrives by email. Then:

1. Choose **ALPR SDK**, and **Android** or **iOS**.
2. Enter your application ID or bundle identifier, for example `com.yourcompany.yourapp`. You can enter several, one per line or separated by commas, or a prefix ending in `.*` to cover every ID under it.
3. Click **Generate trial license**. The key appears in a dialog. Copy it, and it stays under **License history**. Download the `.txt` file if you prefer.

**Perpetual license (paid).** For a license with no expiry date, or for longer terms, email [info@qazsmartvision.com](mailto:info@qazsmartvision.com) with your company, the platforms you need, and your application IDs or bundle identifiers. Our team issues the license after payment.

## Support

Questions about the SDK, licenses or the samples: [info@qazsmartvision.com](mailto:info@qazsmartvision.com).
