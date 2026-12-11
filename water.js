// Use roughly square cells across both portrait and landscape crops.
function lagoonWaves(nx, ny) {
  let curr = new Float32Array(nx * ny), prev = new Float32Array(curr.length);
  const decay = curr.map((_, i) => {
    const x = i % nx, y = Math.floor(i / nx);
    const edge = Math.min(x, nx - x - 1, y, ny - y - 1);
    return .994 - .15 * Math.max(0, 1 - edge / 9) ** 2;
  });
  const pixels = new Uint8Array(curr.length * 4);
  return {
    nx, ny, pixels,
    drop(x, y, strength, size, direction) {
      const cx = x * (nx - 1), cy = y * (ny - 1), r = Math.ceil(size * 3.1);
      for (let j = Math.max(1, Math.floor(cy) - r); j <= Math.min(ny - 2, Math.ceil(cy) + r); j++) {
        for (let i = Math.max(1, Math.floor(cx) - r); i <= Math.min(nx - 2, Math.ceil(cx) + r); i++) {
          const dx = (i - cx) / size, dy = (j - cy) / size, d = dx * dx + dy * dy;
          const profile = direction ? (dx * direction[0] + dy * direction[1]) * 1.4 : 1 - d * .5;
          const displace = strength * profile * Math.exp(-d * .5);
          const k = j * nx + i;
          curr[k] += displace;
          prev[k] += displace;
        }
      }
    },
    step() {
      // Isotropic nine-point Laplacian; the outer rows absorb returning waves.
      for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x, c = curr[i];
        const axes = curr[i - 1] + curr[i + 1] + curr[i - nx] + curr[i + nx];
        const diagonals = curr[i - nx - 1] + curr[i - nx + 1] + curr[i + nx - 1] + curr[i + nx + 1];
        const laplace = (4 * axes + diagonals - 20 * c) / 6;
        prev[i] = (c + (c - prev[i]) * decay[i] + .28 * laplace) * (decay[i] * .1 + .9);
      }
      [curr, prev] = [prev, curr];
    },
    pack() {
      const encode = n => Math.max(0, Math.min(255, Math.round(128 + n * 170)));
      pixels.fill(128);
      for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x, l = curr[i-1], r = curr[i+1], u = curr[i-nx], d = curr[i+nx];
        const dx = r - l, dy = d - u, soft = 1 / (1 + .8 * Math.hypot(dx, dy));
        pixels[i * 4] = encode(dx * soft);
        pixels[i * 4 + 1] = encode(dy * soft);
        pixels[i * 4 + 2] = encode(l + r + u + d - curr[i] * 4);
        pixels[i * 4 + 3] = encode(curr[i]);
      }
    },
    clear() { curr.fill(0); prev.fill(0); },
  };
}

