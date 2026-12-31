import jsQR from "jsqr";
import { parseKhqrDetails } from "./khqr";

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image file. Please upload a PNG, JPG, or WebP screenshot."));
    };
    img.src = objectUrl;
  });
}

function scanRegionWithJsQr(img, sx, sy, sw, sh, maxDim) {
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return "";
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const decoded = jsQR(imageData.data, width, height, {
    inversionAttempts: "attemptBoth"
  });
  return decoded?.data ? String(decoded.data).trim() : "";
}

async function tryNativeBarcodeDetector(img) {
  if (typeof window === "undefined" || typeof window.BarcodeDetector !== "function") {
    return "";
  }
  try {
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    const barcodes = await detector.detect(img);
    if (Array.isArray(barcodes) && barcodes.length > 0) {
      for (const code of barcodes) {
        const raw = String(code?.rawValue || "").trim();
        if (raw.startsWith("000201")) {
          return raw;
        }
      }
      return String(barcodes[0]?.rawValue || "").trim();
    }
  } catch {
    // Fall back to jsQR if native BarcodeDetector fails on this platform.
  }
  return "";
}

export async function decodeKhqrImageFile(file) {
  if (!file) {
    throw new Error("Please select an image file.");
  }
  if (!String(file.type || "").startsWith("image/")) {
    throw new Error("Only image files (PNG, JPG, WebP) are supported.");
  }

  const img = await loadImageFromFile(file);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) {
    throw new Error("Uploaded image appears empty or corrupted.");
  }

  let rawText = await tryNativeBarcodeDetector(img);

  if (!rawText) {
    // Try multiple scales and common ABA Mobile / Bakong screenshot crop regions
    const attempts = [
      [0, 0, iw, ih, 1400],
      [0, 0, iw, ih, 850],
      [Math.round(iw * 0.08), Math.round(ih * 0.15), Math.round(iw * 0.84), Math.round(ih * 0.7), 1000],
      [Math.round(iw * 0.1), Math.round(ih * 0.28), Math.round(iw * 0.8), Math.round(ih * 0.58), 900],
      [0, 0, iw, ih, 520]
    ];

    for (const [sx, sy, sw, sh, maxDim] of attempts) {
      if (sw < 20 || sh < 20) {
        continue;
      }
      const found = scanRegionWithJsQr(img, sx, sy, sw, sh, maxDim);
      if (found) {
        rawText = found;
        break;
      }
    }
  }

  if (!rawText) {
    throw new Error(
      "No QR code found in this image. Try cropping closer to the QR square or uploading a clearer ABA / Bakong screenshot."
    );
  }

  let details;
  try {
    details = parseKhqrDetails(rawText);
  } catch (error) {
    throw new Error(
      `QR code was read, but it is not a valid Cambodia KHQR (${error?.message || "invalid format"}).`
    );
  }

  return details;
}
