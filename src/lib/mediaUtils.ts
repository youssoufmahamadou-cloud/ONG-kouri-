export const MAX_INLINE_MEDIA_CHARS = 250000;
export const MAX_GALLERY_PHOTO_CHARS = 180000;
export const MAX_VOICE_MEDIA_CHARS = 680000;

export async function compressImageToDataUrl(
  file: File,
  maxChars: number = MAX_INLINE_MEDIA_CHARS
): Promise<{
  dataUrl: string;
  sizeBytes: number;
  mimeType: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Veuillez sélectionner une image (JPEG, PNG ou WebP).');
  }

  const bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Impossible de lire cette image.'));
    };
    img.src = url;
  });

  const maxSides = [960, 720, 560, 420];
  const qualities = [0.68, 0.56, 0.44, 0.34];

  for (const maxSide of maxSides) {
    const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * ratio));
    const height = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Compression d’image impossible sur cet appareil.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= maxChars) {
        return {
          dataUrl,
          sizeBytes: Math.round((dataUrl.length * 3) / 4),
          mimeType: 'image/jpeg',
        };
      }
    }
  }

  throw new Error(
    'Cette photo reste trop lourde après compression. Essayez une image plus simple.'
  );
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Lecture audio impossible.'));
      }
    };
    reader.onerror = () => reject(new Error('Lecture audio impossible.'));
    reader.readAsDataURL(blob);
  });
}
