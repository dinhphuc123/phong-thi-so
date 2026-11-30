import React, { useMemo } from 'react';
import { Download, BarChart3, AlertCircle } from 'lucide-react';
import type { Question, Submission } from '../../core/types';
import {
  computeQuestionStats,
  exportSubmissionsToCsv,
} from '../../services/firebase/submissionService';

interface AnalyticsDashboardProps {
  questions: Question[];
  submissions: Submission[];
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  questions,
  submissions,
}) => {
  const summary = useMemo(() => {
    if (submissions.length === 0) {
      return { count: 0, avg: 0, max: 0, min: 0 };
    }
    const scores = submissions.map((s) => s.totalScore);
    const sum = scores.reduce((a, b) => a + b, 0);
    return {
      count: submissions.length,
      avg: Number((sum / submissions.length).toFixed(2)),
      max: Math.max(...scores),
      min: Math.min(...scores),
    };
  }, [submissions]);

  const qStats = useMemo(
    () => computeQuestionStats(questions, submissions),
    [questions, submissions]
  );

  const hardest = useMemo(
    () => [...qStats].sort((a, b) => a.correctRate - b.correctRate).slice(0, 5),
    [qStats]
  );

  return (
    <main className="exam-container">
      <div className="exam-bar">
        <div className="brand" style={{ color: 'var(--pri)' }}>
          <BarChart3 size={20} />
          <span>Bảng điểm & Phân tích lỗi sai</span>
        </div>
        <button
          className="btn primary"
          disabled={submissions.length === 0}
          onClick={() => exportSubmissionsToCsv(submissions)}
        >
          <Download size={15} /> Xuất Excel (CSV)
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Số bài nộp</span>
          <strong>{summary.count}</strong>
        </div>
        <div className="kpi-card">
          <span>Điểm trung bình</span>
          <strong>{summary.avg}</strong>
        </div>
        <div className="kpi-card">
          <span>Điểm cao nhất</span>
          <strong style={{ color: 'var(--ok)' }}>{summary.max}</strong>
        </div>
        <div className="kpi-card">
          <span>Điểm thấp nhất</span>
          <strong style={{ color: '#dc2626' }}>{summary.min}</strong>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="q-card">
          <p className="muted">
            Chưa có bài nộp nào. Hãy chuyển sang tab <strong>Thi thật</strong> để
            làm thử và nộp bài, kết quả sẽ xuất hiện ngay tại đây.
          </p>
        </div>
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <h3>
                <AlertCircle size={16} /> Top câu học sinh làm sai nhiều nhất
              </h3>
            </div>
            <div className="stat-bars">
              {hardest.map((st) => (
                <div key={st.questionId} className="stat-row">
                  <span className="stat-label">
                    Câu {st.index} (P{st.part})
                  </span>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${st.correctRate}%`,
                        background:
                          st.correctRate < 50 ? '#dc2626' : 'var(--ok)',
                      }}
                    />
                  </div>
                  <span className="stat-val">{st.correctRate}% đúng</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3>Danh sách bài nộp ({submissions.length})</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Họ và tên</th>
                    <th>Lớp</th>
                    <th>Điểm</th>
                    <th>Rời tab</th>
                    <th>Thời điểm nộp</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s, i) => (
                    <tr key={s.id}>
                      <td>{i + 1}</td>
                      <td>
                        <strong>{s.studentName}</strong>
                      </td>
                      <td>{s.studentClass}</td>
                      <td>
                        <strong>
                          {s.totalScore} / {s.maxScore}
                        </strong>
                      </td>
                      <td>
                        {s.tabSwitchCount && s.tabSwitchCount > 0 ? (
                          <span style={{ color: '#dc2626', fontWeight: 700 }}>
                            ⚠️ {s.tabSwitchCount} lần
                          </span>
                        ) : (
                          <span style={{ color: '#16a34a' }}>0</span>
                        )}
                      </td>
                      <td>{new Date(s.submittedAt).toLocaleString('vi-VN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
};
