import { useRef } from 'react';
import { useF1Store } from '../../store/f1Store';
import type { Driver, TimingLine } from '../../lib/f1/types';
import { useAnimationFrame, useResizeCanvas } from './useCanvas';

/**
 * "Virtual straight" — field spread horizontally by gap to leader. Derived
 * entirely from TimingData, so it works even when Position.z isn't broadcast.
 */
export function RaceOrderView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useResizeCanvas(canvasRef);
  useAnimationFrame(draw, canvasRef);
  return <canvas id="track-canvas" ref={canvasRef} />;
}

function parseGap(gapStr: string | undefined): { secs: number | null; lapped: boolean; laps?: number } {
  if (!gapStr) return { secs: 0, lapped: false };
  const clean = gapStr.replace('+', '').trim();
  if (/\dL$/i.test(clean)) return { secs: null, lapped: true, laps: parseInt(clean) };
  const secs = parseFloat(clean);
  return { secs: isNaN(secs) ? 0 : secs, lapped: false };
}

function draw(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const { drivers, timing, connectionStatus } = useF1Store.getState();
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const sorted = Object.values(drivers)
    .filter((d) => timing[d.driverNumber]?.position)
    .sort((a, b) => (timing[a.driverNumber]?.position || 99) - (timing[b.driverNumber]?.position || 99));

  if (sorted.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2a2a2a';
    ctx.font = 'bold 20px Titillium Web';
    ctx.fillText('No Session Data', W / 2, H / 2 - 10);
    ctx.font = '13px Titillium Web';
    ctx.fillStyle = '#333';
    ctx.fillText(connectionStatus === 'connected' ? 'Waiting for timing data…' : 'Click Connect to start', W / 2, H / 2 + 18);
    ctx.textAlign = 'left';
    return;
  }

  const onTrack = sorted.filter((d) => !timing[d.driverNumber]?.inPit && !timing[d.driverNumber]?.pitOut);
  const pitOut = sorted.filter((d) => timing[d.driverNumber]?.pitOut);
  const inPit = sorted.filter((d) => timing[d.driverNumber]?.inPit);
  const lapped = onTrack.filter((d) => parseGap(timing[d.driverNumber]?.gap).lapped);
  const leadLap = onTrack.filter((d) => !parseGap(timing[d.driverNumber]?.gap).lapped);

  const padL = 56;
  const padR = 56;
  const trackW = W - padL - padR;
  const trackY = H * 0.34;

  const maxGap = Math.max(...leadLap.map((d) => parseGap(timing[d.driverNumber]?.gap).secs || 0), 1);

  const lineGrad = ctx.createLinearGradient(padL, 0, padL + trackW, 0);
  lineGrad.addColorStop(0, 'rgba(255,255,255,0.18)');
  lineGrad.addColorStop(0.6, 'rgba(255,255,255,0.06)');
  lineGrad.addColorStop(1, 'rgba(255,255,255,0.01)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL, trackY);
  ctx.lineTo(padL + trackW, trackY);
  ctx.stroke();

  ctx.font = '9px Share Tech Mono';
  ctx.fillStyle = '#2a2a2a';
  ctx.textAlign = 'left';
  ctx.fillText('ON TRACK', padL, trackY - 26);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let t = 10; t < maxGap; t += 10) {
    const tx = padL + (t / maxGap) * trackW * 0.88;
    ctx.beginPath();
    ctx.moveTo(tx, trackY - 6);
    ctx.lineTo(tx, trackY + 6);
    ctx.stroke();
    ctx.font = '8px Share Tech Mono';
    ctx.fillStyle = '#1e1e1e';
    ctx.textAlign = 'center';
    ctx.fillText(`${t}s`, tx, trackY + 18);
  }

  drawLeadLap(ctx, leadLap, timing, { padL, trackW, trackY, maxGap });
  drawLapped(ctx, lapped, timing, { padL, trackW, trackY });
  drawBottomOfField(ctx, pitOut, inPit, timing, { W, H, trackY });

  ctx.textAlign = 'left';
}

function drawLeadLap(
  ctx: CanvasRenderingContext2D,
  leadLap: Driver[],
  timing: Record<string, TimingLine>,
  layout: { padL: number; trackW: number; trackY: number; maxGap: number },
) {
  const { padL, trackW, trackY, maxGap } = layout;

  leadLap.forEach((driver, i) => {
    const t = timing[driver.driverNumber];
    const color = '#' + (driver.teamColour || '888888');
    const gap = parseGap(t?.gap);
    const pos = t?.position;
    const isP1 = pos === 1;

    const xFrac = isP1 ? 0.06 : 0.06 + ((gap.secs || 0) / maxGap) * 0.82;
    const x = padL + xFrac * trackW;

    const above = isP1 ? true : i % 2 === 0;
    const tickEnd = above ? -12 : 12;

    ctx.strokeStyle = color + '33';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, trackY);
    ctx.lineTo(x, trackY + tickEnd);
    ctx.stroke();

    const r = isP1 ? 10 : 8;
    const grd = ctx.createRadialGradient(x, trackY, 0, x, trackY, r + 8);
    grd.addColorStop(0, color + '44');
    grd.addColorStop(1, 'transparent');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, trackY, r + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, trackY, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.font = `bold ${isP1 ? 9 : 8}px Share Tech Mono`;
    ctx.textAlign = 'center';
    ctx.fillText(String(pos ?? ''), x, trackY + 3.5);

    const tlaY = above ? trackY - r - 10 : trackY + r + 18;
    ctx.font = `bold ${isP1 ? 11 : 10}px Titillium Web`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(driver.nameAcronym || '', x, tlaY);

    if (!isP1 && (gap.secs || 0) > 0) {
      const gapY = above ? tlaY - 11 : tlaY + 12;
      ctx.font = '8px Share Tech Mono';
      ctx.fillStyle = '#3a3a3a';
      ctx.textAlign = 'center';
      ctx.fillText('+' + (gap.secs ?? 0).toFixed(1) + 's', x, gapY);
    }

    ctx.textAlign = 'left';
  });
}

