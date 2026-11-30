import React, { useEffect, useRef, useState } from 'react';
import { X, Eraser, Pen, Trash2, Grid, Eye } from 'lucide-react';

interface WhiteboardModalProps {
  open: boolean;
  onClose: () => void;
}

const COLORS = ['#111827', '#dc2626', '#1565c0', '#2e7d32', '#d97706', '#7c3aed'];

export const WhiteboardModal: React.FC<WhiteboardModalProps> = ({
  open,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [color, setColor] = useState('#1565c0');
  const [size, setSize] = useState(3);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [showGrid, setShowGrid] = useState(true);
  const [transparent, setTransparent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
  }, [open]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'eraser' ? size * 6 : size;
    ctx.globalCompositeOperation =
      tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const onUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div className={`wb-overlay ${transparent ? 'wb-transparent' : ''}`}>
      <div className="wb-container">
        <div className="wb-toolbar">
          <strong className="wb-title">🖊️ Bảng trắng giảng dạy</strong>

          <div className="wb-group">
            <button
              className={`wb-btn ${tool === 'pen' ? 'active' : ''}`}
              onClick={() => setTool('pen')}
            >
              <Pen size={14} /> Bút
            </button>
            <button
              className={`wb-btn ${tool === 'eraser' ? 'active' : ''}`}
              onClick={() => setTool('eraser')}
            >
              <Eraser size={14} /> Tẩy
            </button>
          </div>

          <div className="wb-group">
            {COLORS.map((c) => (
              <button
                key={c}
                className={`wb-dot ${color === c && tool === 'pen' ? 'active' : ''}`}
                style={{ background: c }}
                onClick={() => {
                  setColor(c);
                  setTool('pen');
                }}
              />
            ))}
          </div>

          <div className="wb-group">
            {[2, 4, 7].map((s) => (
              <button
                key={s}
                className={`wb-btn ${size === s ? 'active' : ''}`}
                onClick={() => setSize(s)}
              >
                {s}px
              </button>
            ))}
          </div>

          <div className="wb-group">
            <button
              className={`wb-btn ${showGrid ? 'active' : ''}`}
              onClick={() => setShowGrid((g) => !g)}
            >
              <Grid size={14} /> Lưới
            </button>
            <button
              className={`wb-btn ${transparent ? 'active' : ''}`}
              onClick={() => setTransparent((t) => !t)}
            >
              <Eye size={14} /> Trong suốt
            </button>
            <button className="wb-btn" onClick={clearCanvas}>
              <Trash2 size={14} /> Xóa bảng
            </button>
          </div>

          <button className="wb-btn wb-close" onClick={onClose}>
            <X size={15} /> Đóng
          </button>
        </div>

        <div className={`wb-stage ${showGrid && !transparent ? 'wb-grid' : ''}`}>
          <canvas
            ref={canvasRef}
            className="wb-canvas"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
        </div>
      </div>
    </div>
  );
};
