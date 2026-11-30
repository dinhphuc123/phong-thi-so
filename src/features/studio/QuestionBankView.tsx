import React, { useMemo, useState } from 'react';
import {
  Search,
  Upload,
  Shuffle,
  Cpu,
  Download,
  Printer,
  Play,
  Presentation,
  Edit3,
  CheckSquare,
  Square,
  Code2,
  ChevronLeft,
  ChevronRight,
  Database,
  Trash2,
  Sparkles,
  Tag,
  Star,
  Copy,
  Check,
  Eye,
  EyeOff,
  BarChart2,
  HardDriveDownload,
  HardDriveUpload,
  LayoutGrid,
  LayoutList,
} from 'lucide-react';
import { MathText } from '../../core/math-renderer/MathText';
import { SolutionBox } from '../classroom/SolutionBox';
import {
  downloadTextFile,
  exportQuestionsToTex,
} from '../../core/tex-parser/exporter';
import type {
  CognitiveLevel,
  GradeFolder,
  Question,
  TikzBlock,
  TopicFolder,
} from '../../core/types';

type FilterMode =
  | 'all'
  | 'p1'
  | 'p2'
  | 'p3'
  | 'has-tikz'
  | 'tikz-error'
  | 'starred'
  | 'selected';

interface QuestionBankViewProps {
  rawTex: string;
  preamble: string;
  compilerUrl: string;
  questions: Question[];
  topics: TopicFolder[];
  selectedIds: Set<string>;
  compileProgress: { done: number; total: number } | null;
  saveToast?: string | null;
  onChangeRawTex: (val: string) => void;
  onChangeCompilerUrl: (val: string) => void;
  onParseTex: () => void;
  onSaveToBank: (grade: GradeFolder, topicId: string, level: CognitiveLevel) => void;
  onAutoClassifyAll: () => void;
  onBulkAssign: (
    ids: string[],
    grade: GradeFolder,
    topicId: string,
    level: CognitiveLevel
  ) => void;
  onQuickClassifyOne: (
    q: Question,
    topicId: string,
    level?: CognitiveLevel
  ) => void;
  onToggleStar: (q: Question) => void;
  onOpenCoverage: () => void;
  onOpenConvertStudio: () => void;
  onOpenPrintPdf: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onDeleteQuestion: (qId: string) => void;
  onUploadFile: (file: File) => void;
  onToggleSelect: (qId: string) => void;
  onSetSelectedIds: (ids: Set<string>) => void;
  onEditQuestion: (q: Question) => void;
  onSelectTikz: (blk: TikzBlock) => void;
  onQuickCompileTikz: (blk: TikzBlock) => void;
  autoRenderTikz: boolean;
  onCompileCartTikz: () => void;
  onPublishCart: () => void;
  onLaunchSlideMode: () => void;
  onLaunchExamMode: () => void;
}

