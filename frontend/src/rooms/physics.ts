// What the live games with rolling things share: golf's balls and carrom's pieces.

export interface Moving {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Pushes something out of what it hit, `depth` along (nx, ny), and turns it around with `keep` of its speed into it. True for a real knock. */
export function bounce(b: Moving, nx: number, ny: number, depth: number, keep: number): boolean {
  b.x += nx * depth;
  b.y += ny * depth;
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return false;
  b.vx -= (1 + keep) * into * nx;
  b.vy -= (1 + keep) * into * ny;
  return into < -30;
}

/** Two round things whose middles can't be nearer than `reach`: apart again, and with their new speeds. True when they knocked. */
export function bump(a: Moving, b: Moving, reach: number, keep: number, weightA = 1, weightB = 1): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= reach || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const apart = (reach - d) / 2;
  a.x -= nx * apart;
  a.y -= ny * apart;
  b.x += nx * apart;
  b.y += ny * apart;
  const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (into <= 0) return false;
  const push = ((1 + keep) * into) / (1 / weightA + 1 / weightB);
  a.vx -= (push / weightA) * nx;
  a.vy -= (push / weightA) * ny;
  b.vx += (push / weightB) * nx;
  b.vy += (push / weightB) * ny;
  return true;
}
