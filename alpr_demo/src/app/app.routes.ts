import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', loadComponent: () => import('./pages/home.page').then((m) => m.HomePage) },
  { path: 'photo', loadComponent: () => import('./pages/photo.page').then((m) => m.PhotoPage) },
  { path: 'live', loadComponent: () => import('./pages/live.page').then((m) => m.LivePage) },
  { path: 'settings', loadComponent: () => import('./pages/settings.page').then((m) => m.SettingsPage) },
  { path: 'quickstart', loadComponent: () => import('./pages/quickstart.page').then((m) => m.QuickstartPage) },
];
