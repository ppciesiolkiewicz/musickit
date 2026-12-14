// attunr on a UG tab page, before UG's own code: UG's player draws an official or Pro tab with WebGL, which throws
// each frame away once it's on the screen. Keep it, so the overlay can find the red playback line in the canvas and
// put the names of the notes above it. Nothing else changes.
//
// Source: musickit scripts/ug-theory/early.js. `npm run ug-theory` copies it into every extension that carries the overlay.
(() => {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    if (type === "webgl2") options = { ...options, preserveDrawingBuffer: true };
    return getContext.call(this, type, options);
  };
})();
