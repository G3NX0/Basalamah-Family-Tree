import { compressImageToWebP } from "./image-compress";

export async function uploadMemberPhoto(file: File): Promise<string> {
  const compressed = await compressImageToWebP(file, 640, 0.84);
  const ext = compressed.type === "image/jpeg" ? "jpg" : "webp";
  const form = new FormData();
  form.append("file", new File([compressed], `avatar.${ext}`, { type: compressed.type || "image/webp" }));

  const res = await fetch("/api/upload-photo", {
    method: "POST",
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    publicUrl?: string;
    error?: string;
  };

  if (!res.ok || !data.publicUrl) {
    throw new Error(data.error || "Gagal mengunggah foto. Coba lagi.");
  }

  return data.publicUrl;
}
