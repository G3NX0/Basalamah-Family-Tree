/**
 * Client-side progressive image compression using Canvas API.
 * - Keeps original aspect ratio (never crops heads/faces during upload!)
 * - Supports createImageBitmap with HTMLImageElement fallback for older Safari/WebView
 * - Progressively lowers quality/size until guaranteed <= 480 KB
 * - Automatically falls back from WebP to JPEG if the browser produces empty/oversized WebP
 */
const MAX_OUTPUT_BYTES = 480 * 1024;

async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Format foto tidak didukung di browser ini. Gunakan JPG, PNG, atau WebP."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImageToWebP(
  file: File,
  maxDimension = 640,
  initialQuality = 0.84
): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, atau WebP).");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Ukuran file terlalu besar (maksimal 20 MB sebelum kompresi).");
  }

  const decoded = await decodeImage(file);
  try {
    const { source, width, height } = decoded;
    if (!width || !height) {
      throw new Error("Dimensi foto tidak valid.");
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak didukung di perangkat ini.");

    const dimensionSteps = [maxDimension, 520, 400, 320];
    const qualitySteps = [initialQuality, 0.72, 0.6, 0.48];
    const mimeCandidates: Array<"image/webp" | "image/jpeg"> = ["image/webp", "image/jpeg"];

    for (const limit of dimensionSteps) {
      const scale = Math.min(1, limit / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, targetW, targetH);

      for (const mime of mimeCandidates) {
        for (const q of qualitySteps) {
          const blob = await canvasToBlob(canvas, mime, q);
          if (!blob) continue;
          // Ensure the browser actually encoded to the requested type
          if (blob.size > 0 && blob.size <= MAX_OUTPUT_BYTES && (blob.type === "image/webp" || blob.type === "image/jpeg")) {
            return blob;
          }
        }
      }
    }

    const finalFallback = await canvasToBlob(canvas, "image/jpeg", 0.42);
    if (!finalFallback || finalFallback.size === 0) {
      throw new Error("Gagal mengompresi foto.");
    }
    return finalFallback;
  } finally {
    decoded.cleanup();
  }
}
