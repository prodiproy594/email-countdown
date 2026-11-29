const { GIFEncoder, applyPalette } = require('gifenc');

const GLYPHS = {
  '0': [[1,0,3,0],[3,0,4,1],[4,1,4,5],[4,5,3,6],[3,6,1,6],[1,6,0,5],[0,5,0,1],[0,1,1,0]],
  '1': [[1,1.2,2.2,0],[2.2,0,2.2,6],[0.8,6,3.6,6]],
  '2': [[0.2,1.2,1,0],[1,0,3,0],[3,0,4,1],[4,1,4,2],[4,2,0,6],[0,6,4,6]],
  '3': [[0.2,0.8,1,0],[1,0,3,0],[3,0,4,1],[4,1,4,2],[4,2,3,2.9],[1.6,2.9,3,2.9],[3,2.9,4,3.8],[4,3.8,4,5],[4,5,3,6],[3,6,1,6],[1,6,0.2,5.2]],
  '4': [[3.2,6,3.2,0],[3.2,0,0,4.2],[0,4.2,4,4.2]],
  '5': [[3.8,0,0.4,0],[0.4,0,0.2,2.6],[0.2,2.6,3,2.6],[3,2.6,4,3.6],[4,3.6,4,5],[4,5,3,6],[3,6,1,6],[1,6,0.2,5.2]],
  '6': [[3.6,0.6,2.8,0],[2.8,0,1.2,0],[1.2,0,0,1.2],[0,1.2,0,5],[0,5,1,6],[1,6,3,6],[3,6,4,5],[4,5,4,3.6],[4,3.6,3,2.6],[3,2.6,1,2.6],[1,2.6,0,3.6]],
  '7': [[0,0,4,0],[4,0,1.4,6]],
  '8': [[1,0,3,0],[3,0,3.8,0.8],[3.8,0.8,3.8,2],[3.8,2,3,2.8],[3,2.8,1,2.8],[1,2.8,0.2,2],[0.2,2,0.2,0.8],[0.2,0.8,1,0],[1,2.8,0,3.8],[0,3.8,0,5],[0,5,1,6],[1,6,3,6],[3,6,4,5],[4,5,4,3.8],[4,3.8,3,2.8]],
  '9': [[0.4,5.4,1.2,6],[1.2,6,2.8,6],[2.8,6,4,4.8],[4,4.8,4,1],[4,1,3,0],[3,0,1,0],[1,0,0,1],[0,1,0,2.4],[0,2.4,1,3.4],[1,3.4,3,3.4],[3,3.4,4,2.4]],
  'D': [[0,0,0,6],[0,0,2.5,0],[2.5,0,4,1.5],[4,1.5,4,4.5],[4,4.5,2.5,6],[2.5,6,0,6]],
  'A': [[0,6,2,0],[2,0,4,6],[0.8,4,3.2,4]],
  'Y': [[0,0,2,3],[4,0,2,3],[2,3,2,6]],
  'S': [[3.8,0.8,3,0],[3,0,1,0],[1,0,0.2,0.8],[0.2,0.8,0.2,2],[0.2,2,1,2.8],[1,2.8,3,3.2],[3,3.2,3.8,4],[3.8,4,3.8,5.2],[3.8,5.2,3,6],[3,6,1,6],[1,6,0.2,5.2]],
  'H': [[0,0,0,6],[4,0,4,6],[0,3,4,3]],
  'O': [[1,0,3,0],[3,0,4,1],[4,1,4,5],[4,5,3,6],[3,6,1,6],[1,6,0,5],[0,5,0,1],[0,1,1,0]],
  'U': [[0,0,0,5],[0,5,1,6],[1,6,3,6],[3,6,4,5],[4,5,4,0]],
  'R': [[0,0,0,6],[0,0,3,0],[3,0,4,1],[4,1,4,2.2],[4,2.2,3,3.2],[3,3.2,0,3.2],[2.4,3.2,4,6]],
  'M': [[0,6,0,0],[0,0,2,3.2],[2,3.2,4,0],[4,0,4,6]],
  'I': [[2,0,2,6],[0.8,0,3.2,0],[0.8,6,3.2,6]],
  'N': [[0,6,0,0],[0,0,4,6],[4,6,4,0]],
  'E': [[4,0,0,0],[0,0,0,6],[0,6,4,6],[0,3,3.2,3]],
  'C': [[3.8,1,3,0],[3,0,1,0],[1,0,0,1],[0,1,0,5],[0,5,1,6],[1,6,3,6],[3,6,3.8,5]]
};

