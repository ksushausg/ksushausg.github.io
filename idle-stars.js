// Surface samples travel from the scanned figure to a full-screen star field.
class AvatarStars {
  constructor(positions, indices, random) {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'avatar-stars';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
    document.body.prepend(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.points = [];
    const samplesPerFace = Math.max(1, Math.ceil(5500 / (indices.length / 3)));
    for (let sample = 0; sample < (indices.length / 3) * samplesPerFace; sample++) {
      const k = Math.floor(sample / samplesPerFace) * 3;
      const id = sample + 1, seed = random(id);
      const a = indices[k] * 3, b = indices[k + 1] * 3, c = indices[k + 2] * 3;
      const u = Math.sqrt(random(id + 19.7)), v = random(id + 41.2);
      const p = [0, 1, 2].map(j => (1 - u) * positions[a + j] + u * (1 - v) * positions[b + j] + u * v * positions[c + j]);
      // Wide spiral arms and a diffuse field share the artifact coordinates.
      this.points.push({ p, seed,
        x: random(id + 22.9), y: random(id + 35.3),
        arm: random(id + 14.4) < .64,
        spread: (random(id + 63.8) + random(id + 88.3) + random(id + 113.4) - 1.5) * 1.6,
        size: .28 + Math.pow(random(id + 18.3), 4) * 1.05,
        phase: random(id + 55.1) * Math.PI * 2 });
    }
  }
  draw({ width, height, dpr, progress, yaw, pitch, modelHeight, time, opacity, reduced, spiral, rotation=0, zoom=1, centerY=height/2, panX=0, panY=0 }) {
    const canvas = this.canvas, ctx = this.ctx;
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (progress <= .0001 || opacity <= 0) return;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    ctx.fillStyle = '#e9efff';
    for (const star of this.points) {
      const local = Math.max(0, Math.min(1, (progress - star.seed * .65) / (1 - star.seed * .65)));
      if (local <= 0) continue;
      const ease = local * local * (3 - 2 * local), p = star.p;
      const x = (p[0] * cy + p[2] * sy) * modelHeight;
      const z = -p[0] * sy + p[2] * cy;
      const y = -(p[1] * cx + z * sx) * modelHeight;
      const orbit = reduced ? 0 : Math.sin(local * Math.PI) * (star.seed - .5) * 160;
      let targetX=star.x*width-width/2,targetY=star.y*height-height/2;
      if(spiral){
        if(star.arm){
          const sample=PortfolioGeometry.sampleSpiral(spiral,star.seed);
          sample.r+=star.spread*Math.min(width,height)*.0675;
          const point=PortfolioGeometry.spiralPoint(spiral,sample,rotation,zoom);
          targetX=point.x;targetY=point.y;
        }else{
          targetX=(star.x-.5)*width*1.35*zoom;
          targetY=(star.y-.5)*height*1.1*zoom;
        }
      }
      const px=width/2+panX+x*(1-ease)+targetX*ease+orbit;
      const py=centerY+panY+y*(1-ease)+targetY*ease;
      const twinkle = reduced ? .8 : .65 + .35 * Math.sin(time * .8 + star.phase) ** 2;
      ctx.globalAlpha = opacity * Math.min(1, local * 12) * twinkle * (.4 + .6 * ease) * (spiral ? (star.arm ? .8 : .45) : 1);
      ctx.beginPath(); ctx.arc(px, py, star.size, 0, Math.PI * 2); ctx.fill();
      if (star.seed > .975) {
        ctx.globalAlpha *= .2;
        ctx.beginPath(); ctx.arc(px, py, star.size * 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
