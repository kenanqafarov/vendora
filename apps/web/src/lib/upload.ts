import { apiFetch } from "./api";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function uploadLocalImages(files: FileList | File[]): Promise<string[]> {
  const arr = Array.from(files);
  if (!arr.length) return [];

  const payload = await Promise.all(
    arr.map(async (f) => ({
      filename: f.name,
      dataUrl: await fileToDataUrl(f),
    }))
  );

  const res = await apiFetch<Array<{ filename: string; url: string }>>("/uploads", {
    method: "POST",
    body: JSON.stringify({ files: payload }),
  });

  return res.map((item) => item.url);
}

export async function deleteLocalImage(url: string): Promise<void> {
  const marker = "/api/v1/uploads/";
  const idx = url.indexOf(marker);
  if (idx === -1) return;
  const filename = url.slice(idx + marker.length);
  if (!filename) return;
  await apiFetch(`/uploads/${encodeURIComponent(filename)}`, {
    method: "DELETE",
  }).catch(() => {});
}
