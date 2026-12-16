// A small blue butterfly drawn in local wing coordinates. The poster stays untouched.
const BlueButterfly = (() => {
  const {sin,cos,PI}=Math;
  const path=d=>new Path2D(d);
  const fore=path('M1-12C15-35 49-63 77-69Q87-72 86-61Q85-41 78-29Q79-23 72-18Q72-12 64-8Q63-2 55 0Q50 6 41 5Q33 9 24 6L1 1Z');
  const hind=path('M1-5Q28-2 53-13Q70-4 63 10Q66 20 57 24Q57 34 47 35Q44 46 35 44Q29 54 21 49C10 54 1 29 1 5Z');
  const foreColor=path('M2-10C15-33 56-62 79-64C74-51 73-41 63-29Q69-24 59-22Q61-17 53-16Q54-10 46-10Q41-3 33-6Q29 1 18 0L2 0Z');
  const hindColor=path('M2-4L51-8Q62-3 53 10Q55 16 47 19Q48 26 39 27Q38 36 29 35Q24 41 18 38Q7 34 2 15Z');
  const foreVeins=path('M2-8Q27-35 53-43L80-65M6-6Q37-30 52-42L77-49M6-7Q25-17 37-30L71-35M35-28Q50-20 67-23M30-23Q41-14 61-12M25-18Q35-8 49-5M4-4Q24-5 35 2M12-12Q21-14 24-17');
  const hindVeins=path('M3 1Q18 8 59 3M21 6Q34 15 54 15M7 4Q25 18 45 25M4 6Q20 29 34 34M4 9Q12 28 19 43M13 18L20 12L31 8');
  const accents=path('M7-10Q29-40 62-53Q36-36 7-10M7-5Q25-7 37-12Q30-3 7-5M9 4Q22 14 45 15Q23 18 9 4M10 12L25 34Q14 28 10 12');
  const feelers=path('M0-17Q-5-32-16-36M0-17Q5-32 16-36');
  const margins=[
    [[79,-56,1.9],[75,-45,1.75],[71,-35,1.3],[68,-26,2],[62,-18,1.62],[55,-10,1.3],[45,-4,1.12]],
    [[59,6,1.26],[54,18,2],[46,29,1.7],[35,39,1.52],[23,43,2]]
  ];
  function dot(ctx,x,y,r) {
    ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
  }
  // Project the rotating wing onto the view plane about the thorax. Hindwings lag slightly.
  function wing(ctx,side,rear,beat,bank,tilt) {
    const angle=beat+side*bank;
    const light=sin(angle);
    ctx.save();
    ctx.transform(side*cos(angle),-sin(angle)*sin(tilt),0,cos(tilt),0,0);
    const outline=rear?hind:fore;
    const edge=ctx.createLinearGradient(0,0,78,rear?45:-56);
    edge.addColorStop(0,'#342686');
    edge.addColorStop(.5,rear?'#5354cc':'#374cb4');
    edge.addColorStop(1,'#162f75');
    ctx.fillStyle=edge;
    ctx.fill(outline);
    const pigment=ctx.createLinearGradient(0,0,72,rear?34:-43);
    pigment.addColorStop(0,'#efedff');
    pigment.addColorStop(.15,'#a7bfff');
    pigment.addColorStop(.34+.16*light,side===1?'#7bdbfb':'#729cf2');
    pigment.addColorStop(.68,rear?'#7e70e3':'#409efa');
    pigment.addColorStop(1,side===1?'#4869cf':'#4537a7');
    ctx.fillStyle=pigment;
    ctx.fill(rear?hindColor:foreColor);
    ctx.save();
    ctx.clip(outline);
    ctx.fillStyle='#ddfcff95';
    ctx.fill(accents);
    ctx.strokeStyle='#25459a99';ctx.lineWidth=2.6;
    ctx.stroke(rear?hindVeins:foreVeins);
    ctx.strokeStyle='#c5efff';ctx.lineWidth=1.12;
    ctx.stroke(rear?hindVeins:foreVeins);
    ctx.fillStyle='#dffbff';
    for(const [x,y,r] of margins[rear?1:0]) dot(ctx,x,y,r);
    // The reflected light shifts across the veins as each wing tilts.
    const glint=ctx.createLinearGradient(0,0,78,rear?26:-38);
    glint.addColorStop(0,'#26206432');
    glint.addColorStop(.23+.42*light,'#cdfbff48');
    glint.addColorStop(1,'#22226b20');
    ctx.fillStyle=glint;
    ctx.fill(outline);
    ctx.restore();
    ctx.lineWidth=1.28;ctx.strokeStyle=rear?'#d7dcffd9':'#e2faffe8';
    ctx.stroke(outline);
    ctx.restore();
  }

  // Let the wings linger open. Flight changes the bank, never the beat rate.
  function foldAt(time) {
    const t=time+.13*sin(.78*time);
    const phase=(t/3.8)%1;
    const closed=.76+.08*sin(.87*time+.4);
    const p=phase<.22 ? 0 : phase<.56 ? (phase-.22)/.34 : (1-phase)/.44;
    return .17+closed*(.5-.5*cos(PI*p));
  }

  return function drawButterfly(ctx,box,time,power,travel) {
    if(power<=0) return;
    const {x,y,width:w,height:h}=box;
    const soaring=sin(PI*travel);
    const fold=foldAt(time);
    const u=w*(.00142*(1-travel)+.00036);
    const bx=x+w*(.5-.1925*travel-.113*soaring)+(1-travel)*2.5*sin(time*.73);
    const by=y+h*(.408-.2033*travel-.035*soaring)+(1-travel)*(2.8*sin(time*.91)-1.5*sin(fold));
    const bank=.09+.046*sin(time*.81)+.13*soaring;
    ctx.save();
    ctx.globalAlpha=power;
    ctx.translate(bx,by);
    ctx.scale(u,u);
    ctx.rotate(.26+.047*sin(time*.71)-.94*soaring-.25*travel);
    const g=ctx.createRadialGradient(0,-2,0,0,-2,127);
    g.addColorStop(0,'#e3fdffc9');
    g.addColorStop(.4,'#89f4ff6e');
    g.addColorStop(1,'#64e7ff00');
    ctx.fillStyle=g;
    ctx.fillRect(-128,-130,256,256);
    ctx.lineJoin='round';ctx.lineCap='round';
    const tilt=.24+.05*sin(time*.97);
    for(const side of [1,-1]) {
      wing(ctx,side,true,foldAt(time-.105),bank,tilt);
      wing(ctx,side,false,fold,bank,tilt);
    }
    ctx.strokeStyle='#daecff';ctx.lineWidth=1.32;
    ctx.stroke(feelers);
    ctx.fillStyle='#eefaff';
    dot(ctx,16,-36,1.45);dot(ctx,-16,-36,1.45);
    ctx.fillStyle='#102f6d';
    ctx.beginPath();ctx.ellipse(0,6,2.7,20,0,0,2*PI);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,-7,3.8,9,0,0,2*PI);ctx.fill();
    dot(ctx,0,-17,3.4);
    ctx.restore();
  };
})();
