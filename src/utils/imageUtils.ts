/**
 * Resize and crop an uploaded photo file to a compact 3:4 portrait JPEG Data URL
 * suitable for localStorage & Firestore user profiles.
 */
export async function processFormalPhotoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Berkas harus berupa gambar (JPG, PNG, atau WEBP).');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran berkas foto maksimal 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  // Target formal 3x4 portrait dimensions (240x320)
  const targetWidth = 240;
  const targetHeight = 320;
  const targetRatio = targetWidth / targetHeight;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return dataUrl;
  }

  // Center-crop source image to match 3:4 portrait ratio
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  const srcRatio = srcWidth / srcHeight;

  let sx = 0;
  let sy = 0;
  let sWidth = srcWidth;
  let sHeight = srcHeight;

  if (srcRatio > targetRatio) {
    // Source is wider than 3:4
    sWidth = srcHeight * targetRatio;
    sx = (srcWidth - sWidth) / 2;
  } else if (srcRatio < targetRatio) {
    // Source is taller than 3:4
    sHeight = srcWidth / targetRatio;
    sy = (srcHeight - sHeight) / 2;
  }

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL('image/jpeg', 0.85);
}

/**
 * Resize an uploaded WFH/WFA proof photo into a compact JPEG Data URL
 * while preserving the original aspect ratio.
 */
export async function processProofPhotoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Foto bukti harus berupa gambar (JPG, PNG, atau WEBP).');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran berkas foto bukti maksimal 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto bukti.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  const maxDimension = 640;

  let targetWidth = srcWidth;
  let targetHeight = srcHeight;
  if (srcWidth > maxDimension || srcHeight > maxDimension) {
    if (srcWidth >= srcHeight) {
      targetWidth = maxDimension;
      targetHeight = Math.round((srcHeight / srcWidth) * maxDimension);
    } else {
      targetHeight = maxDimension;
      targetWidth = Math.round((srcWidth / srcHeight) * maxDimension);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, targetWidth);
  canvas.height = Math.max(1, targetHeight);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return dataUrl;
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.78);
}

