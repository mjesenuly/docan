/** Shrinks a phone photo in the browser before upload: long side ≤ 1200 px, WebP (JPEG fallback). */
export async function shrinkPhoto(file: File, maxSide = 1200): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.82));
  const webp = await toBlob('image/webp');
  // Older Safari silently returns PNG for unsupported WebP; fall back to JPEG then.
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await toBlob('image/jpeg');
  if (!jpeg) throw new Error('Не удалось обработать фото');
  return jpeg;
}

export async function uploadPhoto(blob: Blob): Promise<string> {
  const res = await fetch('/api/v1/me/images', { method: 'POST', body: blob, headers: { 'content-type': blob.type }, credentials: 'include' });
  if (res.status === 415) throw new Error('Этот файл не похож на фото. Выберите JPEG, PNG или WebP.');
  if (res.status === 413) throw new Error('Фото слишком большое.');
  if (!res.ok) throw new Error('Не получилось загрузить фото. Попробуйте ещё раз.');
  return ((await res.json()) as { url: string }).url;
}
