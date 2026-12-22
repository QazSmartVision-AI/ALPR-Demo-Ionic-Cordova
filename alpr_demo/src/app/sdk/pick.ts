// Picks a photo with cordova-plugin-camera and returns it as base64 (no data: prefix), ready for
// FaceImage.fromBase64. Returns null if the user cancels.

export type PhotoSource = 'camera' | 'gallery';

// cordova-plugin-camera numeric constants (avoids depending on the global `Camera` object).
const DATA_URL = 0;
const JPEG = 0;
const SOURCE_PHOTOLIBRARY = 0;
const SOURCE_CAMERA = 1;
const DIRECTION_FRONT = 1;

export function pickPhoto(source: PhotoSource): Promise<string | null> {
  const camera = (navigator as any).camera;
  if (!camera) return Promise.reject(new Error('Camera plugin not available.'));
  return new Promise((resolve, reject) => {
    camera.getPicture(
      // cordova-plugin-camera 8 returns a full data: URI; strip the prefix to raw base64.
      (result: string) =>
        resolve(result ? result.replace(/^data:[^;]+;base64,/, '') : null),
      (message: string) => {
        // The plugin reports a plain string on cancel; treat "cancel"/"no image" as null.
        if (/cancel|no image|selected/i.test(String(message))) resolve(null);
        else reject(new Error(String(message)));
      },
      {
        quality: 85,
        destinationType: DATA_URL,
        encodingType: JPEG,
        mediaType: 0,
        correctOrientation: true,
        sourceType: source === 'camera' ? SOURCE_CAMERA : SOURCE_PHOTOLIBRARY,
        cameraDirection: DIRECTION_FRONT,
        targetWidth: 1600,
        targetHeight: 1600,
      }
    );
  });
}
