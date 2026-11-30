import React, { useMemo, useState } from 'react';
import {
  Share2,
  Lock,
  Unlock,
  BarChart3,
  Presentation,
  Copy,
  Trash2,
  FolderOpen,
} from 'lucide-react';
import type { Exam, GradeFolder } from '../../core/types';

interface ExamBankViewProps {
  exams: Exam[];
  submissionCounts: Record<string, number>;
  onShareExam: (exam: Exam) => void;
  onToggleStatus: (exam: Exam) => void;
  onOpenAnalytics: (exam: Exam) => void;
  onOpenSlide: (exam: Exam) => void;
  onDuplicateExam: (exam: Exam) => void;
  onDeleteExam: (examId: string) => void;
}

const FOLDERS: ('Tất cả' | GradeFolder)[] = [
  'Tất cả',
  'Lớp 12',
  'Ôn thi THPT',
  'Lớp 11',
  'Lớp 10',
];

export const ExamBankView: React.FC<ExamBankViewProps> = ({
  exams,
  submissionCounts,
  onShareExam,
  onToggleStatus,
  onOpenAnalytics,
  onOpenSlide,
  onDuplicateExam,
  onDeleteExam,
}) => {
  const [folder, setFolder] = useState<'Tất cả' | GradeFolder>('Tất cả');

  const filtered = useMemo(() => {
    if (folder === 'Tất cả') return exams;
    return exams.filter((e) => (e.grade || 'Lớp 12') === folder);
  }, [exams, folder]);

  return (
    <main className="bank-container">
      <section className="bank-toolbar">
        <div className="bank-toolbar-row">
          <strong style={{ color: 'var(--pri)', display: 'flex', gap: 6, alignItems: 'center' }}>
            <FolderOpen size={18} /> Kho đề thi đã xuất bản ({exams.length} đề)
          </strong>
          <div className="filter-pills" style={{ marginLeft: 'auto' }}>
            {FOLDERS.map((f) => (
              <button
                key={f}
                className={`q-pill ${folder === f ? 'active' : ''}`}
                onClick={() => setFolder(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="q-card">
          <p className="muted" style={{ margin: 0 }}>
            Chưa có đề thi nào trong mục <strong>{folder}</strong>. Hãy vào tab{' '}
            <strong>Ngân hàng</strong>, chọn câu hỏi vào Giỏ đề rồi bấm{' '}
            <strong>Xuất bản & Tạo link Zalo</strong> nhé!
          </p>
        </div>
      ) : (
        <section className="card-grid">
          {filtered.map((ex) => {
            const isOpen = ex.status === 'published';
            const subCount = submissionCounts[ex.id] || 0;
            return (
              <article key={ex.id} className="bank-card">
                <div className="bank-card-head">
                  <span className={`status-pill ${isOpen ? 'open' : 'closed'}`}>
                    {isOpen ? '🟢 Đang mở' : '🔴 Đã đóng'}
                  </span>
                  <span className="part-tag">{ex.grade || 'Lớp 12'}</span>
                </div>

                <h4 style={{ margin: '0.2rem 0', fontSize: '1.02rem' }}>
                  {ex.title}
                </h4>

                <div className="muted" style={{ fontSize: '0.86rem' }}>
                  {ex.questions.length} câu • {ex.settings.durationMinutes} phút •{' '}
                  <strong>{subCount} lượt nộp</strong>
                  {ex.settings.roomPassword && ' • 🔐 Có mật khẩu'}
                </div>

                <div className="exam-bank-actions">
                  <button
                    className="btn primary"
                    onClick={() => onShareExam(ex)}
                  >
                    <Share2 size={14} /> Link / QR Zalo
                  </button>
                  <button
                    className="btn secondary"
                    onClick={() => onOpenAnalytics(ex)}
                  >
                    <BarChart3 size={14} /> Điểm ({subCount})
                  </button>
                  <button
                    className="btn secondary"
                    onClick={() => onOpenSlide(ex)}
                  >
                    <Presentation size={14} /> Chiếu
                  </button>
                  <button
                    className="btn secondary"
                    onClick={() => onToggleStatus(ex)}
                    title={isOpen ? 'Đóng đề thi' : 'Mở lại đề thi'}
                  >
                    {isOpen ? <Lock size={14} /> : <Unlock size={14} />}{' '}
                    {isOpen ? 'Đóng' : 'Mở'}
                  </button>
                  <button
                    className="icon-btn-sm"
                    onClick={() => onDuplicateExam(ex)}
                    title="Nhân bản đề"
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    className="icon-btn-sm"
                    onClick={() => onDeleteExam(ex.id)}
                    title="Xóa đề"
                    style={{ color: '#dc2626' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};
