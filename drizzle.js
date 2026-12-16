// The opening rain shares the water's clock. Each line ends at its own splash.
function createDrizzle(w,h,box,stars) {
  const scale=Math.max(.86,Math.min(1.25,box.width/340));
  const count=Math.min(24,Math.max(12,Math.round(w/24)));
  const drops=[];
  let seed=48365;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>clamp(t)**2*(3-2*clamp(t));
  const top=Math.max(50,box.y-10), bottom=Math.min(h-28,box.y+box.height+35);
  const slope=.174;
  const tau=Math.PI*2;

  // Stagger the distances, speeds and landing times without allocating particles per frame.
  for(let i=0;i<count;i++){
    const near=i%3!==1, size=(near ? .84+.32*random() : .55+.19*random())*scale;
    const period=2.16+random()*.77;
    const spray=Array.from({length:3},(_,j)=>({
      dx:(j===0?-1:j===1?1:random()-.5)*(4+random()*9),
      life:.21+random()*.16, radius:.64+.41*random()
    }));
    drops.push({near,size,period,spray,offset:period*((i*.618+random()*.1)%1),
      speed:155+135*size, length:(18+random()*14)*size, tilt:slope+.048*(random()-.5),
      x:(i*.236+random()*.13)%1,y:(i*.4142+random()*.27)%1,angle:random()*tau});
  }
  function splash(ctx,d,t) {
    const p=t/.79;
    ctx.save();
    ctx.scale(d.size,d.size);
    const r=1+17*(1-(1-p)**2);
    ctx.lineWidth=.78-.26*p;
    ctx.strokeStyle='#dcfaff';
    ctx.globalAlpha*=.8*(1-p)**1.5;
    ctx.beginPath();
    ctx.arc(0,0,r,d.angle,d.angle+3.39);
    ctx.stroke();
    ctx.globalAlpha*=.67;
    ctx.beginPath();
    ctx.arc(0,0,r,d.angle+3.8,d.angle+6.08);
    ctx.stroke();
    if(r>4){
      ctx.beginPath();
      ctx.arc(0,0,r-3,d.angle+6.12,d.angle+7.85);
      ctx.stroke();
    }
    ctx.restore();
    if(t>.37)return;
    ctx.fillStyle='#f2fdff';
    const opacity=ctx.globalAlpha;
    if(t<.12){
      ctx.globalAlpha=opacity*(1-t/.12);
      ctx.beginPath();
      ctx.ellipse(0,0,2*d.size,d.size,0,0,tau);
      ctx.fill();
    }
    for(const bead of d.spray){
      const u=t/bead.life;
      if(u>=1)continue;
      const y=490*t*(t-bead.life);
      ctx.globalAlpha=opacity*.98*(1-u*u);
      ctx.beginPath();
      ctx.arc(d.size*bead.dx*u,d.size*y,d.size*bead.radius*(1.26-.46*u),0,tau);
      ctx.fill();
    }
    ctx.globalAlpha=opacity;
  }
  return function drawDrizzle(ctx,time,opacity){
    if(opacity<=0)return;
    ctx.save();
    ctx.lineCap='round';
    for(const d of drops){
      const cycle=Math.floor((time+d.offset)/d.period);
      const age=time+d.offset-cycle*d.period;
      const duration=d.period-.82;
      const yEnd=top+(.26+.7*((d.y+cycle*.618034)%1))*(bottom-top);
      const y=yEnd+(Math.min(age,duration)-duration)*d.speed;
      if(y<=top)continue;
      const x=w*(.055+.87*((d.x+cycle*.414214)%1))+d.tilt*(yEnd-y);
      let light=opacity*ease((y-top)/52)*ease((w-x)/28);
      for(const [sx,sy] of stars)light*=.1+.9*ease((Math.hypot(x-sx,y-sy-6)-20)/38);
      const overInk=ease((box.x+.45*box.width-x)/36)*ease((y-box.y-.54*box.height)/46);
      light*=1-.72*overInk;
      if(light<.015)continue;
      if(age<duration){
        const len=d.length;
        ctx.globalAlpha=light*ease(age/.24)*(d.near ? .92 : .62);
        const tail=ctx.createLinearGradient(x+d.tilt*len,y-len,x,y);
        tail.addColorStop(0,'#c4edff00');
        tail.addColorStop(.68,'#ccf3ffaf');
        tail.addColorStop(1,'#f4fdff');
        ctx.strokeStyle=tail;
        ctx.lineWidth=d.size*.94;
        ctx.beginPath();ctx.moveTo(x+d.tilt*len,y-len);ctx.lineTo(x,y);ctx.stroke();
      }else if(d.near && age-duration<.79){
        ctx.save();ctx.translate(x,y);ctx.globalAlpha=light;
        splash(ctx,d,age-duration);ctx.restore();
      }
    }
    ctx.restore();
  };
}
