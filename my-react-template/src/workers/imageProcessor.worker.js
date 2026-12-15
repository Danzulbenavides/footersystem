let footerBitmap = null;
let footerPosition = "bottom-left";

self.onmessage = async (event) => {
  const data = event.data || {};

  if (data.type === "init") {
    try {
      footerPosition = data.footerPosition;
      const response = await fetch(data.footerUrl);
      if (!response.ok)
        throw new Error(`Footer asset request failed (${response.status}).`);
      footerBitmap = await createImageBitmap(await response.blob());
      self.postMessage({ type: "ready" });
    } catch (error) {
      self.postMessage({ type: "init-error", message: error.message });
    }
    return;
  }

  if (data.type !== "process") return;

  const { requestId, file } = data;
  let photoBitmap;
  let canvas;
  try {
    if (!footerBitmap) throw new Error("Footer asset is not ready.");
    photoBitmap = await createImageBitmap(file);
    const width = photoBitmap.width;
    const height = photoBitmap.height;
    canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", {
      alpha: false,
      willReadFrequently: false,
    });
    if (!context) throw new Error("OffscreenCanvas 2D context is unavailable.");

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(photoBitmap, 0, 0, width, height);

    const footerAspectRatio = footerBitmap.height / footerBitmap.width;
    let footerWidth;
    let footerHeight;
    let footerX;
    let footerY;

    if (footerPosition === "bottom-banner") {
      footerWidth = width;
      footerHeight = footerWidth * footerAspectRatio;
      footerX = 0;
      footerY = height - footerHeight;
    } else {
      // Footer 1: 8% | Footer 3 (FLAMES): 7%
      const footerScale = footerPosition === "flames" ? 0.07 : 0.08;

      footerWidth = width * footerScale;
      footerHeight = footerWidth * footerAspectRatio;

      const padding = width * 0.02;
      footerX = padding;
      footerY = height - footerHeight - padding;
    }

    context.drawImage(
      footerBitmap,
      footerX,
      footerY,
      footerWidth,
      footerHeight,
    );
    const blob = await canvas.convertToBlob({ type: "image/png" });
    if (!blob) throw new Error("PNG encoding returned an empty result.");
    self.postMessage({ type: "result", requestId, blob });
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId,
      message: error.message || "Image processing failed.",
    });
  } finally {
    if (photoBitmap) photoBitmap.close();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
};
