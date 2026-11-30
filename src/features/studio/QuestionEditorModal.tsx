import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { MathText } from '../../core/math-renderer/MathText';
import type { Question, QuestionOption } from '../../core/types';

interface QuestionEditorModalProps {
  question: Question;
  onClose: () => void;
  onSave: (updated: Question) => void;
}

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  question,
  onClose,
  onSave,
}) => {
  const [stem, setStem] = useState(question.stem);
  const [options, setOptions] = useState<QuestionOption[]>(
    question.options ? question.options.map((o) => ({ ...o })) : []
  );
  const [shortAnswer, setShortAnswer] = useState(question.shortAnswer ?? '');
  const [solution, setSolution] = useState(question.solution ?? '');

  const updateOptText = (idx: number, val: string) => {
    setOptions((prev) =>
      prev.map((o, i) => (i === idx ? { ...o, content: val } : o))
    );
  };

  const toggleOptCorrect = (idx: number) => {
    setOptions((prev) =>
      prev.map((o, i) => {
        if (question.part === 1) {
          return { ...o, isCorrect: i === idx };
        }
        return i === idx ? { ...o, isCorrect: !o.isCorrect } : o;
      })
    );
  };

  const handleSave = () => {
    onSave({
      ...question,
      stem,
      options: question.part === 3 ? undefined : options,
      shortAnswer: question.part === 3 ? shortAnswer : undefined,
      solution: solution.trim() ? solution : undefined,
    });
    onClose();
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box q-edit-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>✏️ Sửa nhanh Câu {question.index} (Phần {question.part})</h3>
          <button className="icon-btn-dark" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="tikz-modal-grid">
          <div className="tikz-code-col">
            <label>Đề bài (hỗ trợ LaTeX $...$)</label>
            <textarea
              className="tex-input"
              style={{ minHeight: 130 }}
              value={stem}
              onChange={(e) => setStem(e.target.value)}
            />

            {question.part !== 3 && (
              <>
                <label>
                  {question.part === 1
                    ? '4 Phương án (chọn 1 đáp án đúng)'
                    : '4 Mệnh đề Đúng/Sai (tick các ý Đúng)'}
                </label>
                <div className="edit-opts-list">
                  {options.map((opt, idx) => (
                    <div key={idx} className="edit-opt-row">
                      <input
                        type={question.part === 1 ? 'radio' : 'checkbox'}
                        checked={opt.isCorrect}
                        onChange={() => toggleOptCorrect(idx)}
                        title="Đánh dấu đáp án đúng"
                      />
                      <strong>{opt.label}.</strong>
                      <input
                        className="edit-opt-in"
                        value={opt.content}
                        onChange={(e) => updateOptText(idx, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}

            {question.part === 3 && (
              <div className="entry-field">
                <label>Đáp án trả lời ngắn</label>
                <input
                  value={shortAnswer}
                  onChange={(e) => setShortAnswer(e.target.value)}
                />
              </div>
            )}

            <label>Lời giải chi tiết</label>
            <textarea
              className="tex-input"
              style={{ minHeight: 100 }}
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
            />
          </div>

          <div className="tikz-preview-col">
            <label>Xem trước trực tiếp (KaTeX)</label>
            <div className="q-card" style={{ flex: 1, overflow: 'auto' }}>
              <div className="q-stem">
                <MathText text={stem} tikzBlocks={question.tikzBlocks} />
              </div>
              {question.part !== 3 && (
                <div className="q-options">
                  {options.map((o, idx) => (
                    <div
                      key={idx}
                      className={`q-opt ${o.isCorrect ? 'is-true' : ''}`}
                    >
                      <span className="opt-label">{o.label}.</span>
                      <MathText text={o.content} />
                    </div>
                  ))}
                </div>
              )}
              {question.part === 3 && (
                <div className="short-ans-preview">
                  Đáp án: <strong>{shortAnswer}</strong>
                </div>
              )}
              {solution && (
                <div className="q-solution">
                  <div className="sol-title">Lời giải</div>
                  <MathText text={solution} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="panel-actions" style={{ justifyContent: 'flex-end' }}>
          <button className="btn secondary" onClick={onClose}>
            Hủy
          </button>
          <button className="btn primary" onClick={handleSave}>
            <Save size={15} /> Lưu thay đổi
          </button>
        </div>
      </div>
    </div>
  );
};
