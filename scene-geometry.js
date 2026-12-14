// Shared geometry keeps the artifacts and the star field on one spiral.
const PortfolioGeometry = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function orderGalaxy(nodes, order) {
    return order.flatMap(id => nodes.filter(n => n.c === id && ['hub', 'img', 'num', 'cv'].includes(n.t))
      .sort((a, b) => Number(['hub', 'cv'].includes(b.t)) - Number(['hub', 'cv'].includes(a.t))));
  }

  function layoutSpiral(rawSizes, width, height, innerRadius) {
    const cap = 140, sizes = rawSizes.map(v => Math.min(v, cap));
    const fit = rawSizes.map(v => Math.min(1, cap / v));
    const maxSize = Math.max(...sizes), hx = Math.max(70, width / 2 - 36), hy = Math.max(70, height / 2 - 96);
    const radius = Math.min(hx, hy), ex = clamp(hx / radius, 1, 1.45), ey = clamp(hy / radius, 1, 1.45);
    const attempt = baseScale => {
      const scale = r => baseScale * (.3 + .95 * clamp(r / radius, 0, 1));
      let r = Math.min(innerRadius, radius * .55) + 30 * baseScale, th = -Math.PI / 2;
      const points = [], path = [{r, th}];
      const advance = distance => {
        for (let left = distance; left > 0;) {
          const step = Math.min(left, 4);
          th += step / r;
          r += (maxSize * scale(r) * 1.7 + 14) / TAU * step / r;
          path.push({r, th}); left -= step;
        }
      };
      for (let i = 0; i < sizes.length; i++) {
        const distance = sizes[i] * scale(r) + 5;
        advance(distance / 2);
        points.push({r, th, sc: scale(r) * fit[i]});
        advance(distance / 2);
        if (r + sizes[i] * scale(r) / 2 > radius) return null;
      }
      return {points, path, ex, ey, band: Math.min(16, maxSize * baseScale * .12)};
    };
    let lo = .025, hi = 1.4, best = attempt(lo);
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2, candidate = attempt(mid);
      if (candidate) {best = candidate; lo = mid;} else hi = mid;
    }
    return best;
  }

  function spiralPoint(pattern, point, rotation = 0, zoom = 1) {
    const angle = point.th + rotation;
    const radius = point.r + pattern.band * (Math.sin(point.th * 1.7 + .3) * 1.5 + Math.sin(point.th * 3.1) * .65);
    return {x: Math.cos(angle) * radius * pattern.ex * zoom, y: Math.sin(angle) * radius * pattern.ey * zoom};
  }

  function sampleSpiral(pattern, position, band = 0) {
    const at = clamp(position, 0, 1) * (pattern.path.length - 1), i = Math.floor(at), mix = at - i;
    const a = pattern.path[i], b = pattern.path[Math.min(i + 1, pattern.path.length - 1)];
    return {r: a.r + (b.r - a.r) * mix + band * pattern.band, th: a.th + (b.th - a.th) * mix};
  }

  // The avatar shares the planet's zoom and center. Render only a viewport
  // sized surface, even when the enlarged planet extends beyond the screen.
  function avatarFrame({radius, zoom, ringMix, width, height, centerY, panX, panY}) {
    const modelHeight = radius * 1.32 * zoom * (1 - ringMix * .58);
    return {
      modelHeight,
      left: -width / 2 - panX,
      top: -centerY - panY,
      scaleX: modelHeight * 2 / width,
      scaleY: modelHeight * 2 / height,
      offsetX: panX * 2 / width,
      offsetY: 1 - (centerY + panY) * 2 / height
    };
  }

  // Clip each line to the rendered card bounds, including scale and hover.
  function edgeSegment(a, b, padding = 3) {
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    if (!dx && !dy) return null;
    const escape = rect => Math.min(
      dx ? (rect.width / 2 + padding) / Math.abs(dx) : Infinity,
      dy ? (rect.height / 2 + padding) / Math.abs(dy) : Infinity
    );
    const start = escape(a), end = escape(b);
    if (start + end >= 1) return null;
    return {x1: ax + dx * start, y1: ay + dy * start, x2: bx - dx * end, y2: by - dy * end};
  }

  return {orderGalaxy, layoutSpiral, spiralPoint, sampleSpiral, avatarFrame, edgeSegment};
})();
