const { Resvg } = require('@resvg/resvg-js');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

let cachedFonts = null;

async function fetchTtf(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font fetch failed: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function loadFonts() {
  if (cachedFonts) return cachedFonts;
  try {
    cachedFonts = await Promise.all([
      fetchTtf('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/playfairdisplay/static/PlayfairDisplay-Regular.ttf'),
      fetchTtf('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/montserrat/static/Montserrat-Medium.ttf')
    ]);
  } catch (e) {
    // Fallback via Google Fonts v1 API (Android 2.2 UA forces .ttf)
    const cssRes = await fetch(
      'https://fonts.googleapis.com/css?family=Playfair+Display:400|Montserrat:500',
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; U; Android 2.2; en-us) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1'
        }
      }
    );
    const css = await cssRes.text();
    const urls = [...css.matchAll(/url\((https:\/\/[^)]+\.ttf)\)/g)].map((m) => m[1]);
    cachedFonts = await Promise.all(urls.map(fetchTtf));
  }
  return cachedFonts;
}

function cleanHex(hex, fallback) {
  const clean = (hex || '').replace('#', '').trim();
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

function buildSvg(vals, bg, fg, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="100" viewBox="0 0 440 100">
    <rect width="440" height="100" fill="#${bg}" />
    <text x="60"  y="56" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="44" fill="#${fg}">${vals[0]}</text>
    <text x="113" y="50" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="28" fill="#${label}" opacity="0.55">:</text>
    <text x="167" y="56" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="44" fill="#${fg}">${vals[1]}</text>
    <text x="220" y="50" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="28" fill="#${label}" opacity="0.55">:</text>
    <text x="273" y="56" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="44" fill="#${fg}">${vals[2]}</text>
    <text x="327" y="50" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="28" fill="#${label}" opacity="0.55">:</text>
    <text x="380" y="56" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-size="44" fill="#${fg}">${vals[3]}</text>

    <text x="60"  y="82" text-anchor="middle" font-family="Montserrat, Helvetica, Arial, sans-serif" font-size="10" letter-spacing="2.5" fill="#${label}">DAYS</text>
    <text x="167" y="82" text-anchor="middle" font-family="Montserrat, Helvetica, Arial, sans-serif" font-size="10" letter-spacing="2.5" fill="#${label}">HOURS</text>
    <text x="273" y="82" text-anchor="middle" font-family="Montserrat, Helvetica, Arial, sans-serif" font-size="10" letter-spacing="2.5" fill="#${label}">MINS</text>
    <text x="380" y="82" text-anchor="middle" font-family="Montserrat, Helvetica, Arial, sans-serif" font-size="10" letter-spacing="2.5" fill="#${label}">SECS</text>
  </svg>`;
}

module.exports = async (req, res) => {
  try {
    const fonts = await loadFonts();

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

    const bg = cleanHex(req.query.bg, 'FAF7F2');
    const fg = cleanHex(req.query.fg, '1C1917');
    const label = cleanHex(req.query.label, '8C7A6B');

    const width = 440;
    const height = 100;
    const frames = 60;
    const gif = GIFEncoder();
    const nowMs = Date.now();
    let palette = null;

    for (let f = 0; f < frames; f++) {
      const remainingSec = Math.max(0, Math.floor((endMs - (nowMs + f * 1000)) / 1000));
      const vals = [
        String(Math.min(99, Math.floor(remainingSec / 86400))).padStart(2, '0'),
        String(Math.floor((remainingSec % 86400) / 3600)).padStart(2, '0'),
        String(Math.floor((remainingSec % 3600) / 60)).padStart(2, '0'),
        String(remainingSec % 60).padStart(2, '0')
      ];

      const svg = buildSvg(vals, bg, fg, label);
      const resvg = new Resvg(svg, {
        font: {
          fontBuffers: fonts,
          loadSystemFonts: true,
          defaultFontFamily: 'Playfair Display'
        }
      });
      const pixels = resvg.render().pixels;

      if (!palette) {
        palette = quantize(pixels, 32);
      }
      const indexed = applyPalette(pixels, palette);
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
  } catch (err) {
    res.status(500).send('Timer error: ' + err.message);
  }
};
