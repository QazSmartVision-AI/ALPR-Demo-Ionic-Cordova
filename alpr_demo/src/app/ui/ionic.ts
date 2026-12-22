// Shared Ionic standalone components and icon registration, so each page can do
// `imports: [CommonModule, ...IONIC]` instead of listing every component.
import {
  IonApp, IonRouterOutlet, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton,
  IonContent, IonList, IonItem, IonLabel, IonIcon, IonChip, IonSpinner, IonToggle, IonRange, IonListHeader,
  IonNote,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline, bookOutline, carOutline, cameraOutline, hourglassOutline, imagesOutline,
  settingsOutline, shieldCheckmarkOutline, chevronForwardOutline, closeOutline, videocamOutline,
} from 'ionicons/icons';

export const IONIC = [
  IonApp, IonRouterOutlet, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton,
  IonContent, IonList, IonItem, IonLabel, IonIcon, IonChip, IonSpinner, IonToggle, IonRange, IonListHeader,
  IonNote,
];

/** Registers the ionicons the app uses (call once at bootstrap). */
export function registerAppIcons(): void {
  addIcons({
    alertCircleOutline, bookOutline, carOutline, cameraOutline, hourglassOutline, imagesOutline,
    settingsOutline, shieldCheckmarkOutline, chevronForwardOutline, closeOutline, videocamOutline,
  });
}
