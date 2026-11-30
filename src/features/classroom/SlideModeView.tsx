import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  BookOpen,
  PenTool,
  ArrowLeft,
} from 'lucide-react';
import { MathText } from '../../core/math-renderer/MathText';
import { SolutionBox } from './SolutionBox';
import { LightboxModal } from './LightboxModal';
import type { Question, TikzBlock } from '../../core/types';

interface SlideModeViewProps {
  questions: Question[];
  onBack: () => void;
  onOpenWhiteboard: () => void;
}

export const SlideModeView: React.FC<SlideModeViewProps> = ({
  questions,
  onBack,
  onOpenWhiteboard,
}) => {
  const [idx, setIdx] = useState(0);
  const [fontScale, setFontScale] = useState(1.15);
  const [showKey, setShowKey] = useState(false);
  const [showSol, setShowSol] = useState(false);
  const [zoomHtml, setZoomHtml] = useState<string | null>(null);

  const q = questions[idx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setIdx((i) => Math.min(questions.length - 1, i + 1));
        setShowKey(false);
        setShowSol(false);
      } else if (e.key === 'ArrowLeft') {
        setIdx((i) => Math.max(0, i - 1));
        setShowKey(false);
        setShowSol(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [questions.length]);

  if (!q) return null;

  const openBlockZoom = (blk: TikzBlock) => {
    if (blk.svgInline) setZoomHtml(blk.svgInline);
  };

  return (
    <main className="slide-shell" style={{ fontSize: `${fontScale}rem` }}>
      <div className="slide-topbar">
        <button className="btn secondary" onClick={onBack}>
          <ArrowLeft size={15} /> Quay lại Studio
        </button>

        <div className="slide-nav">
          <button
            className="btn secondary"
            disabled={idx <= 0}
            onClick={() => {
              setIdx((i) => i - 1);
              setShowKey(false);
              setShowSol(false);
            }}
          >
            <ChevronLeft size={16} /> Câu trước
          </button>
          <span className="slide-counter">
            Câu <strong>{idx + 1}</strong> / {questions.length} (Gốc: Câu {q.index} • P{q.part})
          </span>
          <button
            className="btn secondary"
            disabled={idx >= questions.length - 1}
            onClick={() => {
              setIdx((i) => i + 1);
              setShowKey(false);
              setShowSol(false);
            }}
          >
            Câu sau <ChevronRight size={16} />
          </button>
        </div>

        <div className="slide-tools">
          <button
            className="wb-btn"
            onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
          >
            A-
          </button>
          <button
            className="wb-btn"
            onClick={() => setFontScale((s) => Math.min(1.6, Number((s + 0.1).toFixed(2))))}
          >
            A+
          </button>
          <button
            className={`btn ${showKey ? 'primary' : 'secondary'}`}
            onClick={() => setShowKey((k) => !k)}
          >
            {showKey ? <EyeOff size={15} /> : <Eye size={15} />}{' '}
            {showKey ? 'Ẩn đáp án' : 'Hiện đáp án'}
          </button>
          {q.solution && (
            <button
              className={`btn ${showSol ? 'accent' : 'secondary'}`}
              onClick={() => setShowSol((s) => !s)}
            >
              <BookOpen size={15} /> {showSol ? 'Ẩn lời giải' : 'Lời giải'}
            </button>
          )}
          <button className="btn secondary" onClick={onOpenWhiteboard}>
            <PenTool size={15} /> Bảng trắng
          </button>
        </div>
      </div>

      <div className="slide-stage">
        <div className="slide-left">
          <div className="q-stem">
            <MathText
              text={q.stem}
              tikzBlocks={q.tikzBlocks}
              onSelectTikz={openBlockZoom}
            />
          </div>

          {q.options && (
            <div className="q-options">
              {q.options.map((opt, i) => (
                <div
                  key={i}
                  className={`q-opt ${showKey && opt.isCorrect ? 'slide-key-hit' : ''}`}
                >
                  <span className="opt-label">{opt.label}.</span>
                  <MathText text={opt.content} />
                </div>
              ))}
            </div>
          )}

          {q.part === 3 && showKey && (
            <div className="short-ans-preview">
              Đáp án: <strong>{q.shortAnswer}</strong>
            </div>
          )}

          {showSol && q.solution && (
            <SolutionBox solution={q.solution} title="Lời giải chi tiết" />
          )}
        </div>
      </div>

      {zoomHtml && (
        <LightboxModal
          svgHtml={zoomHtml}
          title={`Hình vẽ — Câu ${idx + 1}`}
          onClose={() => setZoomHtml(null)}
        />
      )}
    </main>
  );
};
