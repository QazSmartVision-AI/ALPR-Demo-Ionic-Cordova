// Vehicle and license plate recognition for Cordova / Ionic: the same SDK, models and results as the native
// libraries. Photos are recognized from base64 image data; the live camera reports each frame through a callback.
//
//   const alpr = await Alpr.create(license);
//   const result = await alpr.recognizePhoto(base64Jpeg, { color: true });
//   for (const plate of result.plates) console.log(plate.text);
//   await alpr.close();

var SERVICE = 'Qsvalpr';
var exec = require('cordova/exec');

/** Calls a native action and returns a promise. Native errors arrive as { code, message }. */
function call(action, args) {
  return new Promise(function (resolve, reject) {
    exec(resolve, function (err) {
      reject(err && typeof err === 'object' ? err : { code: 'engine', message: String(err) });
    }, SERVICE, action, args || []);
  });
}

/** Strips a data: URL prefix, so a FileReader result can be passed straight in. */
function base64Of(image) {
  var comma = image.indexOf(',');
  return image.indexOf('data:') === 0 && comma >= 0 ? image.substring(comma + 1) : image;
}

/** One engine. Create it once and reuse it; close it when you no longer need it. */
function Alpr(handle) {
  this.handle = handle;
}

/** Checks the licence and loads the models. Rejects with { code: 'license', message } when the licence is not valid. */
Alpr.create = function (license, threads) {
  return call('create', [license, threads || 4]).then(function (handle) {
    return new Alpr(handle);
  });
};

/** Recognizes the vehicles and plates in a JPEG or PNG, given as base64 (or a data: URL). */
Alpr.prototype.recognizePhoto = function (image, settings) {
  return call('recognize', [this.handle, base64Of(image), settings || {}]);
};

Alpr.prototype.close = function () {
  return call('close', [this.handle]);
};

/**
 * Starts the live camera (Android). Each frame's result goes to onResult; failures to onError. The camera turns the
 * app to landscape while it runs. Call stopCamera when the page closes.
 */
Alpr.startCamera = function (alpr, settings, onResult, onError) {
  exec(onResult, onError || function () {}, SERVICE, 'startCamera', [alpr.handle, settings || {}]);
};

Alpr.stopCamera = function () {
  return call('stopCamera', []);
};

module.exports = Alpr;
