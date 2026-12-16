// The painting is always underneath. Only the butterfly is visible at the start.
function prepareWater(art, wash, blue, box, w, h, scale, previous) {
  const {x,y,width:iw,height:ih} = box;
  const surface = (c=document.createElement('canvas')) => {
    c.width = Math.round(w*scale);
    c.height = Math.round(h*scale);
    const ctx = c.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);
    return ctx;
  };
  const study = surface(previous?.base);
  study.fillStyle='#0c559c';
  study.fillRect(0,0,w,h);
  if(blue.naturalWidth) study.drawImage(blue,0,0,w,h);
  const depth=study.createLinearGradient(0,0,0,h);
  depth.addColorStop(0,'#032555ad');
  depth.addColorStop(.37,'#2473c12e');
  depth.addColorStop(.74,'#01357048');
  depth.addColorStop(1,'#001e50d1');
  study.fillStyle=depth;
  study.fillRect(0,0,w,h);
  const glow=study.createRadialGradient(w*.5,y+ih*.46,0,w*.5,y+ih*.46,iw*.82);
  glow.addColorStop(0,'#65dbffbc');
  glow.addColorStop(.32,'#309cde4a');
  glow.addColorStop(.8,'#165dbe24');
  glow.addColorStop(1,'#10419500');
  study.fillStyle=glow;
  study.fillRect(0,0,w,h);
  if(wash.naturalWidth) {
    study.globalCompositeOperation='soft-light';
    study.globalAlpha=.32;
    study.drawImage(wash,0,0,w,h);
    study.globalAlpha=1;
    study.globalCompositeOperation='source-over';
  }
  if (!art?.naturalWidth) return {base:study.canvas};
  const original = surface(previous?.original), paper = surface();
  paper.fillStyle = '#eaf8ff';
  paper.fillRect(0,0,w,h);
  if (wash.naturalWidth) {
    paper.globalAlpha = .76;
    paper.drawImage(wash,0,0,w,h);
    paper.globalAlpha = 1;
  }
  const haze = paper.createLinearGradient(0,0,0,h);
  haze.addColorStop(0,'#f6fcff70');
  haze.addColorStop(.35,'#ddf6ff24');
  haze.addColorStop(.7,'#d0ebff00');
  haze.addColorStop(.96,'#f6fcffeb');
  paper.fillStyle=haze;
  paper.fillRect(0,0,w,h);
  original.drawImage(art,x,y,iw,ih);
  // Feather just the margins of the illustration into the surrounding paper.
  original.globalCompositeOperation='destination-in';
  for (const axis of [0,1]) {
    const g = original.createLinearGradient(x,y,x+(axis?0:iw),y+(axis?ih:0));
    g.addColorStop(0,'transparent');
    g.addColorStop(axis ? .075 : .12,'#000');
    g.addColorStop(axis ? .94 : .89,'#000');
    g.addColorStop(1,'transparent');
    original.fillStyle=g;
    original.fillRect(0,0,w,h);
  }
  original.globalCompositeOperation='destination-over';
  original.drawImage(paper.canvas,0,0,w,h);
  paper.canvas.width=paper.canvas.height=0;
  original.globalCompositeOperation='source-over';
  return {base:study.canvas,original:original.canvas};
}
