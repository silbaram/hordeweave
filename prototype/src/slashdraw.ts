import { CFG } from './config';
import { Pulse, slashAngle } from './sim';

/**
 * proto-0.5: drawing of the warrior's front slash, shared by the flat and the HD-2D look. All in world
 * pixels on a 2D canvas already translated to the camera. Warm colours keep it apart from the mage's ring.
 */

const facing = (pu: Pulse) => Math.atan2(pu.dy, pu.dx);

function arc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), a0, a1);
}

function sector(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, Math.max(0, r), a0, a1);
  ctx.closePath();
}

/** floor light under the bodies: the part of the arc the blade has swept, then a fading outline */
export function slashFloor(ctx: CanvasRenderingContext2D, pu: Pulse, strength = 1) {
  const k = Math.min(1, pu.age / pu.expand);
  const a0 = facing(pu) - pu.half;
  if (k < 1) {
    const g = ctx.createRadialGradient(pu.x, pu.y, 0, pu.x, pu.y, pu.radius);
    g.addColorStop(0, `rgba(255, 200, 120, ${0.05 * strength})`);
    g.addColorStop(0.85, `rgba(255, 210, 140, ${0.2 * strength})`);
    g.addColorStop(1, 'rgba(255, 210, 140, 0)');
    ctx.fillStyle = g;
    sector(ctx, pu.x, pu.y, pu.radius, a0, slashAngle(pu, k));
    ctx.fill();
  } else {
    const a = Math.max(0, 1 - (pu.age - pu.expand) / pu.afterglow);
    ctx.strokeStyle = `rgba(255, 200, 130, ${0.3 * a * strength})`;
    ctx.lineWidth = 3;
    arc(ctx, pu.x, pu.y, pu.radius - 1, a0, a0 + 2 * pu.half);
    ctx.stroke();
  }
}

/** light layer while the blade sweeps: a warm band behind the blade, the crisp arc edge and the blade itself */
export function slashLight(ctx: CanvasRenderingContext2D, pu: Pulse) {
  const k = Math.min(1, pu.age / pu.expand);
  if (k >= 1) return;
  const a0 = facing(pu) - pu.half;
  const a1 = slashAngle(pu, k);
  const fade = 1 - 0.4 * k;
  ctx.strokeStyle = `rgba(255, 170, 90, ${0.45 * fade})`;
  ctx.lineWidth = 7;
  arc(ctx, pu.x, pu.y, pu.radius - 3, Math.max(a0, a1 - 0.9), a1);
  ctx.stroke();
  // crisp edge and blade = the real hit front
  ctx.strokeStyle = `rgba(255, 246, 225, ${0.95 * fade})`;
  ctx.lineWidth = 2;
  arc(ctx, pu.x, pu.y, pu.radius, a0, a1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pu.x + Math.cos(a1) * 8, pu.y + Math.sin(a1) * 8);
  ctx.lineTo(pu.x + Math.cos(a1) * pu.radius, pu.y + Math.sin(a1) * pu.radius);
  ctx.stroke();
}

/** where the bright core of the slash sits right now (for glow sprites and lights) */
export function slashCore(pu: Pulse): [number, number] {
  const a1 = slashAngle(pu, pu.age / pu.expand);
  return [pu.x + Math.cos(a1) * pu.radius * 0.6, pu.y + Math.sin(a1) * pu.radius * 0.6];
}

/** dashed outline of the arc the next slash will cover, in front of the warrior */
export function slashMarker(ctx: CanvasRenderingContext2D, x: number, y: number, fx: number, fy: number, r: number, alpha: number) {
  const half = (CFG.slash.arcDeg * Math.PI) / 360;
  const b = Math.atan2(fy, fx);
  ctx.strokeStyle = `rgba(255, 236, 200, ${alpha})`;
  sector(ctx, x, y, r, b - half, b + half);
  ctx.stroke();
}
