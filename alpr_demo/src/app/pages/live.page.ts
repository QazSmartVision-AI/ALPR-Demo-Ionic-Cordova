import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlprService } from '../sdk/alpr.service';
import { AlprError, AlprResult, Box, Vehicle, errorMessage, qsvalpr } from '../sdk/alpr';
import { IONIC } from '../ui/ionic';

interface Overlay { x: number; y: number; w: number; h: number; text: string; color: string; }

@Component({
  standalone: true,
  selector: 'app-live',
  imports: [CommonModule, ...IONIC],
  template: `
    <ion-content [fullscreen]="true" [scrollY]="false">
      <!-- The camera preview is drawn behind the transparent WebView; the boxes are drawn over it. -->
      <div class="overlay">
        <div class="box" *ngFor="let o of boxes"
             [style.left.px]="o.x" [style.top.px]="o.y" [style.width.px]="o.w" [style.height.px]="o.h"
             [style.borderColor]="o.color">
          <span class="tag" *ngIf="o.text" [style.background]="o.color">{{ o.text }}</span>
        </div>

        <div class="topbar">
          <button class="glass" (click)="done()"><ion-icon name="close-outline"></ion-icon></button>
          <div class="pill-top" *ngIf="fps">{{ fps }} ms</div>
        </div>

        <div class="err" *ngIf="error">{{ error }}</div>
        <div class="hint" *ngIf="!error && !plates.length && !vehicleInfo.length">Point the camera at a vehicle</div>

        <div class="panel" *ngIf="plates.length || vehicleInfo.length">
          <div class="info" *ngIf="vehicleInfo.length">
            <span class="chip" *ngFor="let t of vehicleInfo">{{ t }}</span>
          </div>
          <div class="plates">
            <div class="plate" *ngFor="let p of plates">
              <span class="text">{{ p.text }}</span>
              <span class="country" *ngIf="p.country">{{ p.country }}</span>
              <span class="score">{{ p.score * 100 | number:'1.0-0' }}%</span>
            </div>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    .overlay { position: absolute; inset: 0; }
    .box { position: absolute; border: 3px solid; border-radius: 10px; box-sizing: border-box; }
    .tag { position: absolute; left: -3px; top: -24px; color: #fff; font-size: 13px; font-weight: 700;
      padding: 2px 6px; border-radius: 6px 6px 6px 0; white-space: nowrap; }
    .topbar { position: absolute; top: calc(env(safe-area-inset-top) + 10px); left: 0; right: 0;
      display: flex; align-items: center; justify-content: space-between; padding: 0 12px; }
    .glass { width: 44px; height: 44px; border-radius: 22px; background: rgba(0,0,0,.42); border: none;
      display: flex; align-items: center; justify-content: center; }
    .glass ion-icon { color: #fff; font-size: 22px; }
    .pill-top { background: rgba(0,0,0,.45); color: #fff; border-radius: 100px; padding: 6px 12px; font-size: 13px; }
    .hint, .err { position: absolute; top: calc(env(safe-area-inset-top) + 68px); left: 50%;
      transform: translateX(-50%); background: rgba(0,0,0,.55); color: #fff; padding: 8px 16px;
      border-radius: 100px; font-size: 15px; white-space: nowrap; }
    .err { background: rgba(140,20,20,.75); white-space: normal; max-width: 90%; }
    .panel { position: absolute; left: 12px; right: 12px; bottom: calc(env(safe-area-inset-bottom) + 12px);
      padding: 12px 16px; border-radius: 20px; background: rgba(16,20,24,.85);
      border: 1px solid rgba(255,255,255,.15); display: flex; flex-direction: column; gap: 8px; }
    .plate { background: rgba(255,255,255,.12); border-radius: 10px; padding: 6px 10px; display: flex; gap: 8px; }
    .plate .text { color: #fff; font-family: monospace; font-size: 20px; font-weight: 700; letter-spacing: 1px; }
    .plate .score { color: #6DD58C; font-size: 13px; align-self: center; }
    .plate .country { color: rgba(255,255,255,.75); font-size: 12px; align-self: center; }
    .info { width: 100%; display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { background: rgba(47,116,224,.9); color: #fff; border-radius: 100px; padding: 4px 10px; font-size: 13px; font-weight: 600; }
    .plates { display: flex; flex-wrap: wrap; gap: 8px; }
  `],
})
export class LivePage implements OnInit, OnDestroy {
  boxes: Overlay[] = [];
  /** The plates in the current frame, best first. */
  plates: { text: string; score: number; country: string | null }[] = [];
  /** The best vehicle in the current frame, as chips: colour, make and model, body style. */
  vehicleInfo: string[] = [];
  fps = 0;
  error = '';
  private running = false;

  constructor(public alpr: AlprService, private cdr: ChangeDetectorRef) {}

  async ngOnInit() {
    document.body.classList.add('camera-active');
    try {
      await this.alpr.init();
      this.start();
    } catch (e) {
      this.error = errorMessage(e);
    }
    this.cdr.detectChanges();
  }

  ngOnDestroy() {
    this.stop();
  }

  private start() {
    this.running = true;
    qsvalpr().startCamera(
      this.alpr.engineHandle(),
      this.alpr.settings,
      (result) => this.onResult(result),
      (err: AlprError) => {
        this.error = err.message;
        this.cdr.detectChanges();
      }
    );
  }

  private stop() {
    document.body.classList.remove('camera-active');
    if (this.running) {
      this.running = false;
      qsvalpr().stopCamera().catch(() => {});
    }
  }

  done() {
    window.history.back();
  }

  /** The vehicle details that were switched on in Settings, as short texts. */
  private describe(v: Vehicle): string[] {
    const parts: string[] = [];
    if (v.color) parts.push(v.color.label);
    if (v.makeModel) {
      const name = [v.makeModel.make, v.makeModel.model].filter(Boolean).join(' ');
      if (name) parts.push(name);
    }
    if (v.bodyStyle) parts.push(v.bodyStyle.label);
    return parts;
  }

  private onResult(result: AlprResult) {
    if (!this.running) return;
    // The camera fills the screen (centre crop), so scale the frame the same way.
    const screenW = window.innerWidth;
    const screenH = window.innerHeight;
    const scale = Math.max(screenW / result.width, screenH / result.height);
    const offX = (screenW - result.width * scale) / 2;
    const offY = (screenH - result.height * scale) / 2;
    const toBox = (b: Box, text: string, color: string): Overlay => ({
      x: offX + b.left * scale,
      y: offY + b.top * scale,
      w: (b.right - b.left) * scale,
      h: (b.bottom - b.top) * scale,
      text,
      color,
    });

    this.fps = Math.round(result.processingMs);
    this.boxes = [
      ...result.vehicles.map((v) => toBox(v.bounds, this.describe(v).join(' · '), '#2F80ED')),
      ...result.plates.map((p) => toBox(p.bounds, p.text, '#6DD58C')),
    ];
    const bestVehicle = [...result.vehicles].sort((a, b) => b.score - a.score)[0];
    this.vehicleInfo = bestVehicle ? this.describe(bestVehicle) : [];
    this.plates = [...result.plates]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((p) => ({ text: p.text, score: p.score, country: p.country }));
    this.cdr.detectChanges();
  }
}
