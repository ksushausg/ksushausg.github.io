// Damped springs transmit a drag through the connected component.
const GraphPhysics = (() => {
  const states = new WeakMap();
  function state(nodes) {
    if (!states.has(nodes)) states.set(nodes, {sleeping:false, quiet:0});
    return states.get(nodes);
  }
  function wake(nodes) { const s=state(nodes);s.sleeping=false;s.quiet=0; }
  function sleep(nodes) {
    state(nodes).sleeping=true;
    nodes.forEach(n=>{n.vx=n.vy=0;});
  }
  function step(nodes, edges, dt = 1) {
    const s=state(nodes), dragging=nodes.some(n=>n.grab);
    if (dragging) wake(nodes);
    if (s.sleeping) return;
    const steps = Math.max(1, Math.ceil(dt / .5));
    for (let i = 0; i < steps; i++) integrate(nodes, edges, dt / steps);
    // Freeze settled positions together, so tiny spring forces cannot shimmer at high zoom.
    const speed=Math.max(...nodes.map(n=>Math.hypot(n.vx,n.vy)));
    s.quiet=!dragging&&speed<.08?s.quiet+dt:0;
    if(s.quiet>=45) sleep(nodes);
  }
  function integrate(nodes, edges, dt) {
    const forces = new Map(nodes.map(n => [n, {x: 0, y: 0}]));
    // Independent centering, repulsion and elastic links keep an open cloud.
    const cx = nodes.reduce((sum, n) => sum + n.gx, 0) / nodes.length;
    const cy = nodes.reduce((sum, n) => sum + n.gy, 0) / nodes.length;
    const area = nodes.reduce((sum, n) => sum + (n.hw * 2 + 44) * (n.hh * 2 + 44), 0);
    const radius = Math.max(160, Math.sqrt(area / Math.PI) * 1.5);
    nodes.forEach(n => {
      const dx = (n.gx - cx) / 1.15, dy = (n.gy - cy) / .9, distance = Math.hypot(dx, dy) || 1;
      const pull = distance * .0008 + Math.max(0, distance - radius) * .008;
      forces.get(n).x -= dx / distance * pull;
      forces.get(n).y -= dy / distance * pull;
    });
    edges.forEach(([a, b]) => {
      const dx = b.gx - a.gx, dy = b.gy - a.gy, distance = Math.hypot(dx, dy) || 1;
      const extension = distance - a.rest.get(b);
      const relativeSpeed = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / distance;
      const force = (extension * .055 + relativeSpeed * .2) / Math.sqrt(Math.max(a.nb.size, b.nb.size, 1));
      const fx = dx / distance * force, fy = dy / distance * force;
      forces.get(a).x += fx; forces.get(a).y += fy;
      forces.get(b).x -= fx; forces.get(b).y -= fy;
    });
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], dx = b.gx - a.gx, dy = b.gy - a.gy;
      const distance = Math.hypot(dx, dy) || 1;
      let fx = dx / distance * 2400 / Math.max(distance * distance, 400);
      let fy = dy / distance * 2400 / Math.max(distance * distance, 400);
      const ox = a.hw + b.hw + 44 - Math.abs(dx), oy = a.hh + b.hh + 44 - Math.abs(dy);
      if (ox > 0 && oy > 0) {
        // Blend the escape directions continuously instead of flipping axes.
        const weightX = 1 / (1 + Math.exp((ox - oy) / 12));
        fx += dx / Math.sqrt(dx * dx + 16) * ox * weightX * .24;
        fy += dy / Math.sqrt(dy * dy + 16) * oy * (1 - weightX) * .24;
      }
      forces.get(a).x -= fx; forces.get(a).y -= fy;
      forces.get(b).x += fx; forces.get(b).y += fy;
    }
    const damping = Math.pow(.72, dt);
    nodes.forEach(n => {
      if (n.grab) return;
      const f = forces.get(n);
      n.vx = (n.vx + f.x * dt) * damping;
      n.vy = (n.vy + f.y * dt) * damping;
      const speed = Math.hypot(n.vx, n.vy), limit = 12;
      if (speed > limit) {n.vx *= limit / speed; n.vy *= limit / speed;}
      n.gx += n.vx * dt; n.gy += n.vy * dt;
    });
  }
  function release(node) {
    node.grab = false;
    // Let stretched links start the return; don't inject a reverse kick.
    node.vx = node.vy = 0;
  }
  return {step, release, wake, sleep};
})();
