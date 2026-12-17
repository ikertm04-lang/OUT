export interface CutoutOptions {
  bbox?: number[]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  tolerance?: number; // 0..90, 0 disables background removal
  maxDimension?: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    img.src = src;
  });
}

export async function fileToBase64(file: File): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
      if (!match) {
        reject(new Error('Formato de imagen no válido.'));
        return;
      }
      resolve({ dataUrl, mimeType: match[1], base64: match[2] });
    };
    reader.onerror = () => reject(new Error('Error leyendo la imagen.'));
    reader.readAsDataURL(file);
  });
}

export async function compressForAI(dataUrl: string, maxDim = 960): Promise<{ base64: string; mimeType: string }> {
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas no disponible.');
  ctx.drawImage(img, 0, 0, w, h);
  const outUrl = canvas.toDataURL('image/jpeg', 0.85);
  return {
    mimeType: 'image/jpeg',
    base64: outUrl.split(',')[1] || '',
  };
}

/**
 * Smart garment cutout:
 * 1) Crops around Gemini-detected normalized bbox [ymin, xmin, ymax, xmax] with studio margin
 * 2) Runs border-connected flood fill to remove backdrop while preserving inner garment details
 * 3) Exports compact studio WebP/PNG data URL (under Firestore safe limits)
 */
export async function processGarmentCutout(
  dataUrl: string,
  options: CutoutOptions = {}
): Promise<string> {
  const img = await loadImage(dataUrl);
  const tolerance = options.tolerance ?? 36;
  const maxDim = options.maxDimension ?? 520;

  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (options.bbox && options.bbox.length === 4) {
    const [ymin, xmin, ymax, xmax] = options.bbox;
    if (ymax > ymin && xmax > xmin) {
      const padY = (ymax - ymin) * 0.08;
      const padX = (xmax - xmin) * 0.08;
      const ny0 = Math.max(0, ymin - padY) / 1000;
      const nx0 = Math.max(0, xmin - padX) / 1000;
      const ny1 = Math.min(1000, ymax + padY) / 1000;
      const nx1 = Math.min(1000, xmax + padX) / 1000;
      sx = Math.floor(nx0 * img.width);
      sy = Math.floor(ny0 * img.height);
      sw = Math.max(32, Math.floor((nx1 - nx0) * img.width));
      sh = Math.max(32, Math.floor((ny1 - ny0) * img.height));
    }
  }

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return dataUrl;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  if (tolerance > 0) {
    const imgData = ctx.getImageData(0, 0, dw, dh);
    const data = imgData.data;

    // Sample perimeter pixels to estimate background color
    const borderSamples: Array<[number, number, number]> = [];
    const stepX = Math.max(1, Math.floor(dw / 16));
    const stepY = Math.max(1, Math.floor(dh / 16));
    for (let x = 0; x < dw; x += stepX) {
      const topIdx = x * 4;
      const botIdx = ((dh - 1) * dw + x) * 4;
      borderSamples.push([data[topIdx], data[topIdx + 1], data[topIdx + 2]]);
      borderSamples.push([data[botIdx], data[botIdx + 1], data[botIdx + 2]]);
    }
    for (let y = 0; y < dh; y += stepY) {
      const leftIdx = (y * dw) * 4;
      const rightIdx = (y * dw + dw - 1) * 4;
      borderSamples.push([data[leftIdx], data[leftIdx + 1], data[leftIdx + 2]]);
      borderSamples.push([data[rightIdx], data[rightIdx + 1], data[rightIdx + 2]]);
    }

    const avgR = borderSamples.reduce((a, b) => a + b[0], 0) / borderSamples.length;
    const avgG = borderSamples.reduce((a, b) => a + b[1], 0) / borderSamples.length;
    const avgB = borderSamples.reduce((a, b) => a + b[2], 0) / borderSamples.length;

    const visited = new Uint8Array(dw * dh);
    const queue = new Int32Array(dw * dh);
    let head = 0;
    let tail = 0;

    const maxDistSq = tolerance * tolerance * 3.2;

    const colorDistSq = (pxIdx: number, refR: number, refG: number, refB: number) => {
      const i = pxIdx * 4;
      const dr = data[i] - refR;
      const dg = data[i + 1] - refG;
      const db = data[i + 2] - refB;
      return dr * dr + dg * dg + db * db;
    };

    const seed = (x: number, y: number) => {
      const idx = y * dw + x;
      if (!visited[idx] && colorDistSq(idx, avgR, avgG, avgB) <= maxDistSq * 1.4) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < dw; x++) {
      seed(x, 0);
      seed(x, dh - 1);
    }
    for (let y = 0; y < dh; y++) {
      seed(0, y);
      seed(dw - 1, y);
    }

    while (head < tail) {
      const curr = queue[head++];
      const x = curr % dw;
      const y = (curr - x) / dw;
      const ci = curr * 4;
      const cr = data[ci];
      const cg = data[ci + 1];
      const cb = data[ci + 2];

      data[ci + 3] = 0; // transparent background

      const neighbors = [
        x > 0 ? curr - 1 : -1,
        x < dw - 1 ? curr + 1 : -1,
        y > 0 ? curr - dw : -1,
        y < dh - 1 ? curr + dw : -1,
      ];

      for (const n of neighbors) {
        if (n >= 0 && !visited[n]) {
          // Adaptive edge comparison against both border mean & current neighbor
          const distBorder = colorDistSq(n, avgR, avgG, avgB);
          const distLocal = colorDistSq(n, cr, cg, cb);
          if (distBorder <= maxDistSq || distLocal <= maxDistSq * 0.25) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    }

    // Soften 1px fringe around transparent mask
    for (let y = 1; y < dh - 1; y++) {
      for (let x = 1; x < dw - 1; x++) {
        const idx = y * dw + x;
        if (data[idx * 4 + 3] > 0) {
          const emptyNeighbors =
            (data[(idx - 1) * 4 + 3] === 0 ? 1 : 0) +
            (data[(idx + 1) * 4 + 3] === 0 ? 1 : 0) +
            (data[(idx - dw) * 4 + 3] === 0 ? 1 : 0) +
            (data[(idx + dw) * 4 + 3] === 0 ? 1 : 0);
          if (emptyNeighbors >= 2) {
            data[idx * 4 + 3] = Math.round(data[idx * 4 + 3] * 0.55);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Export WebP with transparency (compact for Firestore, fallback to PNG)
  const webp = canvas.toDataURL('image/webp', 0.82);
  if (webp.startsWith('data:image/webp') && webp.length < 160000) {
    return webp;
  }
  const png = canvas.toDataURL('image/png');
  if (png.length < 180000) {
    return png;
  }
  // If PNG still exceeds threshold, place on clean white studio square and export compact JPEG
  const flatCanvas = document.createElement('canvas');
  flatCanvas.width = dw;
  flatCanvas.height = dh;
  const flatCtx = flatCanvas.getContext('2d');
  if (flatCtx) {
    flatCtx.fillStyle = '#FFFFFF';
    flatCtx.fillRect(0, 0, dw, dh);
    flatCtx.drawImage(canvas, 0, 0);
    return flatCanvas.toDataURL('image/jpeg', 0.82);
  }
  return webp;
}