const PAGE_SIZE = 24;

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  rawTex,
  preamble,
  compilerUrl,
  questions,
  topics,
  selectedIds,
  compileProgress,
  saveToast,
  onChangeRawTex,
  onChangeCompilerUrl,
  onParseTex,
  onSaveToBank,
  onAutoClassifyAll,
  onBulkAssign,
  onQuickClassifyOne,
  onToggleStar,
  onOpenCoverage,
  onOpenConvertStudio,
  onOpenPrintPdf,
  onExportBackup,
  onImportBackup,
  onDeleteQuestion,
  onUploadFile,
  onToggleSelect,
  onSetSelectedIds,
  onEditQuestion,
  onSelectTikz,
  onQuickCompileTikz,
  autoRenderTikz,
  onCompileCartTikz,
  onPublishCart,
  onLaunchSlideMode,
  onLaunchExamMode,
}) => {
  const [showTexDrawer, setShowTexDrawer] = useState(false);
  const [importGrade, setImportGrade] = useState<GradeFolder>('Lớp 12');
  const [importTopicId, setImportTopicId] = useState<string>('');
  const [importLevel, setImportLevel] = useState<CognitiveLevel>('TH');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [page, setPage] = useState(1);
  const [showAllSolutions, setShowAllSolutions] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const handleCopyTex = async (q: Question) => {
    const tex = exportQuestionsToTex([q], '', '');
    await navigator.clipboard.writeText(tex);
    setCopiedId(q.id);
    setTimeout(() => setCopiedId((cur) => (cur === q.id ? null : cur)), 1600);
  };

  // Matrix randomizer counts
  const [mP1, setMP1] = useState(12);
  const [mP2, setMP2] = useState(4);
  const [mP3, setMP3] = useState(6);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (filter === 'p1' && q.part !== 1) return false;
      if (filter === 'p2' && q.part !== 2) return false;
      if (filter === 'p3' && q.part !== 3) return false;
      if (filter === 'has-tikz' && !q.tikzBlocks?.length) return false;
      if (
        filter === 'tikz-error' &&
        !q.tikzBlocks?.some((b) => b.status === 'error')
      )
        return false;
      if (filter === 'starred' && !q.starred) return false;
      if (filter === 'selected' && !selectedIds.has(q.id)) return false;
      if (qLower) {
        const hay = `câu ${q.index} ${q.stem} ${q.solution ?? ''}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, filter, search, selectedIds]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const cartStats = useMemo(() => {
    const picked = questions.filter((q) => selectedIds.has(q.id));
    let p1 = 0;
    let p2 = 0;
    let p3 = 0;
    let tikzTotal = 0;
    for (const q of picked) {
      if (q.part === 1) p1++;
      else if (q.part === 2) p2++;
      else p3++;
      tikzTotal += q.tikzBlocks?.length ?? 0;
    }
    return { total: picked.length, p1, p2, p3, tikzTotal, picked };
  }, [questions, selectedIds]);

  const handleMatrixPick = () => {
    const pickRandom = (arr: Question[], n: number) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, Math.max(0, n));
    };
    const next = new Set<string>();
    for (const q of pickRandom(questions.filter((x) => x.part === 1), mP1))
      next.add(q.id);
    for (const q of pickRandom(questions.filter((x) => x.part === 2), mP2))
      next.add(q.id);
    for (const q of pickRandom(questions.filter((x) => x.part === 3), mP3))
      next.add(q.id);
    onSetSelectedIds(next);
  };

  const handleExportTex = () => {
    const list = cartStats.total > 0 ? cartStats.picked : questions;
    const tex = exportQuestionsToTex(list, preamble);
    downloadTextFile(tex, `de-thi-phong-thi-so-${list.length}-cau.tex`);
  };

  return (
    <main className="bank-container">
      {/* Top Toolbar: Import .TEX + Matrix Randomizer */}
      <section className="bank-toolbar">
        <div className="bank-toolbar-row">
          <label className="btn primary">
            <Upload size={15} /> Mở file .TEX
            <input
              type="file"
              accept=".tex,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadFile(f);
              }}
            />
          </label>
          <button
            className={`btn ${showTexDrawer ? 'accent' : 'secondary'}`}
            onClick={() => setShowTexDrawer((s) => !s)}
          >
            <Code2 size={15} /> {showTexDrawer ? 'Ẩn mã .TEX' : 'Mở ô dán mã .TEX'}
          </button>

          <div className="save-bank-inline">
            <select
              className="mini-sel"
              value={importGrade}
              onChange={(e) => {
                setImportGrade(e.target.value as GradeFolder);
                setImportTopicId('');
              }}
            >
              <option value="Lớp 12">Lớp 12</option>
              <option value="Ôn thi THPT">Ôn thi THPT</option>
              <option value="Lớp 11">Lớp 11</option>
              <option value="Lớp 10">Lớp 10</option>
            </select>
            <select
              className="mini-sel"
              value={importTopicId}
              onChange={(e) => setImportTopicId(e.target.value)}
            >
              <option value="">-- Chuyên đề --</option>
              {topics
                .filter((t) => t.grade === importGrade)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
            <select
              className="mini-sel"
              value={importLevel}
              onChange={(e) => setImportLevel(e.target.value as CognitiveLevel)}
            >
              <option value="NB">NB</option>
              <option value="TH">TH</option>
              <option value="VD">VD</option>
              <option value="VDC">VDC</option>
            </select>
            <button
              className="btn accent"
              onClick={() => onSaveToBank(importGrade, importTopicId, importLevel)}
              title="Lưu bền vững vào Backend DB (tự động chống trùng lặp)"
            >
              <Database size={14} /> Lưu vào Ngân hàng
            </button>
            <button
              className="btn secondary"
              onClick={onAutoClassifyAll}
              title="Tự động nhận diện mã ID ex_test và từ khóa Toán học để phân loại tất cả câu chưa có chuyên đề"
            >
              <Sparkles size={14} /> Tự động phân loại
            </button>
            <button
              className="btn primary"
              onClick={onOpenConvertStudio}
              title="Chuyển file Word (.docx có Equation OMML) / Văn bản thường sang ex_test & Soạn 2 cột có Soát đề"
            >
              <Code2 size={14} /> Word (.docx) &amp; Soạn 2 cột
            </button>
            <button
              className="btn secondary"
              onClick={onOpenCoverage}
              title="Xem Bảng phủ Chuyên đề × Mức độ (NB/TH/VD/VDC)"
            >
              <BarChart2 size={14} /> Bảng phủ
            </button>
            <button
              className={`btn ${showAllSolutions ? 'primary' : 'secondary'}`}
              onClick={() => setShowAllSolutions((v) => !v)}
              title="Bật/tắt hiển thị Đáp án & Lời giải chi tiết trên tất cả thẻ câu hỏi"
            >
              {showAllSolutions ? <EyeOff size={14} /> : <Eye size={14} />}{' '}
              {showAllSolutions ? 'Ẩn lời giải' : 'Hiện lời giải'}
            </button>
            <button
              className="btn secondary"
              onClick={onExportBackup}
              title="Sao lưu toàn bộ Ngân hàng câu hỏi ra file .json"
            >
              <HardDriveDownload size={14} /> Sao lưu
            </button>
            <label
              className="btn secondary"
              style={{ cursor: 'pointer' }}
              title="Khôi phục / gộp Ngân hàng câu hỏi từ file .json sao lưu"
            >
              <HardDriveUpload size={14} /> Khôi phục
              <input
                type="file"
                accept=".json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportBackup(f);
                  e.target.value = '';
                }}
              />
            </label>
            {selectedIds.size > 0 && (
              <button
                className="btn primary"
                onClick={() =>
                  onBulkAssign(
                    Array.from(selectedIds),
                    importGrade,
                    importTopicId,
                    importLevel
                  )
                }
                title="Gán Khối, Chuyên đề và Mức độ đang chọn cho tất cả các câu đã tích chọn"
              >
                <Tag size={14} /> Gán cho {selectedIds.size} câu
              </button>
            )}
          </div>

          {saveToast && <span className="save-toast">{saveToast}</span>}

          <div className="matrix-box">
            <span className="matrix-title">Ma trận:</span>
            <label>
              P1
              <input
                type="number"
                min={0}
                max={100}
                value={mP1}
                onChange={(e) => setMP1(Number(e.target.value))}
              />
            </label>
            <label>
              P2
              <input
                type="number"
                min={0}
                max={50}
                value={mP2}
                onChange={(e) => setMP2(Number(e.target.value))}
              />
            </label>
            <label>
              P3
              <input
                type="number"
                min={0}
                max={50}
                value={mP3}
                onChange={(e) => setMP3(Number(e.target.value))}
              />
            </label>
            <button className="btn secondary" onClick={handleMatrixPick}>
              <Shuffle size={14} /> Bốc ngẫu nhiên
            </button>
          </div>
        </div>

        {showTexDrawer && (
          <div className="tex-drawer">
            <textarea
              className="tex-input"
              style={{ minHeight: 220 }}
              value={rawTex}
              onChange={(e) => onChangeRawTex(e.target.value)}
              spellCheck={false}
            />
            <div className="panel-actions">
              <button className="btn primary" onClick={onParseTex}>
                Phân tích .TEX ({questions.length} câu)
              </button>
              <div className="compiler-row" style={{ flex: 1 }}>
                <label>TikZ Compiler:</label>
                <input
                  value={compilerUrl}
                  onChange={(e) => onChangeCompilerUrl(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Smart Filters + Search */}
        <div className="bank-filter-row">
          <div className="search-box">
            <Search size={15} />
            <input
              placeholder="Tìm số câu hoặc từ khóa (VD: cực trị, hình chóp, 274)..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="filter-pills">
            {(
              [
                ['all', `Tất cả (${questions.length})`],
                ['p1', 'Phần I'],
                ['p2', 'Phần II'],
                ['p3', 'Phần III'],
                ['has-tikz', 'Có TikZ'],
                ['tikz-error', 'Lỗi TikZ'],
                ['starred', `★ Câu hay (${questions.filter((q) => q.starred).length})`],
                ['selected', `Đã chọn (${selectedIds.size})`],
              ] as [FilterMode, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                className={`q-pill ${filter === key ? 'active' : ''}`}
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
            <div className="view-toggle-group" title="Chuyển chế độ xem 1 cột / 2 cột">
              <button
                className={`q-pill ${viewMode === 'list' ? 'active' : ''}`}
                onClick={() => setViewMode('list')}
                title="Xem dạng danh sách 1 cột rộng"
              >
                <LayoutList size={14} /> 1 cột
              </button>
              <button
                className={`q-pill ${viewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setViewMode('grid')}
                title="Xem dạng lưới 2 cột"
              >
                <LayoutGrid size={14} /> 2 cột
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Card Grid */}
      <section className={`card-grid ${viewMode === 'list' ? 'view-list' : 'view-grid'}`}>
        {pageItems.map((q) => {
          const isPicked = selectedIds.has(q.id);
          const hasErr = q.tikzBlocks?.some((b) => b.status === 'error');
          const hasTikz = Boolean(q.tikzBlocks?.length);
          const isSingleColOpts =
            q.part === 2 ||
            Boolean(q.options?.some((o) => (o.content || '').length > 65));
          return (
            <article
              key={q.id}
              className={`bank-card ${isPicked ? 'picked' : ''}`}
            >
              {/* Tier 1: Clean Single-Row Header */}
              <div className="bank-card-head">
                <button
                  className="select-toggle"
                  onClick={() => onToggleSelect(q.id)}
                >
                  {isPicked ? (
                    <CheckSquare size={18} color="var(--pri)" />
                  ) : (
                    <Square size={18} />
                  )}
                  <strong className="q-num-label">Câu {q.index}</strong>
                  <span className={`part-tag p${q.part}`}>
                    {q.part === 1 ? 'Phần I' : q.part === 2 ? 'Phần II (Đ/S)' : 'Phần III'}
                  </span>
                </button>
                <div className="card-head-right">
                  {hasTikz && (
                    <span className={`tikz-tag ${hasErr ? 'err' : ''}`}>
                      {hasErr ? '⚠️ Lỗi TikZ' : `📐 ${q.tikzBlocks!.length} TikZ`}
                    </span>
                  )}
                  <button
                    className={`icon-btn-sm ${q.starred ? 'star-on' : ''}`}
                    onClick={() => onToggleStar(q)}
                    title={q.starred ? 'Bỏ đánh dấu câu hay' : 'Đánh dấu câu hay'}
                  >
                    <Star
                      size={15}
                      fill={q.starred ? '#f59e0b' : 'none'}
                      color={q.starred ? '#f59e0b' : 'currentColor'}
                    />
                  </button>
                </div>
              </div>

              {/* Tier 2: Question Body & Smart Options */}
              <div className="bank-card-body">
                <MathText
                  text={q.stem}
                  tikzBlocks={q.tikzBlocks}
                  onSelectTikz={onSelectTikz}
                  onQuickCompileTikz={onQuickCompileTikz}
                  autoRenderTikz={autoRenderTikz}
                />
              </div>

              {q.options && (
                <div
                  className={`bank-card-opts ${
                    isSingleColOpts ? 'opts-single-col' : ''
                  }`}
                >
                  {q.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={`mini-opt ${opt.isCorrect ? 'is-true' : ''}`}
                    >
                      <strong className="mini-opt-lbl">{opt.label}.</strong>
                      <div className="mini-opt-txt">
                        <MathText text={opt.content} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {q.part === 3 && (
                <div className="short-ans-preview">
                  Đáp án: <strong>{q.shortAnswer}</strong>
                </div>
              )}

              {showAllSolutions && q.solution && (
                <SolutionBox solution={q.solution} title="Lời giải chi tiết" />
              )}

              {/* Tier 3: Clean SaaS Footer */}
              <div className="bank-card-footer">
                <div className="card-footer-meta">
                  <select
                    className="mini-sel card-topic-sel"
                    value={q.topicId || ''}
                    onChange={(e) => onQuickClassifyOne(q, e.target.value)}
                    title="Đổi nhanh Chuyên đề của câu hỏi này"
                  >
                    <option value="">-- Chưa phân loại --</option>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="mini-sel card-level-sel"
                    value={q.level || 'TH'}
                    onChange={(e) =>
                      onQuickClassifyOne(
                        q,
                        q.topicId || '',
                        e.target.value as CognitiveLevel
                      )
                    }
                    title="Đổi nhanh Mức độ nhận thức"
                  >
                    <option value="NB">NB</option>
                    <option value="TH">TH</option>
                    <option value="VD">VD</option>
                    <option value="VDC">VDC</option>
                  </select>
                </div>

                <div className="card-footer-actions">
                  <button
                    className="icon-btn-sm"
                    onClick={() => void handleCopyTex(q)}
                    title="Chép mã LaTeX (.tex) của câu này"
                  >
                    {copiedId === q.id ? (
                      <Check size={14} color="#16a34a" />
                    ) : (
                      <Copy size={14} />
                    )}
                  </button>
                  <button
                    className="icon-btn-sm"
                    onClick={() => onEditQuestion(q)}
                    title="Sửa nhanh câu hỏi"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    className="icon-btn-sm"
                    onClick={() => onDeleteQuestion(q.id)}
                    title="Xóa khỏi ngân hàng"
                    style={{ color: '#dc2626' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button
            className="btn secondary"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={15} /> Trước
          </button>
          <span>
            Trang <strong>{safePage}</strong> / {totalPages} ({filtered.length} câu)
          </span>
          <button
            className="btn secondary"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Sau <ChevronRight size={15} />
          </button>
        </div>
      )}

      {/* Floating Exam Cart Bar */}
      <div className="floating-cart">
        <div className="cart-info">
          <strong>Giỏ đề thi: {cartStats.total} câu</strong>
          <span className="cart-sub">
            ({cartStats.p1} P1 • {cartStats.p2} P2 • {cartStats.p3} P3)
          </span>
          {selectedIds.size > 0 && (
            <button
              className="link-btn"
              onClick={() => onSetSelectedIds(new Set())}
            >
              Bỏ chọn tất cả
            </button>
          )}
        </div>

        <div className="cart-actions">
          <button
            className="btn accent"
            onClick={onCompileCartTikz}
            disabled={Boolean(compileProgress)}
          >
            <Cpu size={15} />{' '}
            {compileProgress
              ? `Đang biên dịch (${compileProgress.done}/${compileProgress.total})...`
              : `Biên dịch TikZ (${cartStats.tikzTotal > 0 ? cartStats.tikzTotal : 'giỏ'})`}
          </button>
          <button className="btn secondary" onClick={handleExportTex}>
            <Download size={15} /> Xuất .TEX
          </button>
          <button className="btn secondary" onClick={onOpenPrintPdf}>
            <Printer size={15} /> Xuất PDF A4
          </button>
          <button
            className="btn secondary"
            onClick={onLaunchSlideMode}
            disabled={questions.length === 0}
          >
            <Presentation size={15} /> Trình chiếu
          </button>
          <button
            className="btn primary"
            onClick={onPublishCart}
            disabled={questions.length === 0}
          >
            🔗 Xuất bản & Link Zalo
          </button>
          <button
            className="btn secondary"
            onClick={onLaunchExamMode}
            disabled={questions.length === 0}
          >
            <Play size={15} /> Thi thử
          </button>
        </div>
      </div>
    </main>
  );
};