function drawLapped(
  ctx: CanvasRenderingContext2D,
  lapped: Driver[],
  timing: Record<string, TimingLine>,
  layout: { padL: number; trackW: number; trackY: number },
) {
  if (lapped.length === 0) return;
  const { padL, trackW, trackY } = layout;
  const lxBase = padL + trackW * 0.9;

  ctx.font = '8px Share Tech Mono';
  ctx.fillStyle = '#252525';
  ctx.textAlign = 'left';
  ctx.fillText('LAPPED', lxBase, trackY - 26);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(lxBase - 10, trackY - 18);
  ctx.lineTo(lxBase - 10, trackY + 18);
  ctx.stroke();
  ctx.setLineDash([]);

  lapped.forEach((driver, i) => {
    const t = timing[driver.driverNumber];
    const color = '#' + (driver.teamColour || '888888');
    const gap = parseGap(t?.gap);
    const x = lxBase + i * 24;

    const grd = ctx.createRadialGradient(x, trackY, 0, x, trackY, 10);
    grd.addColorStop(0, color + '22');
    grd.addColorStop(1, 'transparent');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, trackY, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, trackY, 6, 0, Math.PI * 2);
    ctx.fillStyle = color + '55';
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.font = 'bold 7px Share Tech Mono';
    ctx.textAlign = 'center';
    ctx.fillText(String(t?.position ?? ''), x, trackY + 2.5);

    ctx.font = '9px Titillium Web';
    ctx.fillStyle = color + '88';
    ctx.fillText(driver.nameAcronym || '', x, trackY - 14);

    ctx.font = '7px Share Tech Mono';
    ctx.fillStyle = '#2a2a2a';
    ctx.fillText((gap.laps || 1) + 'L', x, trackY + 18);

    ctx.textAlign = 'left';
  });
}

function drawBottomOfField(
  ctx: CanvasRenderingContext2D,
  pitOut: Driver[],
  inPit: Driver[],
  timing: Record<string, TimingLine>,
  layout: { W: number; H: number; trackY: number },
) {
  const bottomDrivers = [...pitOut, ...inPit];
  if (bottomDrivers.length === 0) return;
  const { W, H } = layout;

  const dotR = 7;
  const dotSpacing = 52;
  const zoneY = H * 0.74;

  const groups: { label: string; color: string; drivers: Driver[] }[] = [];
  if (pitOut.length > 0) groups.push({ label: 'OUT LAP', color: '#ffd700', drivers: pitOut });
  if (inPit.length > 0) groups.push({ label: 'IN PIT', color: '#444', drivers: inPit });

  const groupGap = 30;
  const totalW = pitOut.length * dotSpacing + inPit.length * dotSpacing + (groups.length > 1 ? groupGap : 0) - dotSpacing;
  const startX = (W - totalW) / 2;

  ctx.font = '9px Share Tech Mono';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a2a2a';
  ctx.fillText('BOTTOM OF FIELD', W / 2, zoneY - 30);

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(startX - 20, zoneY);
  ctx.lineTo(startX + totalW + 20, zoneY);
  ctx.stroke();
  ctx.setLineDash([]);

  let xCursor = startX;

  groups.forEach((group, gi) => {
    ctx.font = '8px Share Tech Mono';
    ctx.fillStyle = group.color;
    ctx.textAlign = 'center';
    const groupCentreX = xCursor + ((group.drivers.length - 1) * dotSpacing) / 2;
    ctx.fillText(group.label, groupCentreX, zoneY - 14);

    group.drivers.forEach((driver) => {
      const t = timing[driver.driverNumber];
      const color = '#' + (driver.teamColour || '888888');
      const x = xCursor;

      const grd = ctx.createRadialGradient(x, zoneY, 0, x, zoneY, dotR + 6);
      grd.addColorStop(0, color + '33');
      grd.addColorStop(1, 'transparent');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(x, zoneY, dotR + 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, zoneY, dotR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      if (group.label === 'OUT LAP') {
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, zoneY, dotR + 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, zoneY, dotR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.font = 'bold 7px Share Tech Mono';
      ctx.textAlign = 'center';
      ctx.fillText(String(t?.position ?? ''), x, zoneY + 2.5);

      ctx.font = 'bold 9px Titillium Web';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(driver.nameAcronym || '', x, zoneY - dotR - 6);

      xCursor += dotSpacing;
    });

    if (gi < groups.length - 1) xCursor += groupGap;
  });
}
