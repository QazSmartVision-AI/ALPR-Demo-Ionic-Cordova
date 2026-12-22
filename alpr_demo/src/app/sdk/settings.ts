// Recognition settings, kept on the device. They are passed to every recognize call.
export interface Settings {
  /** Vehicle detection score (0..1). */
  score: number;
  /** Lowest plate reading score kept (0..1). */
  minRecognitionScore: number;
  color: boolean;
  makeModel: boolean;
  bodyStyle: boolean;
  country: boolean;
  /** Read plates only on vehicles. */
  inVehicleOnly: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  score: 0.5,
  minRecognitionScore: 0.1,
  color: false,
  makeModel: false,
  bodyStyle: false,
  country: false,
  inVehicleOnly: false,
};

const KEY = 'alpr-demo-settings';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // Storage can be unavailable; fall back to the defaults.
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Not persisted; the settings still apply for this session.
  }
}