function createWaterSurface(sky, spots, artworkSrc) {
  const surface = sky.querySelector('.water-surface');
  const picture = sky.querySelector('.sky-picture');
  const art = new Image();
  const wash = new Image();
  const film = surface.querySelector('.water-film');
  const bed = surface.querySelector('.water-bed');
  const canvas = surface.querySelector('.water-over');
  const overlay = canvas.getContext('2d');
  const bg = bed.getContext('2d');
  const shade = surface.querySelector('.water-shade');
  const plate = document.createElement('canvas');
  const pigment = plate.getContext('2d');
  const painting = picture.getContext('2d');
  const title = sky.querySelector('.sky-title');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const svgs = spots.map(s => sky.querySelector(`.star[data-id="${s.id}"] svg`));
  let waves, paintFallback, artReady = false;
  let trails;
  const step = 1 / 120;
  const prelude = 2;
  const fall = .38;
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const smooth = n => (n = clamp(n), n * n * (3 - 2 * n));
  let w = 1, h = 1, ar = 1, titleBounds, points = [], marks = spots.map(() => false);
  let skyCenter = [.5,.5];
  let gpu = null, visible = true, frame = 0, last = 0, time = .43;
  let phase = null, splashes = [], force = [], carry = 0, simTime = time;
  let pointer = null, lastWake = 0;
  let inkBlend = 0;
  const isStill = () => reduced.matches;
  const complete = () => marks.length > 0 && marks.every(Boolean);
  function radius(i) { return ([.53, .44, .48][i] ?? .47) * Math.min(w, h * 1.18) / w; }
  function paintPlates() {
    const scale = Math.min(1.5, devicePixelRatio || 1, 1440 / Math.max(w, h));
    const pw = Math.max(1, Math.round(w * scale)), ph = Math.max(1, Math.round(h * scale));
    plate.width = picture.width = pw; plate.height = picture.height = ph;
    artReady = !!art.naturalWidth;
    // The revealed illustration keeps its original framing.
    const width = Math.min(w, h * 1200 / 1754), height = width * 1754 / 1200;
    const rect = [(w - width)/2, (h - height)/2, width, height].map((v,i) => v * (i % 2 ? ph/h : pw/w));
    LagoonScene.paintWater(pigment, pw, ph, skyCenter, wash);
    if (artReady) {
      LagoonScene.paintPicture(painting, art, pw, ph, rect);
      picture.hidden = false;
    }
    if (artReady) gpu?.upload(plate, picture);
  }
  function measure() {
    const b = sky.getBoundingClientRect();
    if (w === b.width && h === b.height && points.length) return;
    w = b.width || 1; h = b.height || 1; ar = h / w;
    const tr = title.getBoundingClientRect();
    titleBounds = [tr.left-b.left, tr.top-b.top, tr.right-b.left, tr.bottom-b.top];
    const cells = Math.min(180 / Math.max(w, h), Math.sqrt(16000 / (w * h)));
    const nx = Math.max(28, Math.round(w * cells)), ny = Math.max(28, Math.round(h * cells));
    if (!waves || waves.nx !== nx || waves.ny !== ny) {
      waves = lagoonWaves(nx, ny);
      paintFallback = bg && lagoonCanvas(bg, shade, waves, plate);
      gpu?.resize(waves);
      quiet();
    }
    points = svgs.map((svg, i) => {
      const r = svg?.getBoundingClientRect();
      return r?.width ? [(r.left + r.width / 2 - b.left) / w, (r.top + r.height / 2 - b.top) / h] : [spots[i].sky[0] / 100, spots[i].sky[1] / 100];
    });
    // The light and the rotation share the centroid of the actual, responsive star positions.
    if (points.length) skyCenter = [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
    trails = overlay ? LagoonScene.makeStarTrails(w, h, skyCenter) : null;
    const dpr = Math.min(devicePixelRatio || 1, 1.5, 1440 / Math.max(w,h));
    for (const c of [canvas, bed, shade, film]) {
      const scale = c === film ? Math.min(dpr, 1.12) : dpr;
      c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    }
    overlay?.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    bg?.setTransform(bed.width / w, 0, 0, bed.height / h, 0, 0);
    paintPlates();
    refresh();
  }
  function push(x, y, amplitude, size, delay = 0, direction) {
    force.push({x, y, amplitude: amplitude / 4, size, direction, at: simTime + delay, remaining: 4});
  }
  function land(x, y, strength, splash = false, delay = 0) {
    const size = 1.95 + .66 * strength;
    push(x, y, -strength, size, delay);
    push(x, y, strength * .56, size * .94, delay + .17);
    push(x, y, -strength * .25, size * .81, delay + .39);
    if (splash) {
      const paths = LagoonScene.splashPaths(strength);
      splashes.push({x, y, paths, born: time + delay});
      if (strength >= 1) for (const path of paths.slice(-2)) {
        const reach = .006 + path.reach;
        push(x + path.dx * reach, y + path.dy * reach / ar, -.057 * strength, 1.45, delay + path.time);
      }
    }
  }
  function quiet() {
    waves.clear(); splashes = []; force = []; carry = 0; simTime = time;
  }
  function ignite() {
    if (!phase || phase.ignited) return false;
    phase.ignited = true;
    phase.onIgnite();
    return true;
  }
  function poolState(progress, finale) {
    return points.map(([x, y], i) => {
      if (!marks[i]) return [x, y, -1];
      if (phase?.index === i) {
        const far = Math.hypot(Math.max(x, 1 - x), Math.max(y, 1 - y) * ar);
        const reach = finale ? far + .27 : radius(i);
        return [x, y, reach * (1 - (1 - progress) ** (finale ? 1.24 : 1.65))];
      }
      return [x, y, radius(i)];
    });
  }
  function draw(now, dt = 0) {
    const finale = complete();
    const age = phase ? (now - phase.born) / 1000 : 0;
    const landed = age >= prelude && ignite();
    const progress = phase ? clamp((age - prelude) / phase.duration) : 1;
    const finished = finale && progress >= 1 && artReady;
    const finish = finale ? smooth((progress - .73) / .27) : 0;
    // Dissolve the light and dark ink together on the same timeline as the last ripple.
    const ink = finale && artReady ? smooth(progress) * 100 : 0;
    if (ink !== inkBlend) {
      inkBlend = ink;
      sky.style.setProperty('--ink-reveal', ink.toFixed(2) + '%');
      sky.classList.toggle('sky--dissolving', ink > 0 && ink < 100);
    }
    surface.hidden = finished;
    sky.classList.toggle('sky--revealed', finished);
    if (finished) { phase = null; quiet(); return false; }
    if (!isStill()) {
      time += dt;
      if (landed) {
        const [x, y] = points[phase.index];
        land(x, y, finale ? 1.57 : 1.25, true);
        if (finale) points.forEach(([px, py], i) => {
          if (i !== phase.index) land(px, py, .49, false, .34 + .075 * i);
        });
      }
      carry += dt;
      while (carry >= step) {
        for (let i = force.length - 1; i >= 0; i--) {
          const impulse = force[i];
          if (simTime < impulse.at) continue;
          waves.drop(impulse.x, impulse.y, impulse.amplitude, impulse.size, impulse.direction);
          if (--impulse.remaining === 0) force.splice(i, 1);
        }
        waves.step(); carry -= step; simTime += step;
      }
    }
    const pools = poolState(progress, finale);
    waves.pack();
    if (gpu) {
      gpu.draw(waves, pools, ar, finish);
    } else {
      paintFallback?.(w, h, pools, artReady ? finish : 0, artReady);
    }
    if (overlay) {
      splashes = splashes.filter(e => time - e.born < .41);
      overlay.clearRect(0, 0, w, h);
      LagoonScene.paintStarTrails(overlay, trails, w, h, time, 1 - finish, pools, titleBounds);
      if (!isStill()) splashes.forEach(e => LagoonScene.splash(overlay, w, h, e, time, .80));
      if (phase && age >= prelude - fall && age < prelude) {
        LagoonScene.fallingDrop(overlay, w, h, ...points[phase.index], (age - prelude + fall) / fall, 1, true);
      }
    }
    if (progress >= 1) phase = null;
    return !isStill();
  }
  function tick(now) {
    if (now - last < (gpu ? 15 : 32)) { frame = requestAnimationFrame(tick); return; }
    const dt = Math.min(.055, (now - last) / 1000);
    last = now;
    frame = visible && !document.hidden && draw(now, dt) ? requestAnimationFrame(tick) : 0;
  }
  function refresh() {
    cancelAnimationFrame(frame); frame = 0;
    last = performance.now();
    if (points.length && draw(last) && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function settle() {
    if (!phase) return;
    ignite();
    phase = null;
    refresh();
  }
  function sync(starsState, id, onIgnite) {
    marks = spots.map(s => !!starsState[s.id]);
    const index = spots.findIndex(s => s.id === id);
    if (index < 0 || isStill()) {
      phase = null;
      quiet();
      onIgnite?.();
      refresh();
      return {reveal: 420, hold: 0};
    }
    const finale = complete();
    const duration = finale ? 2.65 : 1.85;
    phase = {index, duration, born: performance.now(), ignited: false, onIgnite};
    // A soft first ripple crosses the water while the star is still unlit.
    land(...points[index], .76);
    refresh();
    return {reveal: (prelude + duration) * 1000, hold: finale ? 680 : 360};
  }
  function disturb(clientX, clientY, pressure, direction) {
    const r = sky.getBoundingClientRect();
    const x = (clientX - r.left) / w, y = (clientY - r.top) / h;
    if (x <= 0 || x >= 1 || y <= 0 || y >= 1) return;
    if (direction) push(x, y, pressure, 2.3, 0, direction);
    else land(x, y, pressure, true);
  }
  sky.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button') || surface.hidden || isStill()) return;
    pointer = {id: e.pointerId, x: e.clientX, y: e.clientY};
    lastWake = performance.now(); disturb(e.clientX, e.clientY, .99);
  });
  sky.addEventListener('pointermove', e => {
    if (pointer?.id !== e.pointerId || !e.buttons || surface.hidden || isStill()) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    const dist = Math.hypot(dx, dy);
    const now = performance.now();
    if (dist > 5 && now - lastWake > 30) {
      const n = Math.min(8, Math.ceil(dist / 7));
      const direction = [dx / dist, dy / dist];
      const pressure = Math.min(.35, .13 + dist / 140);
      for (let j = 1; j <= n; j++) disturb(pointer.x + dx*j/n, pointer.y + dy*j/n, pressure, direction);
      lastWake = now; pointer = {id: e.pointerId, x: e.clientX, y: e.clientY};
    }
  });
  for (const type of ['pointercancel', 'pointerup', 'pointerleave']) sky.addEventListener(type, () => { pointer = null; });
  function motionChanged() {
    if (isStill()) { pointer = null; ignite(); phase = null; quiet(); }
    refresh();
  }
  reduced.addEventListener?.('change', motionChanged);
  document.addEventListener('visibilitychange', refresh);
  const repaint = () => { paintPlates(); refresh(); };
  art.addEventListener('load', repaint);
  wash.addEventListener('load', repaint);
  art.src = artworkSrc;
  wash.src = 'assets/star-watercolor.webp';
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(sky);
  else window.addEventListener('resize', measure);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting; refresh();
  }).observe(sky);

  function useFallback() { gpu = null; film.hidden = true; bed.hidden = false; shade.hidden = false; refresh(); }
  async function prepare() {
    if (location.protocol === 'file:' || spots.length !== 3) return;
    try {
      await art.decode();
      paintPlates();
      gpu = lagoonOptics(film, plate, picture, waves);
      if (!gpu) return;
      bed.hidden = true; shade.hidden = true; film.hidden = false; refresh();
    } catch (error) { console.warn('Water optics unavailable; using canvas.', error); useFallback(); }
  }
  film.addEventListener('webglcontextlost', e => { e.preventDefault(); useFallback(); });
  film.addEventListener('webglcontextrestored', prepare);
  prepare();
  return {sync, settle};
}

