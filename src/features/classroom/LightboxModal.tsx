import React, { useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

interface LightboxModalProps {
  svgHtml: string;
  title?: string;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  svgHtml,
  title = 'Phóng to hình vẽ',
  onClose,
}) => {
  const [scale, setScale] = useState(1.25);

  return (
    <div className="lightbox-bg" onClick={onClose}>
      <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
        <strong>{title}</strong>
        <div className="lightbox-tools">
          <button
            className="wb-btn"
            onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
          >
            <ZoomOut size={15} />
          </button>
          <span>{Math.round(scale * 100)}%</span>
          <button
            className="wb-btn"
            onClick={() => setScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
          >
            <ZoomIn size={15} />
          </button>
          <button className="wb-btn" onClick={() => setScale(1)}>
            <RotateCcw size={14} /> 100%
          </button>
          <button className="wb-btn" onClick={onClose}>
            <X size={15} /> Đóng
          </button>
        </div>
      </div>

      <div className="lightbox-stage" onClick={(e) => e.stopPropagation()}>
        <div
          className="lightbox-content"
          style={{ transform: `scale(${scale})` }}
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      </div>
    </div>
  );
};
