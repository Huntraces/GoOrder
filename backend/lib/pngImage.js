import { deflateSync, inflateSync } from 'zlib';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('Invalid PNG signature');
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data.readUInt8(8);
      colorType = data.readUInt8(9);
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += length + 12;
  }
  if (!width || !height) throw new Error('PNG has no image data');
  if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);

  const channels = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 4 ? 2 : 4;
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(height * stride);

  let inPos = 0;
  let prevStart = -stride;
  for (let y = 0; y < height; y++) {
    const filter = raw[inPos++];
    const rowStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const byte = raw[inPos++];
      const a = x >= channels ? px[rowStart + x - channels] : 0;
      const b = prevStart >= 0 ? px[prevStart + x] : 0;
      const c = x >= channels && prevStart >= 0 ? px[prevStart + x - channels] : 0;
      let val = byte;
      if (filter === 1) val = byte + a;
      else if (filter === 2) val = byte + b;
      else if (filter === 3) val = byte + ((a + b) >> 1);
      else if (filter === 4) val = byte + paeth(a, b, c);
      px[rowStart + x] = val & 0xFF;
    }
    prevStart = rowStart;
  }

  const rgba = Buffer.alloc(width * height * 4);
  if (colorType === 6) {
    px.copy(rgba);
  } else if (colorType === 2) {
    for (let i = 0, j = 0; i < px.length; i += 3, j += 4) {
      rgba[j] = px[i];
      rgba[j + 1] = px[i + 1];
      rgba[j + 2] = px[i + 2];
      rgba[j + 3] = 255;
    }
  } else if (colorType === 4) {
    for (let i = 0, j = 0; i < px.length; i += 2, j += 4) {
      rgba[j] = px[i];
      rgba[j + 1] = px[i];
      rgba[j + 2] = px[i];
      rgba[j + 3] = px[i + 1];
    }
  } else {
    for (let i = 0, j = 0; i < px.length; i += 1, j += 4) {
      rgba[j] = px[i];
      rgba[j + 1] = px[i];
      rgba[j + 2] = px[i];
      rgba[j + 3] = 255;
    }
  }

  return { width, height, rgba };
}

export function resizeRgba(rgba, srcW, srcH, dstW, dstH) {
  const out = Buffer.alloc(dstW * dstH * 4);
  for (let dy = 0; dy < dstH; dy++) {
    const sy0 = Math.floor((dy * srcH) / dstH);
    const sy1 = Math.max(sy0 + 1, Math.floor(((dy + 1) * srcH) / dstH));
    for (let dx = 0; dx < dstW; dx++) {
      const sx0 = Math.floor((dx * srcW) / dstW);
      const sx1 = Math.max(sx0 + 1, Math.floor(((dx + 1) * srcW) / dstW));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * srcW + sx) * 4;
          r += rgba[i];
          g += rgba[i + 1];
          b += rgba[i + 2];
          a += rgba[i + 3];
          n++;
        }
      }
      const o = (dy * dstW + dx) * 4;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
      out[o + 3] = Math.round(a / n);
    }
  }
  return out;
}

export function cropRgba(rgba, width, height, threshold = 10) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0 || maxY < 0) return { rgba, width, height };
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const srcStart = ((minY + y) * width + minX) * 4;
    rgba.copy(out, y * cw * 4, srcStart, srcStart + cw * 4);
  }
  return { rgba: out, width: cw, height: ch };
}

export function pngToPdfImage(buffer, maxWidth = 300) {
  const decoded = decodePng(buffer);
  const { width, height, rgba } = cropRgba(decoded.rgba, decoded.width, decoded.height);
  const scale = Math.min(1, maxWidth / width);
  const dstW = Math.max(1, Math.round(width * scale));
  const dstH = Math.max(1, Math.round(height * scale));
  const resized = dstW === width && dstH === height ? rgba : resizeRgba(rgba, width, height, dstW, dstH);

  const rgb = Buffer.alloc(dstW * dstH * 3);
  const alpha = Buffer.alloc(dstW * dstH);
  for (let i = 0, j = 0; i < resized.length; i += 4, j += 3) {
    rgb[j] = resized[i];
    rgb[j + 1] = resized[i + 1];
    rgb[j + 2] = resized[i + 2];
    alpha[Math.floor(i / 4)] = resized[i + 3];
  }

  return {
    width: dstW,
    height: dstH,
    rgb: deflateSync(rgb),
    alpha: deflateSync(alpha),
  };
}
