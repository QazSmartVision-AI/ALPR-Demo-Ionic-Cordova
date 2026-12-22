// Types for the cordova-plugin-qsvalpr bridge (window.qsvalpr). Coordinates are pixels of the image or frame
// given by width and height.
import { Settings } from './settings';

export interface Box { left: number; top: number; right: number; bottom: number; }

export interface Label { label: string; score: number; make: string | null; model: string | null; }

export interface Vehicle {
  bounds: Box;
  score: number;
  color: Label | null;
  makeModel: Label | null;
  bodyStyle: Label | null;
}

export interface Plate {
  bounds: Box;
  score: number;
  text: string;
  recognitionScore: number;
  needsReview: boolean;
  country: string | null;
  region: string | null;
}

export interface AlprResult {
  width: number;
  height: number;
  processingMs: number;
  vehicles: Vehicle[];
  plates: Plate[];
}

export interface AlprError { code: string; message: string; }

export interface AlprEngine {
  recognizePhoto(image: string, settings?: Partial<Settings>): Promise<AlprResult>;
  close(): Promise<void>;
}

export interface QsvalprModule {
  create(license: string, threads?: number): Promise<AlprEngine>;
  startCamera(
    engine: AlprEngine,
    settings: Partial<Settings>,
    onResult: (result: AlprResult) => void,
    onError?: (error: AlprError) => void
  ): void;
  stopCamera(): Promise<void>;
}

/** The plugin module, once Cordova has loaded it. */
export function qsvalpr(): QsvalprModule {
  const module = (window as any).qsvalpr;
  if (!module) throw new Error('The ALPR plugin is not available. Run the app on a device or emulator.');
  return module as QsvalprModule;
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as AlprError).message);
  return String(e);
}
