import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pen, Trash2 } from 'lucide-react';
import { MathText } from '../../core/math-renderer/MathText';

interface SolutionBoxProps {
  solution: string;
  title?: string;
}

const PEN_COLORS = ['#dc2626', '#1565c0', '#2e7d32', '#d97706'];

export const SolutionBox: React.FC<SolutionBoxProps> = ({
  solution,
  title = 'Lời giải chi tiết',
}) => {
  const [full, setFull] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#dc2626');
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    if (!drawing || !boxRef.current || !canvasRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    canvasRef.current.width = rect.width;
    canvasRef.current.height = rect.height;
  }, [drawing, full]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activeRef.current = true;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const clearPen = () => {
    const c = canvasRef.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  return (
    <div
      ref={boxRef}
      className={`q-solution ${full ? 'sol-fullscreen' : ''} ${
        drawing ? 'sol-drawing' : ''
      }`}
    >
      <div className="sol-header">
        <span className="sol-title">{title}</span>
        <div className="sol-tools">
          {drawing && (
            <>
              {PEN_COLORS.map((c) => (
                <button
                  key={c}
                  className={`wb-dot ${color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                />
              ))}
              <button className="wb-btn" onClick={clearPen} title="Xóa nét bút">
                <Trash2 size={13} />
              </button>
            </>
          )}
          <button
            className={`wb-btn ${drawing ? 'active' : ''}`}
            onClick={() => setDrawing((d) => !d)}
          >
            <Pen size={13} /> {drawing ? 'Tắt bút' : 'Bút giảng'}
          </button>
          <button
            className="wb-btn"
            onClick={() => setFull((f) => !f)}
            title={full ? 'Thu nhỏ' : 'Toàn màn hình'}
          >
            {full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      <div className="sol-body">
        <MathText text={solution} />
      </div>

      <canvas
        ref={canvasRef}
        className="sol-canvas"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => {
          activeRef.current = false;
        }}
        onPointerCancel={() => {
          activeRef.current = false;
        }}
      />
    </div>
  );
};
