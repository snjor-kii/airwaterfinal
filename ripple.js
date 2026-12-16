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

// Keep the original wave solver and refraction. Its input is now the already
// composited star field + uncovered illustration, so all layers refract as one.
function lagoonOptics(canvas) {
  const gl = canvas.getContext('webgl', {alpha: false, depth: false, stencil: false, antialias: false});
  if (!gl) return null;
  const vertex = 'attribute vec2 xy; varying vec2 uv; void main(){uv=vec2(xy.x*.5+.5,.5-xy.y*.5); gl_Position=vec4(xy,0.,1.);}';
  const fragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D reflection, displacement;
    void main() {
      vec4 wave = (texture2D(displacement, uv) * 255. - 128.) / 170.;
      vec2 warp = clamp(wave.xy * .112, vec2(-.034), vec2(.034));
      vec3 color = texture2D(reflection, uv + warp).rgb;
      // One light across the surface: a bright shoulder above a shaded slope.
      float strike = dot(wave.xy,vec2(-.43,-.90)) * 2.6 - wave.z * 1.48;
      color = mix(color, vec3(.196,.412,.627), min(.37,max(0.,-strike)*.66));
      color = mix(color, vec3(.969,.992,1.), min(.52,max(0.,strike)*.89));
      gl_FragColor = vec4(color,1.);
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
  const u = Object.fromEntries(['reflection','displacement']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  for (const [i, name] of ['reflection','displacement'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u[name], i);
  }

  let cols, rows, width, height;
  return (scene, waves) => {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    if (width !== scene.width || height !== scene.height) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scene);
      width = scene.width; height = scene.height;
    } else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,scene);
    gl.activeTexture(gl.TEXTURE1);
    if (cols !== waves.nx || rows !== waves.ny) {
      cols = waves.nx; rows = waves.ny;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,cols,rows,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,cols,rows,gl.RGBA,gl.UNSIGNED_BYTE,waves.pixels);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

function createRipple(sky, layered, refresh) {
  const wash = new Image(), blue = new Image(), film = sky.querySelector('#refraction');
  const bed = sky.querySelector('#artBed');
  let art = null;
  const create = () => document.createElement('canvas').getContext('2d');
  const mask = layered ? null : create(), low = create();
  let w, h, points, waves, colors, gpu, cache = '', previous = 0, carry = 0;
  let impulses = [], activeUntil = 0;
  const step = 1/120;
  const clamp = n => Math.min(1,Math.max(0,n));
  function prepare() {
    if (layered || (location.protocol === 'file:' && !window.airstarOfflineImages)) return;
    try { gpu = lagoonOptics(film) || null; } catch { gpu = null; }
  }
  film.addEventListener('webglcontextlost',e => {
    e.preventDefault(); gpu=null; film.hidden=true;
  });
  film.addEventListener('webglcontextrestored',prepare);

  let paper, scale, box, starlight;
  const smooth = n => clamp(n)**2*(3-2*clamp(n));
  function paint() {
    if (!w) return;
    if (layered && art) {
      Object.assign(art.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});
    }
    paper=prepareWater(layered ? null : art,wash,blue,box,w,h,scale,paper);
    cache='';
  }
  // Coalesce simultaneous image loads and reuse the large surfaces on mobile Safari.
  let repaint=0;
  wash.onload = blue.onload = () => {
    if (!repaint) repaint=requestAnimationFrame(()=>{repaint=0; paint(); refresh();});
  };
  function setArtwork(image) {
    art=image;
    if (layered) {
      bed.textContent='';
      bed.appendChild(image);
      bed.hidden=false;
    }
    paint();
    refresh();
  }
  const ready=()=>layered ? !!art : !!paper?.original;
  const blueSrc='assets/star-watercolor.webp';
  blue.src=window.airstarOfflineImages?.[blueSrc] || blueSrc;
  const paperSrc='assets/water-wash.jpg';
  wash.src = window.airstarOfflineImages?.[paperSrc] || paperSrc;
  function resize(width,height,centers,dpr,rect) {
    w=width; h=height; points=centers; box=rect;
    starlight=StarTrails.create(w,h,box,starlight);
    const cells = Math.min(180/Math.max(w,h), Math.sqrt(16000/(w*h)));
    const nx = Math.max(28,Math.round(w*cells)), ny = Math.max(28,Math.round(h*cells));
    waves=lagoonWaves(nx,ny);
    low.canvas.width=nx; low.canvas.height=ny;
    colors=low.createImageData(nx,ny);
    scale=Math.min(2.5,dpr,1900/Math.max(w,h));
    if (!layered) {
      for(const canvas of [mask.canvas,film]) {
        canvas.width=Math.round(w*scale);
        canvas.height=Math.round(h*scale);
      }
      mask.setTransform(mask.canvas.width/w,0,0,mask.canvas.height/h,0,0);
    }
    paint();
  }
  function target(n,index) {
    const [sx,sy]=points[index];
    // Keep each opening anchored to its station. The last ripple crosses the whole screen.
    const u=[.54,.56,.307][n], v=[.40,.22,.205][n];
    const drift=n===2 ? 0 : .15;
    return [sx+(box.x+u*box.width-sx)*drift,sy+(box.y+v*box.height-sy)*drift];
  }
  // Fine highlights keep the three wave fronts visible on dark water and in 2D mode.
  function drawWaveFronts(ctx,phase,age) {
    const [x,y]=points[phase.index];
    const reach=Math.min(w,h)*.55;
    ctx.save();
    ctx.translate(x,y);
    for (const {at,strength} of phase.pulses) {
      const p=(age-at)/1.55;
      if (p<=0 || p>=1) continue;
      const r=10+reach*(1-(1-p)**1.52);
      const glint=ctx.createLinearGradient(-r,-r*.35,r,r*.35);
      glint.addColorStop(0,'#8ad9ff33');
      glint.addColorStop(.28,'#d9faff');
      glint.addColorStop(.54,'#a9e7ff2b');
      glint.addColorStop(.82,'#eeffff');
      glint.addColorStop(1,'#9be1ff40');
      ctx.strokeStyle=glint;
      ctx.globalAlpha=.72*strength*smooth(p/.12)*(1-p)**1.35;
      ctx.lineWidth=1.55-.8*p;
      ctx.beginPath(); ctx.arc(0,0,r,0,2*Math.PI); ctx.stroke();
      ctx.globalAlpha*=.45;
      ctx.lineWidth=.85;
      ctx.beginPath(); ctx.arc(0,0,r-4-6*p,0,2*Math.PI); ctx.stroke();
    }
    ctx.restore();
  }
  // Each new pool follows the wave from a star to a detail in the artwork.
  function reveal(ctx,order,phase,age,delay,t) {
    const progress=phase ? clamp((age-delay)/phase.duration) : 1;
    const final=order.length===points.length;
    if (ready() && final && progress===1) {
      if (layered) ctx.clearRect(0,0,w,h);
      else ctx.drawImage(paper.original,0,0,w,h);
      return true;
    }
    ctx.drawImage(paper.base,0,0,w,h);
    // Station 1 uncovers the painted butterfly. If approached from another
    // station, hover above the water until the original can take its place.
    const destination=order.includes(0) ? 1 : order.length ? .68 : 0;
    const start=order.length===1 ? 0 : phase?.index===0 ? .68 : destination;
    // Hold the butterfly over the water until the last pulse, then let it land with the reveal.
    const takeoff=phase ? phase.pulses[phase.pulses.length-1].at : 0;
    const travel=phase ? start+(destination-start)*smooth((age-takeoff)/(delay-takeoff+phase.duration*.6)) : destination;
    const power=final && ready() ? 1-progress : 1;
    starlight(ctx,t,power,travel);
    if (phase) drawWaveFronts(ctx,phase,age);
    BlueButterfly(ctx,box,t,power,travel);
    if (ready() && order.length) {
      if (layered) {
        // Uncover the <img> directly, without copying it through WebGL or a canvas mask.
        ctx.save();
        ctx.globalCompositeOperation='destination-out';
        pools(ctx,order,phase,progress);
        ctx.restore();
      } else {
        const key=order.join(',')+':'+progress;
        if (key!==cache) {
          cache=key;
          mask.clearRect(0,0,w,h);
          pools(mask,order,phase,progress);
          mask.globalCompositeOperation='source-in';
          mask.drawImage(paper.original,0,0,w,h);
          mask.globalCompositeOperation='source-over';
        }
        ctx.drawImage(mask.canvas,0,0,w,h);
      }
    }
    return false;
  }
  function pools(surface,order,phase,progress) {
    order.forEach((index,n) => {
      const p=index===phase?.index ? progress : 1;
      if (!p) return;
      const [sx,sy]=points[index], [tx,ty]=target(n,index);
      const follow=smooth(p*1.8);
      const x=sx+(tx-sx)*follow, y=sy+(ty-sy)*follow;
      const far=Math.hypot(Math.max(tx,w-tx),Math.max(ty,h-ty));
      const radius=(n===2 ? far+.21*box.width : box.width*(n===0 ? .38 : .415))*(1-(1-p)**1.38);
      const feather=Math.min(radius*.70,box.width*.212);
      const g=surface.createRadialGradient(x,y,radius-feather,x,y,radius);
      g.addColorStop(0,'#000');g.addColorStop(.45,'#0009');g.addColorStop(1,'transparent');
      surface.fillStyle=g;
      surface.fillRect(x-radius,y-radius,radius*2,radius*2);
    });
  }
  function drop(x,y,strength=1,direction) {
    if (!waves) return;
    const now=performance.now()/1000;
    if (now>=activeUntil) {
      clear();
      previous=now;
      if(gpu===undefined) prepare();
    }
    const size=1.95+.66*strength;
    for (const [delay,force,radius] of [[0,-1,1],[.17,.56,.94],[.39,-.25,.81]]) {
      impulses.push({x:x/w,y:y/h,at:now+delay,force:force*strength/4,size:radius*size,left:4,direction});
    }
    activeUntil=now+2.7;
  }
  function clear() {
    impulses=[]; carry=0; activeUntil=0;
    waves?.clear(); film.hidden=true;
  }

  // Retain the 2D fallback for file previews, WebViews and lost GPU contexts.
  function shade(ctx) {
    const pixels=waves.pixels;
    for(let i=0;i<pixels.length;i+=4) {
      const dx=(pixels[i]-128)/170,dy=(pixels[i+1]-128)/170,curve=(pixels[i+2]-128)/170;
      const l=(-.43*dx-.90*dy)*2.6-curve*1.48;
      colors.data[i]=l>0 ? 247:50;
      colors.data[i+1]=l>0 ? 253:105;
      colors.data[i+2]=l>0 ? 255:160;
      colors.data[i+3]=255*Math.min(l>0 ? .52:.37,Math.abs(l)*.9);
    }
    low.putImageData(colors,0,0);
    ctx.drawImage(low.canvas,0,0,w,h);
  }
  function draw(ctx,ms) {
    const now=ms/1000;
    if(now>=activeUntil) { film.hidden=true; return false; }
    carry+=Math.max(0,Math.min(.06,now-previous)); previous=now;
    while(carry>=step) {
      for(let i=impulses.length-1;i>=0;i--) {
        const v=impulses[i];
        if(now-carry<v.at) continue;
        waves.drop(v.x,v.y,v.force,v.size,v.direction);
        if(!--v.left) impulses.splice(i,1);
      }
      waves.step(); carry-=step;
    }
    waves.pack();
    if(gpu) {
      try {
        gpu(ctx.canvas,waves);
        film.hidden=false;
        return true;
      } catch { gpu=null; film.hidden=true; }
    }
    shade(ctx);
    return true;
  }
  return {resize,drop,draw,clear,reveal,target,setArtwork,ready};
}
