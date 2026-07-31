import { useRef } from 'react';
import { useF1Store } from '../../store/f1Store';
import type { CarPosition, Driver, TimingLine } from '../../lib/f1/types';
import { useAnimationFrame, useResizeCanvas } from './useCanvas';

/**
 * Car positions on a 2D track outline. Reads store.getState() directly inside
 * the rAF loop instead of subscribing via hooks, so high-frequency position
 * ticks redraw the canvas without triggering a React re-render.
 */
export function TrackMapView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useResizeCanvas(canvasRef);
  useAnimationFrame(draw, canvasRef);
  return <canvas id="track-canvas" ref={canvasRef} />;
}

function draw(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const { drivers, positions, timing, trackPoints, positionBounds, connectionStatus } = useF1Store.getState();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const hasPositions = Object.keys(positions).length > 0;
  const hasOutline = trackPoints.length > 20;

  function toCanvas(x: number, y: number) {
    const b = positionBounds;
    const pad = 60;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;
    const rangeX = b.maxX - b.minX || 1;
    const rangeY = b.maxY - b.minY || 1;
    const scale = Math.min(w / rangeX, h / rangeY);
    const cx = pad + (x - b.minX) * scale + (w - rangeX * scale) / 2;
    const cy = pad + (y - b.minY) * scale + (h - rangeY * scale) / 2;
    return { cx, cy };
  }

  if (!hasPositions) {
    ctx.textAlign = 'center';
    if (connectionStatus !== 'connected') {
      ctx.fillStyle = '#2a2a2a';
      ctx.font = 'bold 20px Titillium Web';
      ctx.fillText('No Live Session', canvas.width / 2, canvas.height / 2 - 10);
      ctx.font = '13px Titillium Web';
      ctx.fillStyle = '#333';
      ctx.fillText('Click Connect to watch for an active F1 session', canvas.width / 2, canvas.height / 2 + 18);
    } else {
      ctx.fillStyle = '#2a2a2a';
      ctx.font = 'bold 16px Titillium Web';
      ctx.fillText('Position data unavailable for this session', canvas.width / 2, canvas.height / 2 - 10);
      ctx.font = '12px Titillium Web';
      ctx.fillStyle = '#333';
      ctx.fillText('Switch to Race Order view for live timing →', canvas.width / 2, canvas.height / 2 + 18);
    }
    ctx.textAlign = 'left';
    return;
  }

  if (hasOutline) {
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = '#ffffff';
    for (const [x, y] of trackPoints) {
      const { cx, cy } = toCanvas(x, y);
      ctx.beginPath();
      ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const sorted = Object.values(drivers).sort((a, b) => {
    const pa = timing[a.driverNumber]?.position || 99;
    const pb = timing[b.driverNumber]?.position || 99;
    return pa - pb;
  });

  for (const driver of sorted) {
    const pos = positions[driver.driverNumber];
    if (!pos || pos.status === 'OffTrack') continue;
    drawCarDot(ctx, toCanvas, driver, pos, timing);
  }
}

function drawCarDot(
  ctx: CanvasRenderingContext2D,
  toCanvas: (x: number, y: number) => { cx: number; cy: number },
  driver: Driver,
  pos: CarPosition,
  timing: Record<string, TimingLine>,
) {
  const { cx, cy } = toCanvas(pos.x, pos.y);
  const color = '#' + (driver.teamColour || '888888');
  const tPos = timing[driver.driverNumber]?.position ?? '?';
  const tla = driver.nameAcronym || driver.driverNumber;
  const labelX = cx + 10;
  const labelY = cy - 8;

  const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
  grd.addColorStop(0, color + '55');
  grd.addColorStop(1, 'transparent');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = 'bold 9px Titillium Web';
  const tw = ctx.measureText(tla).width;
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(labelX - 2, labelY - 9, tw + 10, 12);

  ctx.font = '7px Share Tech Mono';
  ctx.fillStyle = color;
  ctx.fillText(String(tPos), labelX, labelY);

  ctx.font = 'bold 9px Titillium Web';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(tla, labelX + 9, labelY);
}