// Without WebGL, erase the fogged image locally and draw wave light above it.
function lagoonCanvas(ctx, shade, waves, plate) {
  const light = document.createElement('canvas');
  light.width = waves.nx; light.height = waves.ny;
  const low = light.getContext('2d');
  const target = shade.getContext('2d');
  if (!low || !target) return null;
  const colors = low.createImageData(waves.nx, waves.ny);
  return (w, h, pools, finish, showArt) => {
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1 - finish;
    ctx.drawImage(plate, 0, 0, w, h);
    ctx.globalAlpha = 1;
    if (showArt) {
      ctx.globalCompositeOperation = 'destination-out';
      for (const [x,y,r] of pools) {
        if (r <= 0) continue;
        const px=x*w, py=y*h, radius=r*w;
        const feather = Math.min(.215, Math.max(.063, r*.75));
        const mask=ctx.createRadialGradient(px, py, Math.max(0,r-feather)*w, px, py, radius);
        mask.addColorStop(0, 'rgba(0,0,0,' + Math.min(1,r/.14) + ')');
        mask.addColorStop(1, 'transparent');
        ctx.fillStyle=mask;
        ctx.fillRect(px-radius,py-radius,2*radius,2*radius);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    for (let i = 0; i < waves.pixels.length; i += 4) {
      const x = (waves.pixels[i]-128)/170, y = (waves.pixels[i+1]-128)/170, curve = (waves.pixels[i+2]-128)/170;
      const light = (-.43 * x - .90 * y) * 2.6 - curve * 1.48;
      colors.data[i] = light > 0 ? 247 : 50;
      colors.data[i+1] = light > 0 ? 253 : 105;
      colors.data[i+2] = light > 0 ? 255 : 160;
      colors.data[i+3] = 255 * Math.min(light > 0 ? .52 : .37, Math.abs(light) * (light > 0 ? .96 : .66)) * (1 - finish);
    }
    low.putImageData(colors, 0, 0);
    target.clearRect(0, 0, shade.width, shade.height);
    target.drawImage(light, 0, 0, shade.width, shade.height);
  };
}

function lagoonOptics(canvas, plate, artwork, waves) {
  const gl = canvas.getContext('webgl', {alpha: false, depth: false, stencil: false, antialias: false});
  if (!gl) return null;
  const vertex = 'attribute vec2 xy; varying vec2 uv; void main(){uv=vec2(xy.x*.5+.5,.5-xy.y*.5); gl_Position=vec4(xy,0.,1.);}';
  const fragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D reflection, displacement, artwork;
    uniform vec3 pools[3];
    uniform float aspect, finish;

    void main() {
      vec4 wave = (texture2D(displacement, uv) * 255. - 128.) / 170.;
      vec2 ratio = vec2(1., aspect);
      vec2 warp = clamp(wave.xy * .112, vec2(-.034), vec2(.034));
      vec2 displaced = uv + warp;
      vec3 color = texture2D(reflection, displaced).rgb;

      // A broad transition in depth under the wave, without an edge overlay.
      float show = 0.;
      for (int i=0; i<3; i++) {
        vec3 pool = pools[i];
        vec2 fromStar = (uv + warp * .52 - pool.xy) * ratio;
        float dist = length(fromStar);
        float edge = dist + .014 * sin(14.*uv.x + 16.*uv.y) + .018 * wave.w;
        float feather = min(.215, max(.063, pool.z*.75));
        float opening = smoothstep(-.018, feather, pool.z-edge) * smoothstep(.01,.14,pool.z);
        show = max(show, opening);
      }
      color = mix(color, texture2D(artwork, displaced).rgb, show);
      // One light across the surface: a bright shoulder above a shaded slope.
      float strike = dot(wave.xy,vec2(-.43,-.90)) * 2.6 - wave.z * 1.48;
      color = mix(color, vec3(.196,.412,.627), min(.37,max(0.,-strike)*.66));
      color = mix(color, vec3(.969,.992,1.), min(.52,max(0.,strike)*.89));
      gl_FragColor = vec4(mix(color, texture2D(artwork,uv).rgb, finish),1.);
    }`;
  function shader(kind, source) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(msg);
    }
    return s;
  }
  const program = gl.createProgram();
  const v = shader(gl.VERTEX_SHADER, vertex), f = shader(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, v); gl.attachShader(program, f); gl.linkProgram(program);
  gl.deleteShader(v); gl.deleteShader(f);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'xy');
  gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['reflection','displacement','artwork','aspect','finish','pools[0]']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  for (const [i, name] of ['reflection','displacement','artwork'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u[name], i);
  }
  function upload(wash, picture) {
    for (const [unit, img] of [[0, wash], [2, picture]]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    }
  }
  function resize(field) {
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,field.nx,field.ny,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  upload(plate, artwork);
  resize(waves);
  const packed = new Float32Array(9);
  return {upload, resize, draw(field, pools, aspect, finish) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,field.nx,field.ny,gl.RGBA,gl.UNSIGNED_BYTE,field.pixels);
    pools.forEach((p,i) => packed.set(p,i*3)); gl.uniform3fv(u['pools[0]'],packed);
    gl.uniform1f(u.aspect,aspect); gl.uniform1f(u.finish,finish);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}
