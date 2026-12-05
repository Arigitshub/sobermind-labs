'use strict';
// Coordinates follow the shoreline of the original landscape illustration.
const lakeShore = [[.19,.60],[.35,.58],[.50,.57],[.75,.57],[.80,.60],[1,.67],[1,1],[.88,1],[.69,.93],[.57,.85],[.46,.84],[.32,.79],[.59,.70],[.52,.67],[.40,.66]];
const lakeImage = new Image();
lakeImage.src = '/lake.webp';
const scenes = new Map();
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0, last = 0;
function reduced() { return motionPreference.matches || document.body.classList.contains('quiet'); }
function paintLake(canvas) {
  if (!canvas || scenes.has(canvas)) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  scenes.set(canvas,{ctx,ripples:[]});
  repaint();
}
window.paintLake = paintLake;
function drawLake(canvas,scene,time) {
  const w = Math.round(canvas.clientWidth), h = Math.round(canvas.clientHeight);
  if (!w || !h || !lakeImage.naturalWidth) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
  const ctx=scene.ctx, iw=lakeImage.naturalWidth, ih=lakeImage.naturalHeight;
  const scale=Math.max(w/iw,h/ih), dw=iw*scale, dh=ih*scale;
  const left=(w-dw)*.70, top=(h-dh)*.50;
  ctx.drawImage(lakeImage,left,top,dw,dh);
  if (reduced()) return;
  ctx.save(); ctx.beginPath();
  lakeShore.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(left+x*dw,top+y*dh);else ctx.lineTo(left+x*dw,top+y*dh);});
  ctx.closePath(); ctx.clip();
  const t=time/1000;
  for(let y=Math.max(0,Math.floor(top+dh*.56));y<h;y+=3) {
    const sourceY=(y-top)/scale;
    const drift=1.4*Math.sin(y*.09+t*.62)+.9*Math.sin(y*.15-t*.52);
    ctx.drawImage(lakeImage,0,sourceY,iw,3/scale,left+drift,y,dw,3);
  }
  scene.ripples=scene.ripples.filter(r=>time-r.start<2300);
  for(const r of scene.ripples) {
    const age=(time-r.start)/2300;
    ctx.strokeStyle='rgba(255,231,194,'+(.58*(1-age))+')';
    for(const ratio of [.68,1]) {
      ctx.beginPath();ctx.ellipse(r.x,r.y,2+age*95*ratio,1+age*24*ratio,0,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
}
function renderScenery(t) {
  frame=0;
  if(document.hidden) return;
  if(t-last>=60 || last===0 || reduced()) {
    for(const [canvas,scene] of scenes) {
      if(!canvas.isConnected) { scenes.delete(canvas);continue; }
      if(canvas.closest('dialog') && !canvas.closest('dialog').open) continue;
      drawLake(canvas,scene,t);
    }
    last=t;
  }
  if(!reduced() && lakeImage.complete) frame=requestAnimationFrame(renderScenery);
}
function repaint() {
  cancelAnimationFrame(frame);last=0;frame=requestAnimationFrame(renderScenery);
}
document.addEventListener('pointerdown',e=>{
  if(reduced() || e.target.closest('button,a,input,nav,form,.panel')) return;
  const modal=e.target.closest('dialog');
  const canvas=modal?modal.querySelector('.landscape'):document.querySelector('.world canvas');
  const scene=scenes.get(canvas);
  if(!scene)return;
  const box=canvas.getBoundingClientRect();
  scene.ripples.push({x:e.clientX-box.left,y:e.clientY-box.top,start:performance.now()});
  if(scene.ripples.length>4)scene.ripples.shift();
});
paintLake(document.querySelector('.world canvas'));
lakeImage.addEventListener('load',repaint);
window.addEventListener('resize',repaint);
motionPreference.addEventListener('change',repaint);
document.addEventListener('visibilitychange',repaint);
new MutationObserver(repaint).observe(document.body,{attributes:true,attributeFilter:['class']});
