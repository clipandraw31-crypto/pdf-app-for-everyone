import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, PenTool, Trash2, Undo2 } from 'lucide-react';
import { InkStroke } from '../types/folium';

interface SketchCanvasProps {
  strokes: InkStroke[];
  onChange: (nextStrokes: InkStroke[]) => void;
  isDark: boolean;
}

const PEN_COLORS_LIGHT = ['#0f172a', '#0f6b66', '#2563eb', '#b45309', '#dc2626'];
const PEN_COLORS_DARK = ['#f1f5f9', '#4fd1c5', '#60a5fa', '#fbbf24', '#f87171'];

export function SketchCanvas({ strokes, onChange, isDark }: SketchCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);

  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [color, setColor] = useState<string>(isDark ? '#f1f5f9' : '#0f172a');
  const [width, setWidth] = useState<number>(3);
  const [isDrawing, setIsDrawing] = useState(false);

  const palette = isDark ? PEN_COLORS_DARK : PEN_COLORS_LIGHT;

  useEffect(() => {
    // Keep default ink readable when theme switches
    if (isDark && color === '#0f172a') setColor('#f1f5f9');
    if (!isDark && color === '#f1f5f9') setColor('#0f172a');
  }, [isDark, color]);

  const drawAll = (draftStroke: InkStroke | null = null) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Subtle dot grid for handwriting alignment
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    const gap = 24;
    for (let x = gap; x < rect.width; x += gap) {
      for (let y = gap; y < rect.height; y += gap) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    const list = draftStroke ? [...strokes, draftStroke] : strokes;
    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (stroke.tool === 'eraser') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = isDark ? '#0d1117' : '#ffffff';
        ctx.lineWidth = stroke.width * 2.2;
      } else if (stroke.tool === 'highlighter') {
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
      } else {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
      }

      ctx.beginPath();
      const first = stroke.points[0];
      ctx.moveTo(first.x * rect.width, first.y * rect.height);
      if (stroke.points.length === 1) {
        ctx.lineTo(first.x * rect.width + 0.1, first.y * rect.height + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          const p = stroke.points[i];
          ctx.lineTo(p.x * rect.width, p.y * rect.height);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    drawAll();
    const handleResize = () => drawAll(activeStrokeRef.current);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [strokes, isDark]);

  const toNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = toNormalizedPoint(e);
    const stroke: InkStroke = {
      id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool,
      color: tool === 'highlighter' && (color === '#0f172a' || color === '#f1f5f9') ? '#f59e0b' : color,
      width: tool === 'highlighter' ? 16 : tool === 'eraser' ? 10 : width,
      points: [point],
    };
    activeStrokeRef.current = stroke;
    setIsDrawing(true);
    drawAll(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return;
    const point = toNormalizedPoint(e);
    activeStrokeRef.current = {
      ...activeStrokeRef.current,
      points: [...activeStrokeRef.current.points, point],
    };
    drawAll(activeStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setIsDrawing(false);
    onChange([...strokes, finished]);
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    onChange(strokes.slice(0, -1));
  };

  const handleClear = () => {
    if (strokes.length === 0) return;
    onChange([]);
  };

  return (
    <div className="flex flex-col h-full min-h-[380px]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tool === 'pen'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Pen</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('highlighter')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tool === 'highlighter'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>Highlight</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tool === 'eraser'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Erase</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            {palette.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Select ink color ${swatch}`}
                className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                  color === swatch ? 'ring-2 ring-offset-2 ring-accent-600 dark:ring-accent-400 dark:ring-offset-slate-900 scale-110' : ''
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>

          {tool === 'pen' && (
            <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Size</span>
              <input
                type="range"
                min={1}
                max={8}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="w-16 accent-accent-600 dark:accent-accent-400 cursor-pointer"
              />
            </label>
          )}

          <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={handleUndo}
              disabled={strokes.length === 0}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
              title="Undo stroke"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={strokes.length === 0}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 disabled:opacity-35 transition-colors cursor-pointer"
              title="Clear canvas"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div ref={containerRef} className="relative flex-1 bg-white dark:bg-[#0d1117] touch-none select-none overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block cursor-crosshair"
        />
        <div className="pointer-events-none absolute bottom-3 right-4 text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
          {strokes.length} vector {strokes.length === 1 ? 'stroke' : 'strokes'} saved
        </div>
      </div>
    </div>
  );
}
