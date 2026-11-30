import React, { useState } from 'react';
import { X, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { TikzBlock } from '../../core/types';

interface TikzEditorModalProps {
  block: TikzBlock;
  onClose: () => void;
  onRecompile: (blockId: string, newCode: string) => Promise<TikzBlock>;
}

export const TikzEditorModal: React.FC<TikzEditorModalProps> = ({
  block,
  onClose,
  onRecompile,
}) => {
  const [code, setCode] = useState(block.rawCode);
  const [current, setCurrent] = useState<TikzBlock>(block);
  const [busy, setBusy] = useState(false);

  const handleCompile = async () => {
    setBusy(true);
    try {
      const updated = await onRecompile(block.id, code);
      setCurrent(updated);
    } catch (err) {
      setCurrent((prev) => ({
        ...prev,
        status: 'error',
        errorLog: err instanceof Error ? err.message : String(err),
      }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box tikz-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>📐 Trình sửa mã TikZ ({block.id})</h3>
          <button className="icon-btn-dark" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="tikz-modal-grid">
          <div className="tikz-code-col">
            <label>Mã nguồn TikZ (hỗ trợ %@step 1: Mô tả)</label>
            <textarea
              className="tex-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              style={{ minHeight: 280 }}
            />
            <div className="panel-actions">
              <button
                className="btn accent"
                onClick={handleCompile}
                disabled={busy}
              >
                <RefreshCw size={15} />{' '}
                {busy ? 'Đang biên dịch...' : 'Biên dịch lại TikZ → SVG'}
              </button>
            </div>
          </div>

          <div className="tikz-preview-col">
            <label>Kết quả SVG / Log lỗi LaTeX</label>
            <div className="tikz-preview-box">
              {current.svgInline ? (
                <div
                  className="tikz-svg"
                  dangerouslySetInnerHTML={{ __html: current.svgInline }}
                />
              ) : (
                <div className="tikz-placeholder">Chưa có hình SVG</div>
              )}
            </div>

            {current.status === 'done' && (
              <div className="status-ok">
                <CheckCircle2 size={15} /> Biên dịch thành công!
              </div>
            )}

            {current.errorLog && (
              <div className="error-log-box">
                <div className="err-title">
                  <AlertTriangle size={15} /> Log lỗi biên dịch:
                </div>
                <pre>{current.errorLog}</pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
