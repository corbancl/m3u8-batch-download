/**
 * M3U8批量下载器 - 图标生成器
 * 生成 PNG 图标
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function writePNG(filename, pixelsFn, width, height) {
  const rowSize = width * 3 + 1;
  const raw = Buffer.alloc(height * rowSize);

  for (let y = 0; y < height; y++) {
    raw[y * rowSize] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelsFn(x, y, width, height);
      raw[y * rowSize + 1 + x * 3 + 0] = r;
      raw[y * rowSize + 1 + x * 3 + 1] = g;
      raw[y * rowSize + 1 + x * 3 + 2] = b;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });

  function chunk(type, data) {
    const typeBytes = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length);
    const chunkData = Buffer.concat([typeBytes, data]);
    const crcBuf = Buffer.alloc(4);
    let crc = 0xffffffff;
    for (let i = 0; i < chunkData.length; i++) {
      crc = crc32table[(crc ^ chunkData[i]) & 0xff] ^ (crc >>> 8);
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    crcBuf.writeUInt32BE(crc);
    return Buffer.concat([lenBuf, chunkData, crcBuf]);
  }

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 2;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = chunk('IHDR', ihdrData);
  const idat = chunk('IDAT', compressed);
  const iend = chunk('IEND', Buffer.alloc(0));

  fs.writeFileSync(filename, Buffer.concat([sig, ihdr, idat, iend]));
}

const crc32table = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[i] = c;
  }
  return t;
})();

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function lerpColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function blendOnBg(bg, fg, alpha) {
  return [
    Math.round(bg[0] * (1 - alpha) + fg[0] * alpha),
    Math.round(bg[1] * (1 - alpha) + fg[1] * alpha),
    Math.round(bg[2] * (1 - alpha) + fg[2] * alpha),
  ];
}

function makeIconPixelFn(size) {
  const w = size, h = size;
  const cornerR = size * 0.20;

  // 绿色主题 - 批量下载
  const C1 = [76, 175, 80];    // #4CAF50
  const C2 = [102, 187, 106];  // #66bb6a
  const C3 = [56, 142, 60];    // #388e3c
  const WHITE = [255, 255, 255];

  function inRoundedRect(x, y) {
    const px = x + 0.5, py = y + 0.5;
    const r = cornerR;
    if (px < r && py < r) return Math.hypot(px - r, py - r) <= r;
    if (px > w - r && py < r) return Math.hypot(px - (w - r), py - r) <= r;
    if (px < r && py > h - r) return Math.hypot(px - r, py - (h - r)) <= r;
    if (px > w - r && py > h - r) return Math.hypot(px - (w - r), py - (h - r)) <= r;
    return true;
  }

  function bgColor(x, y) {
    const t = (x + y) / (w + h);
    if (t < 0.5) return lerpColor(C1, C2, t * 2);
    else return lerpColor(C2, C3, (t - 0.5) * 2);
  }

  // 绘制矩形条（表示批量）
  function drawBar(x, y, barIdx) {
    const barCount = 3;
    const barWidth = w * 0.18;
    const gap = w * 0.08;
    const startX = w * 0.22;
    
    const barHeights = [0.50, 0.70, 0.40]; // 不同高度的条形
    const barY = h * 0.28;
    const barH = h * barHeights[barIdx];
    
    const bx = startX + barIdx * (barWidth + gap);
    
    if (x >= bx && x < bx + barWidth && y >= barY && y < barY + barH) {
      return true;
    }
    return false;
  }

  return function (x, y) {
    if (!inRoundedRect(x, y)) {
      return [255, 255, 255];
    }

    const bg = bgColor(x, y);

    if (size >= 48) {
      // 大图标：三个矩形条 + 下载箭头
      let filled = false;
      
      // 三个条形
      for (let i = 0; i < 3; i++) {
        if (drawBar(x, y, i)) {
          return WHITE;
        }
      }
      
      // 下载箭头
      const cx = w * 0.75;
      const cy = h * 0.55;
      const arrowW = w * 0.18;
      const arrowH = h * 0.12;
      
      // 箭头向下
      const ax1 = cx - arrowW / 2;
      const ax2 = cx + arrowW / 2;
      const ay1 = cy - arrowH / 2;
      const ay2 = cy + arrowH / 2;
      const tipY = cy + arrowH;
      
      // 简化的箭头形状
      if (x >= ax1 && x <= ax2 && y >= ay1 && y <= tipY) {
        // 三角形区域
        const progress = (y - ay1) / (tipY - ay1);
        const halfW = arrowW / 2 * (1 - progress);
        if (Math.abs(x - cx) <= halfW) {
          return WHITE;
        }
      }
      
      return bg;

    } else if (size >= 32) {
      // 中图标：简化条形
      for (let i = 0; i < 3; i++) {
        if (drawBar(x, y, i)) {
          return WHITE;
        }
      }
      return bg;

    } else {
      // 小图标：简化
      const cx = w / 2;
      const barW = w * 0.2;
      const gap = w * 0.12;
      
      for (let i = 0; i < 3; i++) {
        const bx = cx - barW - gap + i * (barW + gap);
        if (x >= bx && x < bx + barW && y >= h * 0.3 && y < h * 0.7) {
          return WHITE;
        }
      }
      return bg;
    }
  };
}

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true });

const sizes = [16, 32, 48, 128];
for (const size of sizes) {
  const outPath = path.join(iconsDir, `icon${size}.png`);
  const pixelFn = makeIconPixelFn(size);
  writePNG(outPath, pixelFn, size, size);
  const stat = fs.statSync(outPath);
  console.log(`✅ icon${size}.png  →  ${stat.size} bytes`);
}

console.log('\n🎉 所有图标生成完成！');
