import React, { useMemo, useState } from 'react';
import {
  X,
  FileUp,
  FileText,
  Code2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Database,
  Sparkles,
} from 'lucide-react';
import {
  extractTextWithLatexFromDocx,
  lintQuestions,
  plainTextToExTest,
} from '../../core/converters/docxToTex';
import { parseTexDocument } from '../../core/tex-parser/parser';
import { MathText } from '../../core/math-renderer/MathText';
import type { Question } from '../../core/types';

interface ConvertAndStudioModalProps {
  initialTex: string;
  onClose: () => void;
  onImportQuestions: (questions: Question[], rawTex: string) => void;
}

const SAMPLE_PLAIN = `Câu 1: Giá trị cực đại của hàm số $y = x^3 - 3x + 2$ là
A. $0$
*B. $4$
C. $2$
D. $-1$
Lời giải: Ta có $y' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$. Hàm số đạt cực đại tại $x = -1$ với $y_{\\text{CĐ}} = 4$.

Câu 2: Xét tính đúng sai của các khẳng định sau cho hàm số $f(x) = \\dfrac{x+1}{x-1}$:
a) Tập xác định của hàm số là $\\mathbb{R} \\setminus \\{1\\}$. (Đ)
b) Đồ thị hàm số có tiệm cận ngang $y = -1$. (S)
c) Hàm số nghịch biến trên khoảng $(1; +\\infty)$. (Đ)
d) Hàm số có 1 điểm cực trị. (S)

Câu 3: Tính tích phân $I = \\int_0^2 3x^2 dx$.
Đáp án: 8`;

