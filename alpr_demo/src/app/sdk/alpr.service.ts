import { Injectable } from '@angular/core';
import { ANDROID_LICENSE, IOS_LICENSE } from './licenses';
import { AlprEngine, qsvalpr } from './alpr';
import { Settings, loadSettings, saveSettings } from './settings';

/** Waits for Cordova's deviceready event (outside Cordova, resolves at once). */
function deviceReady(): Promise<void> {
  return new Promise((resolve) => {
    if ((window as any).cordova) document.addEventListener('deviceready', () => resolve(), { once: true });
    else resolve();
  });
}

/** Owns the one ALPR engine and the settings. */
@Injectable({ providedIn: 'root' })
export class AlprService {
  settings: Settings = loadSettings();
  licenseActivated = false;
  private engine?: AlprEngine;
  private initPromise?: Promise<void>;

  /** Creates the engine once (checks the licence and loads the models). */
  init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    await deviceReady();
    // The licence is for this app's application id (Android) or bundle identifier (iOS).
    const ios = (window as any).cordova?.platformId === 'ios';
    this.engine = await qsvalpr().create(ios ? IOS_LICENSE : ANDROID_LICENSE, 4);
    this.licenseActivated = true;
  }

  engineHandle(): AlprEngine {
    if (!this.engine) throw new Error('The ALPR engine is not ready yet.');
    return this.engine;
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
  }
}
