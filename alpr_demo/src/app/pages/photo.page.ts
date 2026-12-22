import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AlprService } from '../sdk/alpr.service';
import { AlprResult, Box, errorMessage } from '../sdk/alpr';
import { pickPhoto } from '../sdk/pick';
import { IONIC } from '../ui/ionic';

interface Overlay { left: number; top: number; width: number; height: number; text: string; color: string; }

@Component({
  standalone: true,
  selector: 'app-photo',
  imports: [CommonModule, ...IONIC],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>Recognize photo</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="busy" *ngIf="busy"><ion-spinner name="crescent"></ion-spinner><span>Reading…</span></div>
      <div class="error" *ngIf="error">{{ error }}</div>

      <div class="stage" *ngIf="photo">
        <img [src]="photo" alt="Selected photo" />
        <div class="box" *ngFor="let o of overlays"
             [style.left.%]="o.left" [style.top.%]="o.top" [style.width.%]="o.width" [style.height.%]="o.height"
             [style.borderColor]="o.color">
          <span class="tag" *ngIf="o.text" [style.background]="o.color">{{ o.text }}</span>
        </div>
      </div>

      <div class="actions" *ngIf="photo && !busy">
        <ion-button expand="block" fill="outline" (click)="pick('gallery')">
          <ion-icon slot="start" name="images-outline"></ion-icon>Another photo
        </ion-button>
      </div>

      <div class="results" *ngIf="result">
        <p class="meta">{{ result.plates.length }} plate(s), {{ result.vehicles.length }} vehicle(s) · {{ result.processingMs | number:'1.0-0' }} ms</p>

        <ion-list inset="true" *ngIf="result.plates.length">
          <ion-list-header>Plates</ion-list-header>
          <ion-item *ngFor="let p of result.plates">
            <ion-label>
              <h2 class="plate">{{ p.text }}</h2>
              <p>Score {{ p.score | number:'1.2-2' }} · reading {{ p.recognitionScore | number:'1.2-2' }}
                <ng-container *ngIf="p.country">· {{ p.country }}</ng-container>
                <ng-container *ngIf="p.needsReview">· check manually</ng-container>
              </p>
            </ion-label>
          </ion-item>
        </ion-list>

        <ion-list inset="true" *ngIf="result.vehicles.length">
          <ion-list-header>Vehicles</ion-list-header>
          <ion-item *ngFor="let v of result.vehicles; let i = index">
            <ion-icon slot="start" name="car-outline"></ion-icon>
            <ion-label>
              <h2>Vehicle {{ i + 1 }}</h2>
              <p>
                <ng-container *ngIf="v.color">{{ v.color.label }} · </ng-container>
                <ng-container *ngIf="v.makeModel">{{ v.makeModel.make }} {{ v.makeModel.model }} · </ng-container>
                <ng-container *ngIf="v.bodyStyle">{{ v.bodyStyle.label }} · </ng-container>
                score {{ v.score | number:'1.2-2' }}
              </p>
            </ion-label>
          </ion-item>
        </ion-list>

        <p class="empty" *ngIf="!result.plates.length && !result.vehicles.length">No vehicles or plates found.</p>
      </div>
    </ion-content>
  `,
  styles: [`
    .busy { display: flex; align-items: center; gap: 10px; padding: 12px 16px; }
    .error { color: var(--ion-color-danger); padding: 12px 16px; }
    .actions { padding: 8px 16px 0; }
    .stage { position: relative; margin: 8px 16px; border-radius: 12px; overflow: hidden; background: #000; }
    .stage img { display: block; width: 100%; height: auto; }
    .box { position: absolute; border: 3px solid; border-radius: 6px; box-sizing: border-box; }
    .tag { position: absolute; left: -3px; top: -24px; color: #fff; font-size: 12px; font-weight: 700;
      padding: 2px 6px; border-radius: 6px 6px 6px 0; white-space: nowrap; }
    .meta, .empty { text-align: center; color: var(--ion-color-medium); font-size: 14px; }
    .plate { font-family: monospace; font-size: 20px; font-weight: 700; letter-spacing: 1px; }
  `],
})
export class PhotoPage implements OnInit {
  busy = false;
  error = '';
  photo = '';
  result: AlprResult | null = null;
  overlays: Overlay[] = [];

  constructor(
    public alpr: AlprService,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  /** Opened from the Gallery card: the picker opens at once. */
  ngOnInit() {
    if (this.route.snapshot.queryParamMap.get('source') === 'gallery') this.pick('gallery');
  }

  async pick(source: 'camera' | 'gallery') {
    this.error = '';
    let base64: string | null;
    try {
      base64 = await pickPhoto(source);
    } catch (e) {
      this.error = errorMessage(e);
      this.cdr.detectChanges();
      return;
    }
    // Cancelled: with no photo yet, go back to the home screen, as the other demos do.
    if (!base64) {
      if (!this.photo) this.router.navigateByUrl('/home');
      return;
    }

    this.busy = true;
    this.photo = `data:image/jpeg;base64,${base64}`;
    this.result = null;
    this.overlays = [];
    this.cdr.detectChanges();
    try {
      await this.alpr.init();
      const result = await this.alpr.engineHandle().recognizePhoto(base64, this.alpr.settings);
      this.result = result;
      this.overlays = this.toOverlays(result);
    } catch (e) {
      this.error = errorMessage(e);
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  /** Boxes as percentages of the photo, so they line up at any display size. */
  private toOverlays(result: AlprResult): Overlay[] {
    const pct = (b: Box) => ({
      left: (b.left / result.width) * 100,
      top: (b.top / result.height) * 100,
      width: ((b.right - b.left) / result.width) * 100,
      height: ((b.bottom - b.top) / result.height) * 100,
    });
    const vehicles: Overlay[] = result.vehicles.map((v) => ({ ...pct(v.bounds), text: '', color: '#2F80ED' }));
    const plates: Overlay[] = result.plates.map((p) => ({ ...pct(p.bounds), text: p.text, color: '#1B7F3B' }));
    return [...vehicles, ...plates];
  }
}
