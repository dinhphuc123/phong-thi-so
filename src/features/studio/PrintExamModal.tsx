import React, { useState } from 'react';
import { X, Printer } from 'lucide-react';
import { MathText } from '../../core/math-renderer/MathText';
import type { Question } from '../../core/types';

interface PrintExamModalProps {
  questions: Question[];
  onClose: () => void;
}

export const PrintExamModal: React.FC<PrintExamModalProps> = ({
  questions,
  onClose,
}) => {
  const [dept, setDept] = useState('SỞ GIÁO DỤC VÀ ĐÀO TẠO');
  const [school, setSchool] = useState('TRƯỜNG THPT CHUYÊN');
  const [examTitle, setExamTitle] = useState('ĐỀ KIỂM TRA ĐỊNH KỲ MÔN TOÁN 12');
  const [examCode, setExamCode] = useState('101');
  const [duration, setDuration] = useState('90 phút');
  const [includeAnswers, setIncludeAnswers] = useState(false);
  const [includeSolutions, setIncludeSolutions] = useState(false);

  const p1 = questions.filter((q) => q.part === 1);
  const p2 = questions.filter((q) => q.part === 2);
  const p3 = questions.filter((q) => q.part === 3);

  const renderSection = (title: string, list: Question[]) => {
    if (list.length === 0) return null;
    return (
      <div className="a4-section">
        <h4 className="a4-sec-title">{title}</h4>
        {list.map((q, idx) => (
          <div key={q.id} className="a4-q">
            <div className="a4-q-stem">
              <strong>Câu {idx + 1}. </strong>
              <MathText text={q.stem} tikzBlocks={q.tikzBlocks} />
            </div>
            {q.part === 1 && q.options && (
              <div className="a4-opts">
                {q.options.map((o, i) => (
                  <div
                    key={i}
                    className={`a4-opt ${includeAnswers && o.isCorrect ? 'a4-ans-hit' : ''}`}
                  >
                    <strong>{o.label}.</strong> <MathText text={o.content} />
                  </div>
                ))}
              </div>
            )}
            {q.part === 2 && q.options && (
              <div className="a4-tf-list">
                {q.options.map((o, i) => (
                  <div key={i} className="a4-tf-item">
                    <strong>{o.label})</strong> <MathText text={o.content} />
                    {includeAnswers && (
                      <span className="a4-ans-hit" style={{ marginLeft: 6 }}>
                        ({o.isCorrect ? 'Đúng' : 'Sai'})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {q.part === 3 && includeAnswers && (
              <div className="a4-ans-hit" style={{ marginTop: 4 }}>
                Đáp án: {q.shortAnswer}
              </div>
            )}
            {includeSolutions && q.solution && (
              <div className="a4-sol">
                <strong>Lời giải: </strong>
                <MathText text={q.solution} />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="modal-backdrop print-modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel print-modal-panel"
        style={{ maxWidth: 960, width: '96%', maxHeight: '94vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header no-print">
          <h3>
            <Printer size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
            Xuất PDF / In đề chuẩn giấy A4 ({questions.length} câu)
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn primary" onClick={() => window.print()}>
              <Printer size={15} /> In / Lưu PDF ngay
            </button>
            <button className="icon-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="print-config-bar no-print">
          <input value={dept} onChange={(e) => setDept(e.target.value)} placeholder="Sở GD&ĐT" />
          <input value={school} onChange={(e) => setSchool(e.target.value)} placeholder="Tên trường" />
          <input value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="Tên kỳ thi" />
          <input value={examCode} onChange={(e) => setExamCode(e.target.value)} placeholder="Mã đề" style={{ width: 80 }} />
          <input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Thời gian" style={{ width: 95 }} />
          <label className="chk-inline">
            <input
              type="checkbox"
              checked={includeAnswers}
              onChange={(e) => setIncludeAnswers(e.target.checked)}
            />{' '}
            Tô đáp án đúng
          </label>
          <label className="chk-inline">
            <input
              type="checkbox"
              checked={includeSolutions}
              onChange={(e) => setIncludeSolutions(e.target.checked)}
            />{' '}
            Kèm lời giải
          </label>
        </div>

        <div className="modal-body a4-scroll-wrap">
          <div className="a4-sheet">
            <div className="a4-header-grid">
              <div className="a4-h-left">
                <div>{dept}</div>
                <strong>{school}</strong>
                <div className="a4-sub">ĐỀ CHÍNH THỨC</div>
              </div>
              <div className="a4-h-right">
                <strong>{examTitle}</strong>
                <div>Thời gian làm bài: {duration} (không kể thời gian phát đề)</div>
                <div className="a4-code-box">Mã đề: {examCode}</div>
              </div>
            </div>

            <div className="a4-student-line">
              <span>Họ và tên thí sinh: ............................................................</span>
              <span>Số báo danh: ..............................</span>
            </div>

            {renderSection('PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.', p1)}
            {renderSection('PHẦN II. Câu trắc nghiệm đúng sai.', p2)}
            {renderSection('PHẦN III. Câu trắc nghiệm trả lời ngắn.', p3)}

            <div className="a4-footer-end">---------- HẾT ----------</div>
          </div>
        </div>
      </div>
    </div>
  );
};
