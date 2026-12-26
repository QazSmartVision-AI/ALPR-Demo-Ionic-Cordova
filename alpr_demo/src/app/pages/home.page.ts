import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AlprService } from '../sdk/alpr.service';
import { errorMessage } from '../sdk/alpr';
import { IONIC } from '../ui/ionic';

@Component({
  standalone: true,
  selector: 'app-home',
  imports: [CommonModule, ...IONIC],
  template: `
    <ion-content [fullscreen]="true">
      <div class="header">
        <div class="top">
          <div class="brand-row">
            <img src="assets/logo.png" class="logo" alt="QazSmartVision" />
            <span class="brand-name">QazSmartVision.AI</span>
          </div>
          <button class="settings" aria-label="Settings" (click)="go('/settings')">
            <ion-icon name="settings-outline"></ion-icon>
          </button>
        </div>
        <h1 class="title">ALPR Demo</h1>
        <p class="tagline">On-device vehicle and license plate recognition</p>
      </div>

      <div class="cards">
        <button class="card" (click)="go('/live')">
          <span class="ic"><ion-icon name="camera-outline"></ion-icon></span>
          <span class="meta">
            <span class="t">Live camera</span>
            <span class="s">Read vehicles and plates from the camera</span>
          </span>
          <ion-icon class="chev" name="chevron-forward-outline"></ion-icon>
        </button>

        <button class="card" (click)="go('/photo', 'gallery')">
          <span class="ic"><ion-icon name="images-outline"></ion-icon></span>
          <span class="meta">
            <span class="t">Gallery</span>
            <span class="s">Choose a photo with vehicles or plates</span>
          </span>
          <ion-icon class="chev" name="chevron-forward-outline"></ion-icon>
        </button>

        <button class="card" (click)="go('/quickstart')">
          <span class="ic"><ion-icon name="book-outline"></ion-icon></span>
          <span class="meta">
            <span class="t">Quickstart</span>
            <span class="s">How to add the SDK and read a first result</span>
          </span>
          <ion-icon class="chev" name="chevron-forward-outline"></ion-icon>
        </button>

        <div class="card static">
          <span class="ic" [class.ok]="licenseOk" [class.bad]="ready && !licenseOk">
            <ion-icon [name]="licenseIcon"></ion-icon>
          </span>
          <span class="meta">
            <span class="t">License</span>
            <span class="s" [class.live]="licenseOk" [class.spoof]="ready && !licenseOk">{{ licenseText }}</span>
          </span>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --navy: #0A2A5C; --bright: #2F74E0; --live: #1B7F3B; --spoof: #BA1A1A; }
    ion-content { --background: #F8F9FF; }
    .header {
      background: linear-gradient(135deg, var(--navy), var(--bright));
      border-radius: 0 0 28px 28px;
      padding: calc(env(safe-area-inset-top) + 18px) 24px 32px;
    }
    .top { display: flex; align-items: center; justify-content: space-between; }
    .brand-row { display: flex; align-items: center; gap: 10px; }
    .logo { width: 30px; height: 30px; border-radius: 7px; }
    .brand-name { color: #fff; font-size: 16px; font-weight: 700; }
    .settings { width: 44px; height: 44px; border: none; border-radius: 22px; background: transparent;
      display: flex; align-items: center; justify-content: center; }
    .settings ion-icon { color: #fff; font-size: 24px; }
    .title { color: #fff; font-size: 30px; font-weight: 700; margin: 16px 0 0; }
    .tagline { color: rgba(255,255,255,.9); font-size: 16px; margin: 6px 0 0; }
    .cards { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
    .card { width: 100%; text-align: left; background: #E0E2EC; border: none; border-radius: 20px;
      padding: 20px; display: flex; align-items: center; font: inherit; color: inherit; }
    .ic { width: 52px; height: 52px; border-radius: 26px; background: #D8E2FF; margin-right: 16px;
      display: flex; align-items: center; justify-content: center; flex: none; }
    .ic ion-icon { font-size: 24px; color: var(--navy); }
    .ic.ok { background: rgba(27,127,59,.15); } .ic.ok ion-icon { color: var(--live); }
    .ic.bad { background: rgba(186,26,26,.15); } .ic.bad ion-icon { color: var(--spoof); }
    .meta { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .t { font-size: 17px; font-weight: 600; color: #191C20; }
    .s { font-size: 14px; color: #5C6070; margin-top: 2px; }
    .s.live { color: var(--live); } .s.spoof { color: var(--spoof); }
    .chev { color: #5C6070; font-size: 18px; flex: none; margin-left: 8px; }
  `],
})
export class HomePage implements OnInit {
  ready = false;
  licenseOk = false;
  error = '';

  constructor(public alpr: AlprService, private router: Router, private cdr: ChangeDetectorRef) {}

  get licenseIcon(): string {
    if (!this.ready) return 'hourglass-outline';
    return this.licenseOk ? 'shield-checkmark-outline' : 'alert-circle-outline';
  }

  get licenseText(): string {
    if (!this.ready) return 'Checking…';
    return this.licenseOk ? 'Activated' : `Not activated · ${this.error}`;
  }

  async ngOnInit() {
    try {
      await this.alpr.init();
      this.licenseOk = this.alpr.licenseActivated;
    } catch (e) {
      this.error = errorMessage(e);
    }
    this.ready = true;
    this.cdr.detectChanges();
  }

  /** Opens a screen. The gallery opens the photo picker straight away, as in the other demos. */
  go(path: string, source?: 'gallery') {
    this.router.navigate([path], { queryParams: source ? { source } : {} });
  }
}
