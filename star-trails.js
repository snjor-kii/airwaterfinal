const StarTrails = (() => {
  const {sin,cos,PI} = Math, tau = PI * 2;
  // Draw the hairline exposures once. Rotate them as a single circular field in screen space.
  function makeStarTrails(w, h, x, y, reuse) {
    const outer = Math.ceil(Math.hypot(Math.max(x,w-x), Math.max(y,h-y))) + 3;
    const diameter = outer * 2;
    const limit = Math.min(w,h) <= 600 ? 1280 : 1800;
    const pixels = Math.ceil(Math.min(limit, diameter * Math.min(1.78, devicePixelRatio || 1)));
    const sky = reuse || document.createElement('canvas');
    if (sky.width !== pixels || sky.height !== pixels) sky.width = sky.height = pixels;
    const ink = sky.getContext('2d');
    if (!ink) { sky.width = sky.height = 0; return null; }
    ink.setTransform(1,0,0,1,0,0);
    ink.clearRect(0,0,pixels,pixels);
    ink.setTransform(pixels / diameter, 0, 0, pixels / diameter, pixels / 2, pixels / 2);

    let seed = 12863;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const shortSide = Math.min(w, h);
    const inner = shortSide * .075;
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
        if (light > .9) {
          const angle = end - (end - start) * .15;
          ink.fillStyle = 'rgba(218,246,255,.73)';
          ink.beginPath();
          ink.arc(radius * cos(angle), radius * sin(angle), stroke * (.45 + light * .44), 0, tau);
          ink.fill();
        }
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
    return {sky, outer};
  }

  function create(w,h,box,previous) {
    const cx=w*.5, cy=box.y+box.height*.462;
    const trails=makeStarTrails(w,h,cx,cy,previous?.texture);
    const scale=Math.max(.78,Math.min(1.23,box.width/390));
    const draw=(ctx,time,opacity,rippleFade)=>{
      if(opacity<=0) return;
      // Both layers share a centre and rotation. Only the ripple radii expand.
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(time*.053);
      if(trails) {
        const {sky,outer}=trails;
        ctx.globalAlpha=opacity*.94;
        ctx.drawImage(sky,-outer,-outer,outer*2,outer*2);
      }
      ctx.strokeStyle='#ddf9ff';
      for(let i=0;i<3;i++) {
        const p=(time*.235+i/3)%1, r=scale*(2+79*p);
        const a=i*2.74;
        ctx.lineWidth=.62+.62*(1-p);
        ctx.globalAlpha=opacity*(1-rippleFade)*.56*sin(PI*p)**1.6;
        ctx.beginPath();
        ctx.arc(0,0,r,a,a+3.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0,0,r+3*scale,a+3.6,a+5.83);
        ctx.stroke();
      }
      ctx.restore();
    };
    draw.texture=trails?.sky;
    return draw;
  }
  return {create};
})();