function hexToRgb(hex, fallback) {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function blendPixel(buf, width, height, x, y, color, alpha) {
  if (x < 0 || y < 0 || x >= width || y >= height || alpha <= 0) return;
  const idx = (y * width + x) * 4;
  const a = Math.min(1, alpha);
  buf[idx] = Math.round(buf[idx] * (1 - a) + color[0] * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * (1 - a) + color[1] * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * (1 - a) + color[2] * a);
  buf[idx + 3] = 255;
}

function drawGlyph(buf, width, height, char, ox, oy, scale, thickness, color) {
  const segs = GLYPHS[char];
  if (!segs) return;
  const pad = Math.ceil(thickness + 2);
  const minX = Math.max(0, Math.floor(ox - pad));
  const maxX = Math.min(width - 1, Math.ceil(ox + 4 * scale + pad));
  const minY = Math.max(0, Math.floor(oy - pad));
  const maxY = Math.min(height - 1, Math.ceil(oy + 6 * scale + pad));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let minDist = Infinity;
      for (let s = 0; s < segs.length; s++) {
        const [ax, ay, bx, by] = segs[s];
        const d = distToSegment(x, y, ox + ax * scale, oy + ay * scale, ox + bx * scale, oy + by * scale);
        if (d < minDist) minDist = d;
      }
      if (minDist < thickness + 1) {
        const alpha = Math.max(0, Math.min(1, thickness + 0.5 - minDist));
        blendPixel(buf, width, height, x, y, color, alpha);
      }
    }
  }
}

function drawText(buf, width, height, text, centerX, y, scale, tracking, thickness, color) {
  const charW = 4 * scale;
  const totalW = text.length * charW + (text.length - 1) * tracking;
  let curX = centerX - totalW / 2;
  for (let i = 0; i < text.length; i++) {
    drawGlyph(buf, width, height, text[i], curX, y, scale, thickness, color);
    curX += charW + tracking;
  }
}

function drawColon(buf, width, height, cx, cy, r, color) {
  const offsets = [-8, 8];
  for (const dy of offsets) {
    const py = cy + dy;
    for (let y = Math.floor(py - r - 1); y <= Math.ceil(py + r + 1); y++) {
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const d = Math.hypot(x - cx, y - py);
        if (d < r + 1) {
          blendPixel(buf, width, height, x, y, color, Math.max(0, Math.min(1, r + 0.5 - d)));
        }
      }
    }
  }
}

function buildPalette(bg, fg, label) {
  const pal = [bg];
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    pal.push([
      Math.round(bg[0] * (1 - t) + fg[0] * t),
      Math.round(bg[1] * (1 - t) + fg[1] * t),
      Math.round(bg[2] * (1 - t) + fg[2] * t)
    ]);
  }
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    pal.push([
      Math.round(bg[0] * (1 - t) + label[0] * t),
      Math.round(bg[1] * (1 - t) + label[1] * t),
      Math.round(bg[2] * (1 - t) + label[2] * t)
    ]);
  }
  return pal;
}

module.exports = (req, res) => {
  // Default: Monday Nov 30, 2026 6:00 PM Sydney Time (AEDT)
  const rawEnd = req.query.end || '2026-11-30T18:00:00+11:00';
  let endMs;
  if (/^\d{10,13}$/.test(rawEnd)) {
    endMs = rawEnd.length === 10 ? Number(rawEnd) * 1000 : Number(rawEnd);
  } else {
    endMs = Date.parse(rawEnd.replace(' ', '+'));
  }
  if (Number.isNaN(endMs)) {
    endMs = Date.parse('2026-11-30T18:00:00+11:00');
  }

  const bg = hexToRgb(req.query.bg, [250, 247, 242]);       // #FAF7F2
  const fg = hexToRgb(req.query.fg, [28, 25, 23]);          // #1C1917
  const labelCol = hexToRgb(req.query.label, [140, 122, 107]); // #8C7A6B

  const width = 400;
  const height = 96;
  const frames = 60; // 60 seconds live animation
  const palette = buildPalette(bg, fg, labelCol);

  // Base static layer (background + colons + labels)
  const base = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    base[i * 4] = bg[0];
    base[i * 4 + 1] = bg[1];
    base[i * 4 + 2] = bg[2];
    base[i * 4 + 3] = 255;
  }

  const centers = [56, 152, 248, 344];
  const labels = ['DAYS', 'HRS', 'MIN', 'SEC'];
  for (let i = 0; i < 4; i++) {
    drawText(base, width, height, labels[i], centers[i], 68, 1.7, 3.5, 0.85, labelCol);
  }
  drawColon(base, width, height, 104, 34, 1.8, labelCol);
  drawColon(base, width, height, 200, 34, 1.8, labelCol);
  drawColon(base, width, height, 296, 34, 1.8, labelCol);

  const gif = GIFEncoder();
  const nowMs = Date.now();

  for (let f = 0; f < frames; f++) {
    const remainingSec = Math.max(0, Math.floor((endMs - (nowMs + f * 1000)) / 1000));
    const days = Math.min(99, Math.floor(remainingSec / 86400));
    const hrs = Math.floor((remainingSec % 86400) / 3600);
    const mins = Math.floor((remainingSec % 3600) / 60);
    const secs = remainingSec % 60;

    const vals = [
      String(days).padStart(2, '0'),
      String(hrs).padStart(2, '0'),
      String(mins).padStart(2, '0'),
      String(secs).padStart(2, '0')
    ];

    const frame = new Uint8Array(base);
    for (let i = 0; i < 4; i++) {
      drawText(frame, width, height, vals[i], centers[i], 14, 6.2, 8, 1.65, fg);
    }

    const indexed = applyPalette(frame, palette);
    gif.writeFrame(indexed, width, height, {
      palette,
      delay: 1000,
      repeat: f === 0 ? 0 : undefined
    });

    if (remainingSec === 0) break;
  }

  gif.finish();

  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.status(200).send(Buffer.from(gif.bytes()));
};
