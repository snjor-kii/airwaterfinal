function createWaterSurface(sky,spots,layered) {
  const canvas=sky.querySelector('#field'), stage=sky.querySelector('#stage');
  const ctx=canvas.getContext('2d',{alpha:layered});
  const stars=[...stage.querySelectorAll('.star')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ripple=createRipple(sky,layered,refresh);
  // All times in seconds. The star and the reveal share the same start time.
  const delay=3;
  const pulses=[
    {at:0, strength:.82},
    {at:1.12, strength:1.02},
    {at:2.12, strength:1.22},
  ];
  let points, drizzle, order=[], phase=null, frame=0, last=0, time=0, paused=false, finished=false;
  let lastWake=0, pointer=null, previousSize, waving=false;

  function measure() {
    const b=sky.getBoundingClientRect(), s=stage.getBoundingClientRect();
    const w=b.width,h=b.height;
    if(!w || !h) return;
    const mobile=layered || Math.min(w,h)<=600;
    const dpr=Math.min(devicePixelRatio||1,mobile ? 2 : 2.5,Math.sqrt((mobile ? 1100000 : 1800000)/(w*h)));
    const layout=[w,h,dpr,s.width,s.height,s.top-b.top,s.left-b.left].join(',');
    if(layout===previousSize) return;
    previousSize=layout;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const width=Math.min(s.width,s.height*1200/1754),height=width*1754/1200;
    const x=(w-width)/2, y=s.top-b.top+(s.height-height)/2;
    stage.style.setProperty('--sheet',width+'px');
    points=stars.map(star=>[s.left-b.left+star.offsetLeft+star.offsetWidth/2,
      s.top-b.top+star.offsetTop+star.offsetHeight/2]);
    const box={x,y,width,height};
    drizzle=createDrizzle(w,h,box,points);
    ripple.resize(w,h,points,dpr,box);
    refresh();
  }
  function ignite() {
    if (!phase || phase.lit) return;
    phase.lit=true;
    phase.onIgnite();
    if(!reduced.matches) ripple.drop(...points[phase.index],1.48);
  }
  function draw(now) {
    const age=phase ? (now-phase.born)/1000 : 0;
    if (phase && age<delay) {
      // Use the animation clock so reset or backgrounding cannot leave queued drops.
      let pulse;
      while (phase.nextPulse<pulses.length && age>=pulses[phase.nextPulse].at) {
        pulse=pulses[phase.nextPulse++];
      }
      if (pulse) ripple.drop(...points[phase.index],pulse.strength);
    } else if (phase) ignite();
    if (phase && age>=delay+phase.duration*.42 && !phase.echo) {
      phase.echo=true;
      ripple.drop(...ripple.target(order.length-1,phase.index),order.length===spots.length ? 1.25 : .71);
    }
    finished=ripple.reveal(ctx,order,phase,age,delay,time);
    if(!reduced.matches && (!order.length || (phase && order.length===1))) {
      const fade=phase ? Math.min(1,Math.max(0,(age-delay+.58)/.88)) : 0;
      drizzle(ctx,time,1-fade*fade*(3-2*fade));
    }
    const opening=ripple.ready() && order.length===spots.length && phase && age>delay+phase.duration*.6;
    sky.classList.toggle('sky--revealed',!!(opening || finished));
    document.body.classList.toggle('night',!(opening || finished));
    waving=ripple.draw(ctx,now);
  }
  function tick(now) {
    frame=0;
    if(document.hidden || paused || reduced.matches) return;
    const elapsed=now-last;
    if(elapsed >= (phase || now-lastWake<2200 || !order.length ? 30 : 49)){
      last=now;time+=Math.min(elapsed,85)/1000;draw(now);
    }
    if(!finished || waving) frame=requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);frame=0;last=performance.now();
    if(!points || document.hidden) return;
    draw(last);
    if(!reduced.matches && (!finished || waving) && !paused) frame=requestAnimationFrame(tick);
  }
  function orderOf(id) { return order.indexOf(spots.findIndex(s=>s.id===id))+1; }
  function sync(starsState,id,onIgnite) {
    order=spots.map((_,i)=>i).filter(i=>starsState[spots[i].id])
      .sort((a,b)=>starsState[spots[a].id].t-starsState[spots[b].id].t);
    const index=spots.findIndex(s=>s.id===id);
    phase=null;ripple.clear();
    if(index<0 || reduced.matches) {
      onIgnite?.();refresh();
      return {reveal:120,hold:0};
    }
    const lastStop=order.length===spots.length;
    const duration=lastStop ? 2.65 : 1.85;
    phase={index,onIgnite,duration,born:performance.now(),lit:false,echo:false,pulses,nextPulse:0};
    refresh();
    return {reveal:(duration+delay)*1000,hold:lastStop ? 480 : 180};
  }
  function settle() { ignite();phase=null;refresh(); }
  function touchWater(e) {
    if(!e.isPrimary || reduced.matches || paused || e.target.closest('button,a,input')) return;
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top,now=performance.now();
    if(e.type==='pointerdown') {
      sky.setPointerCapture?.(e.pointerId);
      pointer={x,y,id:e.pointerId};
      ripple.drop(x,y,.99);
    } else {
      if(!pointer || pointer.id!==e.pointerId || now-lastWake<32) return;
      const dx=x-pointer.x,dy=y-pointer.y,dist=Math.hypot(dx,dy);
      if(dist<4) return;
      // Leave a continuous wake even for a fast swipe, in the direction of travel.
      const count=Math.min(7,Math.ceil(dist/8));
      const strength=Math.min(.4,.16+dist/130);
      for(let i=1;i<=count;i++) {
        ripple.drop(pointer.x+dx*i/count,pointer.y+dy*i/count,strength,[dx/dist,dy/dist]);
      }
      pointer={x,y,id:e.pointerId};
    }
    lastWake=now;
    // After the third reveal the page is idle until the next touch.
    if(!frame) refresh();
  }
  sky.addEventListener('pointerdown',touchWater);
  sky.addEventListener('pointermove',touchWater);
  for(const event of ['pointerup','pointercancel','lostpointercapture']) {
    sky.addEventListener(event,e=>{if(pointer?.id===e.pointerId) pointer=null;});
  }
  reduced.addEventListener?.('change',()=>{
    if(reduced.matches) {ignite();phase=null;ripple.clear();}
    refresh();
  });
  document.addEventListener('visibilitychange',refresh);
  measure();
  if ('ResizeObserver' in window) {
    const observer=new ResizeObserver(measure);
    observer.observe(sky); observer.observe(stage);
  } else window.addEventListener('resize',measure);
  return {sync,settle,orderOf,setArtwork:ripple.setArtwork,ready:ripple.ready,pause(value){paused=value;refresh();}};
}
