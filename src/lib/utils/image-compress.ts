/**
 * Client-side image compression using Canvas API.
 * Resizes/center-crops to max 400x400 WebP (< ~120 KB) so old phones and 3G stay fast.
 */
export async function compressImageToWebP(
  file: File,
  maxSize = 400,
  quality = 0.82
): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, atau WebP).");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Ukuran file terlalu besar (maksimal 15 MB sebelum kompresi).");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    const target = Math.min(maxSize, side);

    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak didukung di perangkat ini.");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", quality)
    );
    if (!blob) {
      throw new Error("Gagal mengompresi foto.");
    }
    return blob;
  } finally {
    bitmap.close();
  }
}