export const ConvertAndStudioModal: React.FC<ConvertAndStudioModalProps> = ({
  initialTex,
  onClose,
  onImportQuestions,
}) => {
  const [tab, setTab] = useState<'docx' | 'text' | 'studio'>('docx');
  const [plainInput, setPlainInput] = useState(SAMPLE_PLAIN);
  const [texCode, setTexCode] = useState(initialTex);
  const [docxInfo, setDocxInfo] = useState<string | null>(null);
  const [docxError, setDocxError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const parsedPreview = useMemo(() => parseTexDocument(texCode), [texCode]);
  const lintIssues = useMemo(
    () => lintQuestions(parsedPreview.questions),
    [parsedPreview.questions]
  );

  const handleDocxUpload = async (file: File) => {
    setDocxError(null);
    setDocxInfo(null);
    try {
      const { plainText, equationCount } = await extractTextWithLatexFromDocx(file);
      setPlainInput(plainText);
      const converted = plainTextToExTest(plainText);
      setTexCode(converted.tex);
      setDocxInfo(
        `✅ Đã đọc "${file.name}": chuyển đổi ${equationCount} công thức Equation (OMML) → LaTeX và tách được ${converted.questionCount} câu hỏi.`
      );
      setTab('studio');
    } catch (err) {
      setDocxError(
        `Lỗi đọc file .docx: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleConvertPlain = () => {
    const converted = plainTextToExTest(plainInput);
    setTexCode(converted.tex);
    setDocxInfo(`✅ Đã chuyển ${converted.questionCount} câu hỏi sang chuẩn ex_test.`);
    setTab('studio');
  };

  const handleCopyTex = async () => {
    await navigator.clipboard.writeText(texCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePushToBank = () => {
    if (parsedPreview.questions.length === 0) return;
    onImportQuestions(parsedPreview.questions, texCode);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 1180, width: '96%', maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h3>
              <Sparkles size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
              Chuyển đổi Word (.docx) &amp; Soạn thảo 2 cột
            </h3>
            <div className="filter-pills">
              <button
                className={`q-pill ${tab === 'docx' ? 'active' : ''}`}
                onClick={() => setTab('docx')}
              >
                <FileUp size={13} /> Word (.docx) → LaTeX
              </button>
              <button
                className={`q-pill ${tab === 'text' ? 'active' : ''}`}
                onClick={() => setTab('text')}
              >
                <FileText size={13} /> Văn bản (*) → ex_test
              </button>
              <button
                className={`q-pill ${tab === 'studio' ? 'active' : ''}`}
                onClick={() => setTab('studio')}
              >
                <Code2 size={13} /> Soạn 2 cột &amp; Soát đề ({parsedPreview.questions.length} câu)
              </button>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto' }}>
          {docxInfo && <div className="save-toast" style={{ marginBottom: '0.75rem' }}>{docxInfo}</div>}
          {docxError && (
            <div className="tab-warn-banner" style={{ marginBottom: '0.75rem' }}>
              {docxError}
            </div>
          )}

          {tab === 'docx' && (
            <div className="docx-dropzone">
              <FileUp size={36} color="var(--pri)" />
              <h4>Tải lên file đề thi Word (.docx)</h4>
              <p className="hint-text" style={{ maxWidth: 580, textAlign: 'center' }}>
                Hệ thống tự động giải nén trực tiếp trên trình duyệt, chuyển đổi công thức{' '}
                <strong>Word Equation (OMML)</strong> sang <code>$...$</code> LaTeX, nhận diện đáp án
                đúng (gạch chân / tô đỏ / dấu <code>*</code>) và tách thành chuẩn <code>ex_test</code>.
              </p>
              <label className="btn primary" style={{ cursor: 'pointer', marginTop: '0.5rem' }}>
                <FileUp size={16} /> Chọn file .docx từ máy tính
                <input
                  type="file"
                  accept=".docx"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleDocxUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          )}

          {tab === 'text' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <p className="hint-text">
                Dán đề văn bản thường: đánh dấu <code>*</code> trước đáp án đúng (VD: <code>*B. 4</code>),
                thêm <code>(Đ)</code> / <code>(S)</code> sau ý Đúng/Sai, hoặc <code>Đáp án: ...</code> cho Phần III.
              </p>
              <textarea
                className="tex-input"
                style={{ minHeight: 340 }}
                value={plainInput}
                onChange={(e) => setPlainInput(e.target.value)}
                spellCheck={false}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button className="btn primary" onClick={handleConvertPlain}>
                  <Sparkles size={15} /> Chuyển sang ex_test &amp; Xem trước
                </button>
              </div>
            </div>
          )}

          {tab === 'studio' && (
            <div className="split-studio">
              {/* Cột trái: Mã .tex */}
              <div className="split-pane">
                <div className="split-head">
                  <strong>Mã nguồn LaTeX (ex_test)</strong>
                  <button className="btn secondary" onClick={() => void handleCopyTex()}>
                    {copied ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}{' '}
                    {copied ? 'Đã chép' : 'Chép mã'}
                  </button>
                </div>
                <textarea
                  className="tex-input"
                  style={{ flex: 1, minHeight: 420 }}
                  value={texCode}
                  onChange={(e) => setTexCode(e.target.value)}
                  spellCheck={false}
                />
              </div>

              {/* Cột phải: Xem nhanh KaTeX + Soát lỗi đề */}
              <div className="split-pane">
                <div className="split-head">
                  <strong>Xem nhanh KaTeX ({parsedPreview.questions.length} câu)</strong>
                  <span
                    className={`linter-pill ${
                      lintIssues.some((i) => i.severity === 'error')
                        ? 'err'
                        : lintIssues.length > 0
                        ? 'warn'
                        : 'ok'
                    }`}
                  >
                    {lintIssues.length === 0 ? (
                      <>
                        <CheckCircle2 size={13} /> Soát đề: Chuẩn 100%
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={13} /> {lintIssues.length} lưu ý soát đề
                      </>
                    )}
                  </span>
                </div>

                {lintIssues.length > 0 && (
                  <div className="linter-box">
                    {lintIssues.slice(0, 8).map((iss, idx) => (
                      <div key={idx} className={`lint-row ${iss.severity}`}>
                        <strong>Câu {iss.questionIndex}:</strong> {iss.message}
                      </div>
                    ))}
                  </div>
                )}

                <div className="split-preview-list">
                  {parsedPreview.questions.map((q) => (
                    <div key={q.id} className="q-card" style={{ padding: '0.75rem' }}>
                      <div className="q-meta">
                        <strong>Câu {q.index}</strong> (Phần {q.part})
                      </div>
                      <div className="q-stem">
                        <MathText text={q.stem} tikzBlocks={q.tikzBlocks} />
                      </div>
                      {q.options && (
                        <div className="bank-card-opts" style={{ marginTop: '0.4rem' }}>
                          {q.options.map((o, i) => (
                            <div
                              key={i}
                              className={`mini-opt ${o.isCorrect ? 'is-true' : ''}`}
                            >
                              <strong>{o.label}.</strong> <MathText text={o.content} />
                            </div>
                          ))}
                        </div>
                      )}
                      {q.part === 3 && (
                        <div className="short-ans-preview">
                          Đáp án: <strong>{q.shortAnswer || '(trống)'}</strong>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 1.25rem', borderTop: '1px solid var(--line)' }}>
          <span className="hint-text">
            Tổng nhận diện: <strong>{parsedPreview.questions.length}</strong> câu hỏi
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn secondary" onClick={onClose}>
              Đóng
            </button>
            <button
              className="btn primary"
              disabled={parsedPreview.questions.length === 0}
              onClick={handlePushToBank}
            >
              <Database size={15} /> Nạp {parsedPreview.questions.length} câu vào Ngân hàng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
