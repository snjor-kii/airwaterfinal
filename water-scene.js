// Ink and light for the water scene. Coordinates are CSS pixels unless normalized.
const LagoonScene = (() => {
  const tau = Math.PI * 2;
  const {sin, cos} = Math;
  function paintWater(ctx, w, h, [x,y], wash) {
    const hasWash = !!wash.naturalWidth;
    ctx.save();
    if (hasWash) {
      const scale = Math.max(w / wash.naturalWidth, h / wash.naturalHeight);
      const iw = wash.naturalWidth * scale, ih = wash.naturalHeight * scale;
      ctx.drawImage(wash, (w - iw) / 2, (h - ih) / 2, iw, ih);
    }
    // Keep the sampled blues brightest at the shared center, with more pigment showing farther out.
    ctx.scale(w,h);
    const blue = ctx.createRadialGradient(x,y,0,x,y,Math.hypot(Math.max(x,1-x), Math.max(y,1-y)));
    for (const [offset, color, coverage] of [
      [0, '#0968bb', ''], [.22, '#055cb6', 'b8'], [.46, '#024997', '3d'],
      [.72, '#023276', '65'], [1, '#011c51', 'bd'],
    ]) blue.addColorStop(offset, color + (hasWash ? coverage : ''));
    ctx.fillStyle = blue;
    ctx.fillRect(0,0,1,1);

    // Deepen the sky above the header and let the blue open out toward the stars' center.
    const depth = ctx.createLinearGradient(0,0,0,1);
    depth.addColorStop(0, '#011641de');
    depth.addColorStop(y * .34, '#011641a8');
    depth.addColorStop(y * .75, '#01164131');
    depth.addColorStop(y, '#01164100');
    depth.addColorStop(.78 + y * .10, '#01164100');
    depth.addColorStop(1, '#01164154');
    ctx.fillStyle = depth;
    ctx.fillRect(0,0,1,1);
    ctx.restore();
  }

  function paintPicture(ctx, image, w, h, [x,y,iw,ih]) {
    // Extend only the artwork's edge colors into the margins, without mirroring the subject.
    const vertical = h - ih > 1;
    if (!vertical && w - iw <= 1) {
      ctx.drawImage(image, 0, 0, w, h);
      return;
    }
    const start = vertical ? y : x;
    const length = vertical ? ih : iw;
    const extent = vertical ? h : w;
    const feather = .075;
    ctx.save();
    ctx.drawImage(image, x, y, iw, ih);
    const mask = ctx.createLinearGradient(vertical ? 0 : start, vertical ? start : 0,
      vertical ? 0 : start + length, vertical ? start + length : 0);
    mask.addColorStop(0, 'transparent');
    mask.addColorStop(feather, '#000');
    mask.addColorStop(1 - feather, '#000');
    mask.addColorStop(1, 'transparent');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);

    const sw = image.naturalWidth, sh = image.naturalHeight;
    const sample = Math.max(1, Math.round((vertical ? sh : sw) * .02));
    const strip = document.createElement('canvas');
    strip.width = vertical ? 16 : 1;
    strip.height = vertical ? 1 : 16;
    const edge = strip.getContext('2d');
    edge.imageSmoothingQuality = 'high';
    ctx.globalCompositeOperation = 'destination-over';
    for (const trailing of [false, true]) {
      const from = trailing ? (vertical ? sh : sw) - sample : 0;
      edge.drawImage(image, vertical ? 0 : from, vertical ? from : 0,
        vertical ? sw : sample, vertical ? sample : sh, 0, 0, strip.width, strip.height);
      const leadingEnd = Math.ceil(start + length * feather) + 1;
      const offset = trailing ? Math.floor(start + length * (1 - feather)) - 1 : 0;
      const span = trailing ? extent - offset : leadingEnd;
      if (vertical) ctx.drawImage(strip, 0, offset, w, span);
      else ctx.drawImage(strip, offset, 0, span, h);
    }
    ctx.restore();
  }

  // Draw the hairline exposures once. Rotate them as a single circular field in screen space.
  function makeStarTrails(w, h, [cx,cy]) {
    const x = w * cx, y = h * cy;
    const outer = Math.ceil(Math.hypot(Math.max(x,w-x), Math.max(y,h-y))) + 3;
    const diameter = outer * 2;
    const pixels = Math.ceil(Math.min(1800, diameter * Math.min(1.5, devicePixelRatio || 1)));
    const sky = document.createElement('canvas');
    sky.width = sky.height = pixels;
    const ink = sky.getContext('2d');
    if (!ink) return null;
    ink.setTransform(pixels / diameter, 0, 0, pixels / diameter, pixels / 2, pixels / 2);

    let seed = 12863;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const shortSide = Math.min(w, h);
    const inner = shortSide * .09;
    const rings = Math.min(220, Math.ceil((outer - inner) / Math.max(2.4, shortSide * .0049)));
    const stroke = Math.max(.85, Math.min(1.14, shortSide / 435));
    const arc = (radius, start, end, color, alpha, width) => {
      const gradient = ink.createLinearGradient(radius * cos(start), radius * sin(start), radius * cos(end), radius * sin(end));
      gradient.addColorStop(0, 'rgba(' + color + ',0)');
      gradient.addColorStop(.22, 'rgba(' + color + ',' + alpha + ')');
      gradient.addColorStop(.76, 'rgba(' + color + ',' + alpha * .82 + ')');
      gradient.addColorStop(1, 'rgba(' + color + ',0)');
      ink.strokeStyle = gradient;
      ink.lineWidth = width;
      ink.beginPath();
      ink.arc(0, 0, radius, start, end);
      ink.stroke();
    };
    for (let i = 0; i < rings; i++) {
      const depth = ((i + .16 + .68 * random()) / rings) ** .86;
      const radius = inner + (outer - inner) * depth;
      const segments = 3 + Math.floor(3 * random() + 5 * depth);
      const spacing = tau / segments, offset = tau * random();
      for (let j = 0; j < segments; j++) {
        const start = offset + (j + .46 * random()) * spacing;
        const light = random();
        const length = shortSide * (.045 + .31 * random() ** 1.5 + .20 * light ** 7);
        const end = start + Math.min(.82, length / radius, spacing * .53);
        const color = light > .88 ? '214,238,255' : light > .42 ? '148,207,255' : '102,167,234';
        const alpha = (.10 + .48 * light ** 2.5) * Math.min(1, .32 + depth * 3.7);
        arc(radius, start, end, color, alpha, stroke * (.48 + .41 * light * light));
      }
    }

    // Looser bundles of long exposures give the short trails a few distinct silver-blue sweeps.
    const gap = shortSide * .104;
    for (let i = 0; inner + gap * (i + .75) < outer; i++) {
      const radius = inner + gap * (i + .75 + .6 * random());
      const count = 2 + Math.floor(3 * radius / outer);
      const spacing = tau / count;
      const offset = .82 + 2.4 * i;
      for (let j = 0; j < count; j++) {
        const start = offset + (j + .4 * random()) * spacing;
        const sweep = Math.min(1.58, spacing * .78, shortSide * (.28 + .53 * random()) / radius);
        const light = (.52 + .34 * random()) * Math.min(1, .46 + 1.9 * radius / shortSide);
        arc(radius, start, start + sweep, '71,156,253', light * .25, stroke * 3.2);
        arc(radius, start, start + sweep, '199,235,255', light, stroke * 1.05);
        arc(radius - gap * .058, start - sweep * .18, start + sweep * .58, '129,205,255', light * .49, stroke * .66);
        arc(radius + gap * .064, start + sweep * .34, start + sweep * 1.12, '150,212,255', light * .40, stroke * .59);
      }
    }
    return {sky, x, y, outer};
  }

  function softenTrails(ctx, x, y, inner, outer, strength) {
    const mask = ctx.createRadialGradient(x,y,inner,x,y,outer);
    mask.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
    mask.addColorStop(1, 'transparent');
    ctx.fillStyle = mask;
    ctx.fillRect(x - outer, y - outer, outer * 2, outer * 2);
  }

  function paintStarTrails(ctx, field, w, h, time, alpha, pools, titleBounds) {
    if (!field || alpha <= .01) return;
    const {sky, x, y, outer} = field;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x,y);
    ctx.rotate(time * .077);
    ctx.drawImage(sky, -outer, -outer, outer * 2, outer * 2);
    ctx.restore();

    // Only the star-trail layer is present when these masks are applied.
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const [px,py,r] of pools) {
      softenTrails(ctx, px*w, py*h, 12, 38, .43);
      if (r <= 0) continue;
      const feather = Math.min(.215, Math.max(.063, r * .75));
      softenTrails(ctx, px*w, py*h, Math.max(0, r - feather) * w, (r + .018) * w, Math.min(1, r/.14));
    }
    const [left,top,right,bottom] = titleBounds;
    ctx.translate((left + right) * .5, (top + bottom) * .5);
    ctx.scale((right - left) * .5 + 16, (bottom - top) * .5 + 16);
    softenTrails(ctx, 0, 0, .57, 1.20, .57);
    ctx.restore();
  }

  function splashPaths(strength) {
    return Array.from({length: strength > .80 ? 5 : 3}, (_, i) => ({
      dx: cos(i * 2.39 + .64), dy: sin(i * 2.39 + .64) * .51,
      reach: .024 + .008 * (i % 3), lift: (.068 + .027 * (i % 3)) * strength,
      time: .21 + .04 * i, size: .00155 + (i % 3) * .00055,
    }));
  }
  function splash(ctx, w, h, {x, y, born, paths}, t, opacity) {
    for (const path of paths) {
      const p = (t - born) / path.time;
      if (p < 0 || p >= 1) continue;
      const r = w * (.006 + path.reach * p);
      const z = w * p * (1 - p) * path.lift;
      droplet(ctx, w*x + r*path.dx, h*y + r*path.dy - z, w*path.size, 0, opacity * (1-p*.46));
    }
  }
  function droplet(ctx, x, y, r, tail, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
    if (tail > 0) {
      const light = ctx.createLinearGradient(0, -tail, 0, 0);
      light.addColorStop(0, 'rgba(239,248,255,0)');
      light.addColorStop(1, 'rgba(229,245,253,.86)');
      ctx.strokeStyle = light; ctx.lineWidth = r * 1.15;
      ctx.beginPath(); ctx.moveTo(r*.65, -tail); ctx.lineTo(0, 0); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, r, r*(tail ? 1.44 : 1.10), .16, 0, tau);
    ctx.fillStyle = 'rgba(70,103,138,.63)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r*.12, -r*.31, r*.71, r*.57, .16, 0, tau);
    ctx.fillStyle = '#f1f9ff'; ctx.fill();
    ctx.restore();
  }
  function fallingDrop(ctx, w, h, x, y, p, alpha, strong) {
    const fall = w * (strong ? .29 : .23);
    const a = strong ? 1 : .67;
    droplet(ctx, w*x + w*.017*(1-p), h*y - fall*(1-p*p), w*.0038*a, w*(.007+.025*p)*a, Math.min(1, p*5)*alpha);
  }
  return {paintWater, paintPicture, makeStarTrails, paintStarTrails, splashPaths, splash, fallingDrop};
})();
