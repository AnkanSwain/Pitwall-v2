import { useEffect, type RefObject } from 'react';

export function useResizeCanvas(canvasRef: RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    function resize() {
      const rect = canvas!.parentElement!.getBoundingClientRect();
      canvas!.width = rect.width;
      canvas!.height = rect.height;
    }
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [canvasRef]);
}

/** Runs `draw` every frame via requestAnimationFrame, always alive regardless of data changes. */
export function useAnimationFrame(
  draw: (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void,
  canvasRef: RefObject<HTMLCanvasElement | null>,
) {
  useEffect(() => {
    let frame: number;
    function loop() {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) draw(ctx, canvas);
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [draw, canvasRef]);
}
