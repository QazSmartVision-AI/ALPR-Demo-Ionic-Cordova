import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlprService } from '../sdk/alpr.service';
import { Settings } from '../sdk/settings';
import { IONIC } from '../ui/ionic';

@Component({
  standalone: true,
  selector: 'app-settings',
  imports: [CommonModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>Settings</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-list inset="true">
        <ion-list-header>Detection</ion-list-header>
        <ion-item>
          <ion-label>
            <h3>Vehicle score threshold</h3>
            <p>Vehicles below this score are dropped</p>
          </ion-label>
          <ion-note slot="end">{{ s.score | number:'1.2-2' }}</ion-note>
        </ion-item>
        <ion-item>
          <ion-range [min]="0.1" [max]="0.95" [step]="0.05" [value]="s.score"
                     (ionChange)="set('score', $any($event).detail.value)"></ion-range>
        </ion-item>
        <ion-item>
          <ion-label>
            <h3>Minimum plate reading score</h3>
            <p>Plates read below this score are dropped</p>
          </ion-label>
          <ion-note slot="end">{{ s.minRecognitionScore | number:'1.2-2' }}</ion-note>
        </ion-item>
        <ion-item>
          <ion-range [min]="0" [max]="0.9" [step]="0.05" [value]="s.minRecognitionScore"
                     (ionChange)="set('minRecognitionScore', $any($event).detail.value)"></ion-range>
        </ion-item>
        <ion-item>
          <ion-toggle [checked]="s.inVehicleOnly" (ionChange)="set('inVehicleOnly', $any($event).detail.checked)">
            Plates on vehicles only
          </ion-toggle>
        </ion-item>
      </ion-list>

      <ion-list inset="true">
        <ion-list-header>Also report</ion-list-header>
        <ion-item>
          <ion-toggle [checked]="s.color" (ionChange)="set('color', $any($event).detail.checked)">Vehicle color</ion-toggle>
        </ion-item>
        <ion-item>
          <ion-toggle [checked]="s.makeModel" (ionChange)="set('makeModel', $any($event).detail.checked)">Make and model</ion-toggle>
        </ion-item>
        <ion-item>
          <ion-toggle [checked]="s.bodyStyle" (ionChange)="set('bodyStyle', $any($event).detail.checked)">Body style</ion-toggle>
        </ion-item>
        <ion-item>
          <ion-toggle [checked]="s.country" (ionChange)="set('country', $any($event).detail.checked)">Plate country</ion-toggle>
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
export class SettingsPage {
  constructor(public alpr: AlprService) {}

  get s(): Settings {
    return this.alpr.settings;
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]) {
    this.alpr.updateSettings({ [key]: value } as Partial<Settings>);
  }
}
