// Draws the pictures people post to an Instagram story: 1080 x 1920, made in the browser.
// Instagram covers the top 250 and the bottom 340 pixels with its own buttons, so nothing important goes there.
const STORY = { w: 1080, h: 1920, display: '"Sansita Swashed", Georgia, serif', body: '"Albert Sans", "Segoe UI", sans-serif' };

const loadSVG = (svg, w, h) => new Promise((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => fail(new Error("The picture couldn't be drawn. Take a screenshot of your tree instead."));
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `))}`;
});

function chamfer(ctx, x, y, w, h, cut) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
  ctx.fill();
}

function giftTag(ctx, x, y, w, h, cut) {
  ctx.fillStyle = '#2b020955';
  chamfer(ctx, x + 10, y + 16, w, h, cut);
  ctx.fillStyle = '#ffc933';
  chamfer(ctx, x, y, w, h, cut);
  ctx.fillStyle = '#fffaf7';
  chamfer(ctx, x + 9, y + 9, w - 18, h - 18, cut - 4);
}

// Breaks text into lines that fit, splitting a word only when it is wider than a whole line.
function wrapLines(ctx, text, width) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (let word of paragraph.split(' ')) {
      while (ctx.measureText(word).width > width) {
        if (line) { lines.push(line); line = ''; }
        const letters = [...word];
        let n = letters.length;
        while (n > 1 && ctx.measureText(letters.slice(0, n).join('')).width > width) n--;
        lines.push(letters.slice(0, n).join(''));
        word = letters.slice(n).join('');
      }
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

// Largest size, from big to small, at which the text fits the box.
function fitText(ctx, text, { weight, family, big, small, width, height, leading }) {
  for (let size = big; ; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    const lines = wrapLines(ctx, text, width), step = size * leading;
    if (lines.length * step <= height) return { size, lines, step };
    if (size <= small) {
      const room = Math.max(1, Math.floor(height / step));
      return { size, step, lines: [...lines.slice(0, room - 1), `${lines[room - 1].slice(0, -1)}…`] };
    }
  }
}

async function storyBase(glow) {
  try {
    await Promise.all(['800 90px "Sansita Swashed"', '500 40px "Albert Sans"', '700 40px "Albert Sans"'].map((f) => document.fonts.load(f)));
  } catch { /* the fallback fonts are fine */ }
  const canvas = document.createElement('canvas');
  canvas.width = STORY.w;
  canvas.height = STORY.h;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, STORY.h);
  [[0, '#5e0a1c'], [0.34, '#8f1129'], [0.72, '#c4283f'], [1, '#c4283f']].forEach(([at, color]) => sky.addColorStop(at, color));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STORY.w, STORY.h);
  if (glow !== null) {
    ctx.fillStyle = '#d8405a';
    ctx.beginPath();
    ctx.arc(540, 1000, 455, 0, 7);
    ctx.fill();
    const warm = ctx.createRadialGradient(540, 1000, 0, 540, 1000, 520);
    warm.addColorStop(0, '#ffb45c');
    warm.addColorStop(0.7, '#ff7d55');
    warm.addColorStop(1, '#d8405a00');
    ctx.globalAlpha = 0.62 * glow;
    ctx.fillStyle = warm;
    ctx.fillRect(0, 460, STORY.w, 1080);
    ctx.globalAlpha = 1;
  }
  const hills = document.querySelector('.hills').cloneNode(true);
  hills.querySelector('.church')?.remove();
  ctx.drawImage(await loadSVG(hills.outerHTML, 1080, 760), 0, STORY.h - 760);
  ctx.fillStyle = '#fff6f1';
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = i % 3 ? 0.5 : 0.9;
    ctx.beginPath();
    ctx.arc((i * 397) % 1080, (i * 613) % 1500, 2 + (i % 4) * 1.3, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  return { canvas, ctx };
}

function linkTag(ctx, link) {
  giftTag(ctx, 120, 1482, 840, 122, 30);
  const text = link.replace(/^https?:\/\//, '');
  const { size } = fitText(ctx, text, { weight: 700, family: STORY.body, big: 44, small: 24, width: 760, height: 60, leading: 1.2 });
  ctx.fillStyle = '#33070f';
  ctx.fillText(text, 540, 1543 + size * 0.34);
}

async function finish(canvas, name) {
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
  if (!blob) throw new Error("The picture couldn't be drawn. Take a screenshot of your tree instead.");
  return { file: new File([blob], name, { type: 'image/jpeg' }), src: canvas.toDataURL('image/jpeg', 0.92) };
}

// "Hang a confession on my tree"
async function treeStory(tree, confessions, link) {
  const { canvas, ctx } = await storyBase(Math.min(1, confessions.length / 12));
  const total = confessions.length, start = Math.max(0, total - PER_TREE);
  const hang = confessions.slice(start).map((c, n) => {
    const [x, y] = spot(start + n);
    return `<g transform="translate(${x} ${y})"><ellipse cx="7" cy="42" rx="22" ry="25" fill="#2b0209" opacity=".2"/><g transform="scale(1.12)">${ornament(c.shape, c.color)}</g></g>`;
  }).join('');
  const sign = `${tree.name}'s tree`, w = 780, scale = w / 600;
  // The name is drawn below on the canvas, because pictures can't use the page's fonts.
  const svg = treeSVG(tree, { hang, lit: Math.min(BULB_COUNT, total * 3), sign }).replace(/<text[^>]*>.*?<\/text>/, '').replace('viewBox="0 30 600 752"', 'viewBox="0 -30 600 812"');
  ctx.drawImage(await loadSVG(svg, w, 812 * scale), 150, 486 - 60 * scale); // 60 taller, so the star's glow isn't cut off
  ctx.fillStyle = '#fff6f1';
  const size = signSize(sign);
  ctx.font = `800 ${size * scale}px ${STORY.display}`;
  ctx.fillText(sign, 540, 486 + (748 + size * 0.33 - 30) * scale);
  ctx.font = `800 108px ${STORY.display}`;
  ctx.fillText('Hang a confession', 540, 356);
  ctx.fillText('on my tree', 540, 468);
  linkTag(ctx, link);
  return finish(canvas, 'my-confession-tree.jpg');
}

// One confession on a gift tag. The writer's name is never drawn.
async function confessionStory(c, link) {
  const { canvas, ctx } = await storyBase(null);
  ctx.fillStyle = '#fff6f1';
  ctx.font = `800 88px ${STORY.display}`;
  ctx.fillText('Someone hung this', 540, 338);
  ctx.fillText('on my tree', 540, 430);
  const fit = fitText(ctx, c.text, { weight: 500, family: STORY.body, big: 70, small: 34, width: 740, height: 560, leading: 1.34 });
  const h = fit.lines.length * fit.step + 190, y = 1040 - h / 2;
  giftTag(ctx, 90, y, 900, h, 54);
  ctx.drawImage(await loadSVG(ornamentIcon(c.shape, c.color), 190, 212), 445, y - 118);
  ctx.fillStyle = '#33070f';
  ctx.font = `500 ${fit.size}px ${STORY.body}`;
  fit.lines.forEach((line, i) => ctx.fillText(line, 540, y + 118 + fit.size * 0.8 + i * fit.step));
  linkTag(ctx, link);
  return finish(canvas, 'confession.jpg');
}
