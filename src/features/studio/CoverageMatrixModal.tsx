import React, { useMemo } from 'react';
import { X, BarChart2 } from 'lucide-react';
import type { CognitiveLevel, GradeFolder, Question, TopicFolder } from '../../core/types';

interface CoverageMatrixModalProps {
  questions: Question[];
  topics: TopicFolder[];
  onClose: () => void;
  onFilterCell: (
    topicId: string | null,
    grade: GradeFolder | 'Tất cả',
    level: CognitiveLevel | 'Tất cả'
  ) => void;
}

const LEVELS: CognitiveLevel[] = ['NB', 'TH', 'VD', 'VDC'];

export const CoverageMatrixModal: React.FC<CoverageMatrixModalProps> = ({
  questions,
  topics,
  onClose,
  onFilterCell,
}) => {
  const rows = useMemo(() => {
    const list = topics.map((t) => {
      const inTopic = questions.filter((q) => q.topicId === t.id);
      const counts: Record<CognitiveLevel, number> = { NB: 0, TH: 0, VD: 0, VDC: 0 };
      for (const q of inTopic) {
        const lv: CognitiveLevel = q.level || 'TH';
        counts[lv]++;
      }
      return {
        id: t.id,
        name: t.name,
        grade: t.grade as GradeFolder | 'Tất cả',
        counts,
        total: inTopic.length,
      };
    });

    // Hàng "Chưa phân loại"
    const unclassified = questions.filter((q) => !q.topicId);
    const uCounts: Record<CognitiveLevel, number> = { NB: 0, TH: 0, VD: 0, VDC: 0 };
    for (const q of unclassified) {
      const lv: CognitiveLevel = q.level || 'TH';
      uCounts[lv]++;
    }
    list.push({
      id: '__unclassified__',
      name: '⚠️ Chưa phân loại',
      grade: 'Tất cả',
      counts: uCounts,
      total: unclassified.length,
    });

    return list;
  }, [questions, topics]);

  const colTotals = useMemo(() => {
    const t: Record<CognitiveLevel, number> = { NB: 0, TH: 0, VD: 0, VDC: 0 };
    for (const r of rows) {
      for (const lv of LEVELS) t[lv] += r.counts[lv];
    }
    return t;
  }, [rows]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 820, width: '95%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <BarChart2 size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
            Bảng phủ Ngân hàng (Chuyên đề × Mức độ)
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ overflowX: 'auto' }}>
          <p className="hint-text" style={{ marginBottom: '0.75rem' }}>
            Bấm trực tiếp vào bất kỳ ô số nào để lọc ngay các câu hỏi thuộc đúng Chuyên đề và Mức độ đó.
            Các ô màu nhạt (<code>0</code>) báo hiệu chuyên đề đang thiếu câu hỏi.
          </p>

          <table className="coverage-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Chuyên đề</th>
                <th>Khối</th>
                <th>NB</th>
                <th>TH</th>
                <th>VD</th>
                <th>VDC</th>
                <th>Tổng</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ textAlign: 'left', fontWeight: 600 }}>
                    <button
                      className="link-btn"
                      onClick={() => {
                        onFilterCell(r.id, r.grade, 'Tất cả');
                        onClose();
                      }}
                    >
                      {r.name}
                    </button>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {r.grade === 'Tất cả' ? '—' : r.grade}
                  </td>
                  {LEVELS.map((lv) => {
                    const cnt = r.counts[lv];
                    return (
                      <td key={lv}>
                        <button
                          className={`cov-cell ${cnt === 0 ? 'empty' : 'has'}`}
                          disabled={cnt === 0}
                          onClick={() => {
                            onFilterCell(r.id, r.grade, lv);
                            onClose();
                          }}
                          title={
                            cnt > 0
                              ? `Lọc ${cnt} câu ${r.name} (${lv})`
                              : 'Chưa có câu hỏi'
                          }
                        >
                          {cnt}
                        </button>
                      </td>
                    );
                  })}
                  <td>
                    <strong className={r.total === 0 ? 'cov-zero' : ''}>
                      {r.total}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} style={{ textAlign: 'left', fontWeight: 700 }}>
                  Tổng cộng ({questions.length} câu)
                </td>
                {LEVELS.map((lv) => (
                  <td key={lv} style={{ fontWeight: 700 }}>
                    {colTotals[lv]}
                  </td>
                ))}
                <td style={{ fontWeight: 800, color: 'var(--pri)' }}>
                  {questions.length}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
