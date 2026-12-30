import crypto from 'crypto';

const MAX_IMAGE_DIMENSIONS = {
  'restaurant_logo': { width: 512, height: 512 },
  'menu_image': { width: 1920, height: 1080 },
  'profile_image': { width: 256, height: 256 },
  'qr_asset': { width: 1024, height: 1024 },
};

const MIN_IMAGE_DIMENSIONS = {
  'restaurant_logo': { width: 64, height: 64 },
  'menu_image': { width: 200, height: 150 },
  'profile_image': { width: 32, height: 32 },
  'qr_asset': { width: 100, height: 100 },
};

export function getImageTypeConfig(imageType) {
  const defaults = { maxWidth: 4096, maxHeight: 4096, minWidth: 1, minHeight: 1 };
  const max = MAX_IMAGE_DIMENSIONS[imageType] || defaults;
  const min = MIN_IMAGE_DIMENSIONS[imageType] || defaults;
  return { maxWidth: max.width, maxHeight: max.height, minWidth: min.width, minHeight: min.height };
}

export function validateImageDimensions(width, height, imageType = 'menu_image') {
  const config = getImageTypeConfig(imageType);
  if (width > config.maxWidth || height > config.maxHeight) {
    return { valid: false, error: `Image dimensions (${width}x${height}) exceed maximum (${config.maxWidth}x${config.maxHeight})` };
  }
  if (width < config.minWidth || height < config.minHeight) {
    return { valid: false, error: `Image dimensions (${width}x${height}) below minimum (${config.minWidth}x${config.minHeight})` };
  }
  return { valid: true };
}

export function validateAspectRatio(width, height, imageType = 'menu_image') {
  const config = getImageTypeConfig(imageType);
  if (width > 0 && height > 0) {
    const ratio = width / height;
    if (ratio > 10 || ratio < 0.1) {
      return { valid: false, error: 'Extreme aspect ratio detected - possible malformed image' };
    }
  }
  return { valid: true };
}

export function generateSecureFilename(originalName) {
  const ext = originalName.split('.').pop()?.toLowerCase() || 'jpg';
  const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
  const safeExt = allowedExts.has(ext) ? ext : 'jpg';
  return `${crypto.randomBytes(32).toString('hex')}.${safeExt}`;
}

export function checkDecompressionBomb(width, height, fileSize) {
  const totalPixels = width * height;
  const bytesPerPixel = 3;
  const estimatedDecodedSize = totalPixels * bytesPerPixel;
  const compressionRatio = estimatedDecodedSize / (fileSize || 1);
  if (compressionRatio > 100) {
    return { valid: false, error: 'Suspicious compression ratio - possible decompression bomb' };
  }
  if (totalPixels > 50_000_000) {
    return { valid: false, error: 'Image has too many pixels - possible decompression bomb' };
  }
  return { valid: true };
}

export function stripExifPlaceholder() {
  return { note: 'EXIF stripping should be performed post-upload using Sharp or Jimp. Install sharp and call sharp(input).withMetadata(false).toFile(output) on every uploaded image.' };
}
