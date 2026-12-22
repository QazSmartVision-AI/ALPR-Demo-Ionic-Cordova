import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IONIC } from '../ui/ionic';

interface Step { title: string; body: string[]; code?: string; }

// The Quickstart text, with the Cordova calls. The same steps as the other demos.
const STEPS: Step[] = [
  {
    title: 'Add the plugin',
    body: [
      'Add cordova-plugin-qsvalpr to your app. It includes the Android library (the iOS framework is not in this demo yet).',
      'Put your license in the app. It is checked when the engine is created, for this app\'s application ID.',
    ],
    code: 'cordova plugin add ../cordova-plugin-qsvalpr',
  },
  {
    title: 'Recognize a photo',
    body: ['Create one engine and reuse it. Recognition runs off the UI thread.'],
    code: `const alpr = await qsvalpr.create(license);   // checks the license, loads the models
const result = await alpr.recognizePhoto(base64Jpeg);

for (const plate of result.plates) {
  console.log(plate.text, plate.country ?? '-');
}`,
  },
  {
    title: 'Choose what to read',
    body: ['Detection and plate reading always run. The vehicle and plate details are optional.'],
    code: `const result = await alpr.recognizePhoto(base64Jpeg, {
  color: true,
  makeModel: true,
  inVehicleOnly: true,
});`,
  },
  {
    title: 'Live camera',
    body: ['On Android, startCamera shows the back camera and reports each frame through onResult. The frames stay on the device.'],
    code: `qsvalpr.startCamera(alpr, { color: true },
  (result) => drawBoxes(result),
  (error) => showError(error.message));

// when the page closes
qsvalpr.stopCamera();`,
  },
  {
    title: 'Thresholds and region',
    body: [
      'score (default 0.5): minimum detection score. Higher finds fewer objects.',
      'minRecognitionScore (0.1): plates with a lower reading score are dropped.',
      'region: recognize only part of the image. Its four values are fractions (0 to 1) of the width and height.',
    ],
    code: `const part = await alpr.recognizePhoto(base64Jpeg, {
  region: { left: 0.2, top: 0.4, right: 0.8, bottom: 1.0 },
});`,
  },
  {
    title: 'Troubleshooting',
    body: [
      'License error (code "license"): the licence is missing, is for another application ID, or has expired.',
      'The live camera is blank: allow the camera for the app, and use a device.',
      'No plates found: lower score, or use a photo where the plate is larger.',
    ],
  },
];

@Component({
  standalone: true,
  selector: 'app-quickstart',
  imports: [CommonModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>Quickstart</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="intro">Read vehicles and license plates on the device, in a photo or a camera frame.</div>
      <div class="steps">
        <div class="step" *ngFor="let step of steps; let i = index">
          <div class="head">
            <span class="badge">{{ i + 1 }}</span>
            <span class="title">{{ step.title }}</span>
          </div>
          <p *ngFor="let line of step.body" class="body">{{ line }}</p>
          <pre *ngIf="step.code" class="code">{{ step.code }}</pre>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    .intro { color: #5C6070; font-size: 15px; padding: 16px 20px 0; }
    .steps { padding: 16px 20px 24px; display: flex; flex-direction: column; gap: 14px; }
    .step { background: #E0E2EC; border-radius: 16px; padding: 16px; }
    .head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
    .badge { width: 28px; height: 28px; border-radius: 14px; background: #2F74E0; color: #fff;
      display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; }
    .title { font-size: 17px; font-weight: 600; color: #161A24; }
    .body { font-size: 14px; color: #161A24; line-height: 20px; margin: 4px 0; }
    .code { background: #fff; border-radius: 10px; padding: 12px; margin: 8px 0 0; font-size: 12px;
      white-space: pre-wrap; overflow-x: auto; color: #161A24; }
  `],
})
export class QuickstartPage {
  steps = STEPS;
}
