import { useEffect, useRef } from 'react';

interface VisualizerProps {
  getAnalyserData: () => Uint8Array;
  getWaveformData: () => Uint8Array;
  isPlaying: boolean;
}

export default function Visualizer({ getAnalyserData, getWaveformData, isPlaying }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const buildingsRef = useRef<Array<{x: number; w: number; h: number; windows: boolean[][]}>>([]);
  const starsRef = useRef<Array<{x: number; y: number; brightness: number; speed: number}>>([]);
  const timeRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      generateBuildings();
      generateStars();
    };

    const generateBuildings = () => {
      const buildings: typeof buildingsRef.current = [];
      let x = -20;
      while (x < canvas.width + 50) {
        const w = 60 + Math.random() * 100;
        const h = 150 + Math.random() * 300;
        const floors = Math.floor(h / 28);
        const cols = Math.floor(w / 22);
        const windows: boolean[][] = [];
        for (let f = 0; f < floors; f++) {
          const row: boolean[] = [];
          for (let c = 0; c < cols; c++) {
            row.push(Math.random() > 0.6); // ~40% windows lit
          }
          windows.push(row);
        }
        buildings.push({ x, w, h, windows });
        x += w + 2 + Math.random() * 8;
      }
      buildingsRef.current = buildings;
    };

    const generateStars = () => {
      const stars: typeof starsRef.current = [];
      for (let i = 0; i < 80; i++) {
        stars.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height * 0.4,
          brightness: Math.random(),
          speed: 0.5 + Math.random() * 2,
        });
      }
      starsRef.current = stars;
    };

    resize();
    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      timeRef.current += 0.016;
      const t = timeRef.current;
      const w = canvas.width;
      const h = canvas.height;

      // Sky gradient - dark blue/purple doomer night
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#0a0a1a');
      skyGrad.addColorStop(0.3, '#121228');
      skyGrad.addColorStop(0.6, '#1a1a35');
      skyGrad.addColorStop(1, '#0d0d1f');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Stars
      starsRef.current.forEach(star => {
        const flicker = 0.5 + 0.5 * Math.sin(t * star.speed + star.x);
        const alpha = star.brightness * flicker * 0.8;
        ctx.fillStyle = `rgba(200, 210, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, 1 + star.brightness, 0, Math.PI * 2);
        ctx.fill();
      });

      // Moon glow
      const moonX = w * 0.8;
      const moonY = h * 0.12;
      const moonGrad = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, 100);
      moonGrad.addColorStop(0, 'rgba(200, 200, 255, 0.15)');
      moonGrad.addColorStop(0.5, 'rgba(150, 150, 220, 0.05)');
      moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(moonX - 100, moonY - 100, 200, 200);
      
      // Moon
      ctx.fillStyle = 'rgba(220, 220, 240, 0.9)';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
      ctx.fill();

      // Get audio data
      const freqData = isPlaying ? getAnalyserData() : new Uint8Array(128);
      const waveData = isPlaying ? getWaveformData() : new Uint8Array(128);

      // Buildings (background layer - far)
      const buildings = buildingsRef.current;
      buildings.forEach((b, i) => {
        const baseY = h - b.h * 0.6;
        
        // Building body
        const bGrad = ctx.createLinearGradient(b.x, baseY, b.x, h);
        bGrad.addColorStop(0, '#1a1a2e');
        bGrad.addColorStop(1, '#0f0f1a');
        ctx.fillStyle = bGrad;
        ctx.fillRect(b.x, baseY, b.w, h - baseY);

        // Building outline
        ctx.strokeStyle = 'rgba(40, 40, 80, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x, baseY, b.w, h - baseY);

        // Windows
        const floors = b.windows.length;
        const cols = b.windows[0]?.length || 0;
        const winW = 12;
        const winH = 16;
        const spacingX = (b.w - 10) / Math.max(cols, 1);
        const spacingY = (h - baseY - 20) / Math.max(floors, 1);

        for (let f = 0; f < floors; f++) {
          for (let c = 0; c < cols; c++) {
            if (b.windows[f][c]) {
              const wx = b.x + 8 + c * spacingX;
              const wy = baseY + 10 + f * spacingY;
              
              // Window glow based on audio
              let intensity = 0.4;
              if (isPlaying && freqData.length > 0) {
                const freqIdx = Math.min(
                  Math.floor((c + f * cols) / (floors * cols) * freqData.length * 0.5),
                  freqData.length - 1
                );
                intensity = 0.3 + ((freqData[freqIdx] || 0) / 255) * 0.7;
              }
              
              const warmth = Math.random() > 0.7 ? '255, 180, 50' : '255, 220, 100';
              ctx.fillStyle = `rgba(${warmth}, ${intensity})`;
              ctx.fillRect(wx, wy, winW, winH);
              
              // Window glow
              if (intensity > 0.5) {
                const glowGrad = ctx.createRadialGradient(
                  wx + winW/2, wy + winH/2, 0,
                  wx + winW/2, wy + winH/2, winW * 2
                );
                glowGrad.addColorStop(0, `rgba(${warmth}, ${intensity * 0.2})`);
                glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = glowGrad;
                ctx.fillRect(wx - winW, wy - winH, winW * 4, winH * 4);
              }
            }
          }
        }
      });

      // Ground
      ctx.fillStyle = '#0a0a12';
      ctx.fillRect(0, h - 40, w, 40);
      
      // Ground reflection line
      const reflGrad = ctx.createLinearGradient(0, h - 40, 0, h);
      reflGrad.addColorStop(0, 'rgba(60, 60, 120, 0.3)');
      reflGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = reflGrad;
      ctx.fillRect(0, h - 40, w, 40);

      // Waveform overlay
      if (isPlaying && waveData.length > 0) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(100, 140, 255, 0.4)';
        ctx.lineWidth = 2;
        const sliceWidth = w / waveData.length;
        let x = 0;
        for (let i = 0; i < waveData.length; i++) {
          const v = waveData[i] / 128.0;
          const y = (v * h * 0.15) + h * 0.5;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }
        ctx.stroke();

        // Frequency bars at bottom
        const barCount = 64;
        const barWidth = w / barCount;
        for (let i = 0; i < barCount; i++) {
          const idx = Math.min(Math.floor(i / barCount * freqData.length * 0.6), freqData.length - 1);
          const val = (freqData[idx] || 0) / 255;
          const barH = val * 60;
          
          const hue = 220 + val * 40;
          ctx.fillStyle = `hsla(${hue}, 60%, 50%, ${val * 0.6})`;
          ctx.fillRect(i * barWidth, h - 40 - barH, barWidth - 1, barH);
        }
      }

      // Atmospheric fog
      const fogGrad = ctx.createLinearGradient(0, h * 0.6, 0, h);
      fogGrad.addColorStop(0, 'rgba(20, 20, 50, 0)');
      fogGrad.addColorStop(1, 'rgba(20, 20, 50, 0.4)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, h * 0.6, w, h * 0.4);

      animFrameRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, getAnalyserData, getWaveformData]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full"
      style={{ zIndex: 0 }}
    />
  );
}
