/**
 * Deterministic build-time Zettelkasten link graph builder and layout engine.
 * Extracts real links (related, see_also, and inline /writing/ links) from
 * published notes and computes a well-spaced, zero-overlap SVG layout.
 */

const WIDTH = 1000;
const HEIGHT = 500;
const PAD_X = 68;
const PAD_Y = 54;
const MIN_DIST = 60;

/** Seeded PRNG (Mulberry32) for 100% reproducible builds. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildNoteGraph(notes, { resolveNote, tagLabel, noteSlug }) {
  const list = notes || [];
  const count = list.length;
  if (!count) {
    return { width: WIDTH, height: HEIGHT, nodeCount: 0, edgeCount: 0, nodes: [], edges: [] };
  }

  const nodes = list.map((n, index) => {
    const primaryTag = (n.data.tags || []).find((t) => t !== "notes") || "";
    const slug = noteSlug(n.page.fileSlug);
    return {
      index,
      id: slug,
      number: n.data.noteNumber ? String(n.data.noteNumber) : String(count - index),
      title: n.data.home_title || n.data.title || slug,
      url: n.url,
      topic: primaryTag ? tagLabel(primaryTag) : "Note",
      topicSlug: primaryTag,
      degree: 0,
      isNewest: index === 0,
      neighbors: [],
      x: 0,
      y: 0,
      r: 5,
      lx: 0,
      ly: 0,
      anchor: "middle",
    };
  });

  const urlToIndex = new Map(nodes.map((n) => [n.url, n.index]));
  const edgeSet = new Set();
  const edges = [];

  for (let i = 0; i < count; i++) {
    const n = list[i];
    const refs = [].concat(n.data.related || [], n.data.see_also || []);
    const raw = String(n.page.rawInput || "");
    for (const m of raw.matchAll(/\/writing\/([a-z0-9-]+)\/?/g)) refs.push(m[1]);
    for (const m of raw.matchAll(/#notes\/([a-z0-9-]+)/g)) refs.push(m[1]);

    for (const ref of refs) {
      const target = resolveNote(list, ref);
      if (!target) continue;
      const j = urlToIndex.get(target.url);
      if (j == null || j === i) continue;
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = a + "-" + b;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push({ a, b });
        nodes[a].degree++;
        nodes[b].degree++;
        nodes[a].neighbors.push(b);
        nodes[b].neighbors.push(a);
      }
    }
  }

  // Size nodes gently by degree (connection count)
  for (const node of nodes) {
    node.r = Number((4.6 + Math.min(node.degree, 9) * 0.62).toFixed(1));
  }

  // Initial deterministic positions: golden-angle ellipse ordered by topic so
  // related notes start near each other and untangle cleanly.
  const rand = mulberry32(0x5a377e1);
  const topicOrder = [...nodes].sort(
    (a, b) => a.topicSlug.localeCompare(b.topicSlug) || Number(a.number) - Number(b.number)
  );
  const golden = Math.PI * (3 - Math.sqrt(5));
  const cx = WIDTH / 2;
  const cy = HEIGHT / 2;

  topicOrder.forEach((node, rank) => {
    const frac = Math.sqrt((rank + 0.5) / count);
    const angle = rank * golden + (rand() - 0.5) * 0.18;
    node.x = cx + Math.cos(angle) * frac * (WIDTH * 0.39);
    node.y = cy + Math.sin(angle) * frac * (HEIGHT * 0.38);
  });

  // Force-directed simulation with aspect-aware bounds & collision separation
  const vx = new Float64Array(count);
  const vy = new Float64Array(count);
  const fx = new Float64Array(count);
  const fy = new Float64Array(count);

  const ITERS = 650;
  const idealEdge = 132;

  for (let iter = 0; iter < ITERS; iter++) {
    const progress = iter / ITERS;
    const temp = 1 - progress * 0.85;
    fx.fill(0);
    fy.fill(0);

    // Pairwise repulsion (Coulomb)
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        let dx = nodes[i].x - nodes[j].x;
        let dy = nodes[i].y - nodes[j].y;
        let dist2 = dx * dx + dy * dy;
        if (dist2 < 1) {
          dx = (rand() - 0.5) * 2;
          dy = (rand() - 0.5) * 2;
          dist2 = dx * dx + dy * dy + 0.1;
        }
        const dist = Math.sqrt(dist2);
        const rep = 4600 / dist2;
        const rx = (dx / dist) * rep;
        const ry = (dy / dist) * rep;
        fx[i] += rx;
        fy[i] += ry;
        fx[j] -= rx;
        fy[j] -= ry;
      }
    }

    // Spring attraction along edges
    for (const { a, b } of edges) {
      const dx = nodes[b].x - nodes[a].x;
      const dy = nodes[b].y - nodes[a].y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const diff = dist - idealEdge;
      const strength = 0.022;
      const sx = (dx / dist) * diff * strength;
      const sy = (dy / dist) * diff * strength;
      fx[a] += sx;
      fy[a] += sy;
      fx[b] -= sx;
      fy[b] -= sy;
    }

    // Gentle centering gravity (stronger on Y to keep a wide 2:1 balance)
    for (let i = 0; i < count; i++) {
      const gravX = nodes[i].degree === 0 ? 0.012 : 0.0045;
      const gravY = nodes[i].degree === 0 ? 0.024 : 0.014;
      fx[i] += (cx - nodes[i].x) * gravX;
      fy[i] += (cy - nodes[i].y) * gravY;
    }

    // Integrate with damping
    for (let i = 0; i < count; i++) {
      vx[i] = (vx[i] + fx[i]) * 0.72;
      vy[i] = (vy[i] + fy[i]) * 0.72;
      const step = Math.hypot(vx[i], vy[i]);
      const maxStep = 14 * temp + 1.5;
      if (step > maxStep) {
        vx[i] = (vx[i] / step) * maxStep;
        vy[i] = (vy[i] / step) * maxStep;
      }
      nodes[i].x += vx[i];
      nodes[i].y += vy[i];
    }

    // Collision separation so no two nodes crowd each other
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.hypot(dx, dy) || 0.1;
        const minD = MIN_DIST + (nodes[i].r + nodes[j].r) * 0.5;
        if (dist < minD) {
          const push = (minD - dist) * 0.5;
          const ux = dx / dist;
          const uy = dy / dist;
          nodes[i].x += ux * push;
          nodes[i].y += uy * push;
          nodes[j].x -= ux * push;
          nodes[j].y -= uy * push;
        }
      }
    }

    // Soft containment inside padded box
    for (let i = 0; i < count; i++) {
      if (nodes[i].x < PAD_X) nodes[i].x = PAD_X;
      if (nodes[i].x > WIDTH - PAD_X) nodes[i].x = WIDTH - PAD_X;
      if (nodes[i].y < PAD_Y) nodes[i].y = PAD_Y;
      if (nodes[i].y > HEIGHT - PAD_Y) nodes[i].y = HEIGHT - PAD_Y;
    }
  }

  // Fit gently to fill the padded frame cleanly without distorting spacing
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const availW = WIDTH - PAD_X * 2;
  const availH = HEIGHT - PAD_Y * 2;
  const scaleX = Math.min(1.18, availW / spanX);
  const scaleY = Math.min(1.18, availH / spanY);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  for (const n of nodes) {
    n.x = cx + (n.x - midX) * scaleX;
    n.y = cy + (n.y - midY) * scaleY;
  }

  // Final collision + clamp pass so minimum spacing is guaranteed after scaling
  for (let pass = 0; pass < 40; pass++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.hypot(dx, dy) || 0.1;
        const minD = MIN_DIST + (nodes[i].r + nodes[j].r) * 0.4;
        if (dist < minD) {
          const push = (minD - dist) * 0.52;
          const ux = dx / dist;
          const uy = dy / dist;
          nodes[i].x += ux * push;
          nodes[i].y += uy * push;
          nodes[j].x -= ux * push;
          nodes[j].y -= uy * push;
        }
      }
      if (nodes[i].x < PAD_X) nodes[i].x = PAD_X;
      if (nodes[i].x > WIDTH - PAD_X) nodes[i].x = WIDTH - PAD_X;
      if (nodes[i].y < PAD_Y) nodes[i].y = PAD_Y;
      if (nodes[i].y > HEIGHT - PAD_Y) nodes[i].y = HEIGHT - PAD_Y;
    }
  }

  // Round node coordinates and choose clearest label placement for each #NN
  for (const n of nodes) {
    n.x = Number(n.x.toFixed(1));
    n.y = Number(n.y.toFixed(1));
  }

  for (const n of nodes) {
    const off = n.r + 12;
    const candidates = [
      { lx: n.x, ly: n.y - off, anchor: "middle" }, // top
      { lx: n.x, ly: n.y + off + 8, anchor: "middle" }, // bottom
      { lx: n.x + n.r + 7, ly: n.y + 3.5, anchor: "start" }, // right
      { lx: n.x - n.r - 7, ly: n.y + 3.5, anchor: "end" }, // left
    ];

    let best = candidates[0];
    let bestScore = -Infinity;

    for (const c of candidates) {
      // Keep labels away from canvas borders
      if (c.lx < 32 || c.lx > WIDTH - 32 || c.ly < 24 || c.ly > HEIGHT - 16) continue;
      let minClear = Infinity;
      for (const other of nodes) {
        if (other.index === n.index) continue;
        const d = Math.hypot(c.lx - other.x, c.ly - other.y);
        if (d < minClear) minClear = d;
      }
      // Strongly avoid placing label along any incident edge direction
      let edgePenalty = 0;
      if (n.neighbors.length > 0) {
        const cxv = c.lx - n.x;
        const cyv = c.ly - n.y;
        const clen = Math.hypot(cxv, cyv) || 1;
        const cux = cxv / clen;
        const cuy = cyv / clen;
        for (const nb of n.neighbors) {
          const ex = nodes[nb].x - n.x;
          const ey = nodes[nb].y - n.y;
          const elen = Math.hypot(ex, ey) || 1;
          const dot = (ex / elen) * cux + (ey / elen) * cuy;
          if (dot > 0.45) edgePenalty += (dot - 0.45) * 95;
        }
      }
      const score = minClear - edgePenalty;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }

    n.lx = Number(best.lx.toFixed(1));
    n.ly = Number(best.ly.toFixed(1));
    n.anchor = best.anchor;
  }

  return {
    width: WIDTH,
    height: HEIGHT,
    nodeCount: nodes.length,
    edgeCount: edges.length,
    nodes,
    edges,
  };
}
