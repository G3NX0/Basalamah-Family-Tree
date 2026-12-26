import { compressImageToWebP } from "./image-compress";

export async function uploadMemberPhoto(file: File): Promise<string> {
  const compressed = await compressImageToWebP(file, 400, 0.82);

  const metaRes = await fetch("/api/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contentType: compressed.type || "image/webp",
      size: compressed.size,
    }),
  });

  const meta = (await metaRes.json()) as {
    uploadUrl?: string;
    publicUrl?: string;
    error?: string;
  };

  if (!metaRes.ok || !meta.uploadUrl || !meta.publicUrl) {
    throw new Error(meta.error || "Gagal menyiapkan tautan unggah foto.");
  }

  const putRes = await fetch(meta.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": compressed.type || "image/webp" },
    body: compressed,
  });

  if (!putRes.ok) {
    throw new Error("Gagal mengunggah foto. Coba lagi.");
  }

  return meta.publicUrl;
}
