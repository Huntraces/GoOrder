import path from 'path';
import crypto from 'crypto';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif',
]);

const REJECTED_EXTENSIONS = new Set([
  '.exe', '.bat', '.sh', '.jar', '.php', '.html', '.htm',
  '.js', '.jsx', '.ts', '.tsx', '.py', '.rb', '.pl',
  '.asp', '.aspx', '.jsp', '.cgi', '.com', '.scr',
  '.pif', '.application', '.gadget', '.msi', '.msp',
  '.hta', '.cpl', '.msc', '.reg', '.vbs', '.vbe',
  '.wsf', '.wsh', '.ps1', '.psm1', '.psd1',
  '.svg', '.svgz',
]);

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const DOUBLE_EXTENSION_PATTERN = /\.(jpg|jpeg|png|gif|webp)\.[a-zA-Z]{2,4}$/i;

const IMAGE_HEADER_SIGNATURES = {
  'image/jpeg': ['ffd8ff'],
  'image/png': ['89504e470d0a1a0a'],
  'image/gif': ['474946383961', '474946383761'],
  'image/webp': ['52494646'],
};

function detectMimeFromBuffer(buffer) {
  const header = buffer.slice(0, 12).toString('hex');
  for (const [mime, sigs] of Object.entries(IMAGE_HEADER_SIGNATURES)) {
    if (sigs.some(s => header.startsWith(s))) return mime;
  }
  return null;
}

export function validateImageBase64(base64String) {
  if (!base64String) return { valid: true };

  if (typeof base64String !== 'string') {
    return { valid: false, error: 'Invalid image format' };
  }

  const maxBase64Len = Math.ceil(MAX_FILE_SIZE * 4 / 3);
  if (base64String.length > maxBase64Len) {
    return { valid: false, error: 'Image exceeds maximum size of 5MB' };
  }

  const mimeMatch = base64String.match(/^data:(image\/(\w+));base64,/);
  if (!mimeMatch) {
    return { valid: false, error: 'Invalid image data format' };
  }

  const mime = mimeMatch[1];
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return { valid: false, error: `Unsupported image type: ${mime}. Allowed: JPEG, PNG, WebP, GIF` };
  }

  try {
    const base64Data = base64String.split(',')[1];
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length > MAX_FILE_SIZE) {
      return { valid: false, error: 'Image exceeds maximum size of 5MB' };
    }

    const detectedMime = detectMimeFromBuffer(buffer);
    if (!detectedMime) {
      return { valid: false, error: 'Unrecognized image format or corrupted file' };
    }
    if (detectedMime !== mime) {
      return { valid: false, error: 'Declared MIME type does not match actual file content - possible polyglot attack' };
    }

    const decompressionCheck = checkDecompressionBombRisk(buffer, detectedMime);
    if (!decompressionCheck.valid) {
      return decompressionCheck;
    }

    const dimensionCheck = estimateImageSafety(buffer, detectedMime);
    if (!dimensionCheck.valid) {
      return dimensionCheck;
    }
  } catch {
    return { valid: false, error: 'Invalid image data' };
  }

  return { valid: true };
}

function checkDecompressionBombRisk(buffer, mime) {
  if (mime === 'image/gif') {
    const frameCount = (buffer.length - 10) / 10;
    if (frameCount > 500) {
      return { valid: false, error: 'GIF contains too many frames - possible decompression bomb' };
    }
  }
  if (mime === 'image/webp') {
    const estimatedPixels = buffer.length * 4;
    if (estimatedPixels > 50_000_000) {
      return { valid: false, error: 'WebP image likely exceeds safe pixel dimensions' };
    }
  }
  return { valid: true };
}

function estimateImageSafety(buffer, mime) {
  if (mime === 'image/jpeg') {
    if (buffer.length > 0 && buffer[6] === 0x4A && buffer[7] === 0x46 && buffer[8] === 0x49 && buffer[9] === 0x46) {
      const width = buffer.readUInt16BE(6 + 8);
      const height = buffer.readUInt16BE(6 + 10);
      if (width > 10000 || height > 10000) {
        return { valid: false, error: 'Image dimensions exceed maximum allowed (10000x10000)' };
      }
    }
  }
  if (mime === 'image/png') {
    if (buffer.length >= 24) {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      if (width > 10000 || height > 10000) {
        return { valid: false, error: 'Image dimensions exceed maximum allowed (10000x10000)' };
      }
      const estimatedSize = width * height * 4;
      if (estimatedSize > 400_000_000) {
        return { valid: false, error: 'Image would decompress to an excessively large size' };
      }
    }
  }
  return { valid: true };
}

export function validateFilename(filename) {
  if (!filename || typeof filename !== 'string') {
    return { valid: false, error: 'Filename is required' };
  }

  if (filename.length > 255) {
    return { valid: false, error: 'Filename too long' };
  }

  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return { valid: false, error: 'Invalid filename (path traversal detected)' };
  }

  if (DOUBLE_EXTENSION_PATTERN.test(filename)) {
    return { valid: false, error: 'Double extensions are not allowed' };
  }

  const ext = path.extname(filename).toLowerCase();
  if (REJECTED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `File type "${ext}" is not allowed` };
  }

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `File extension "${ext}" is not supported. Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}` };
  }

  return { valid: true };
}

export function generateSecureFilename(originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
  const randomName = crypto.randomBytes(32).toString('hex');
  return `${randomName}${safeExt}`;
}

export function stripExifRecommendation() {
  return 'Install the "sharp" package (npm install sharp) and call sharp(input).withMetadata(false).toFile(output) on every uploaded image to strip EXIF metadata, re-encode the image, and prevent polyglot/hidden payload attacks. Add this to a post-upload processing pipeline.';
}
