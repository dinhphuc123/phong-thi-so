import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Shuffle,
  RotateCcw,
  UserCheck,
  Flag,
  AlertTriangle,
} from 'lucide-react';
import { gradeExam } from '../../core/scoring/gdpt2025';
import { MathText } from '../../core/math-renderer/MathText';
import { SolutionBox } from '../classroom/SolutionBox';
import { saveSubmission } from '../../services/firebase/submissionService';
import type { Question, StudentAnswer, Submission } from '../../core/types';

interface RealExamViewProps {
  examId: string;
  examTitle?: string;
  questions: Question[];
  durationMinutes?: number;
  roomPassword?: string;
  showSolutionAfterSubmit?: boolean;
  defaultShuffle?: boolean;
  onSubmitted: (sub: Submission) => void;
  onActiveChange?: (active: boolean) => void;
}

const DRAFT_KEY = 'eln_exam_draft_v6';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isQuestionAnswered(ans: StudentAnswer | undefined): boolean {
  if (!ans) return false;
  if (ans.part === 1) return ans.selectedIndex !== null;
  if (ans.part === 2) return ans.selected.some((v) => v !== null);
  return ans.value.trim().length > 0;
}

export const RealExamView: React.FC<RealExamViewProps> = ({
  examId,
  examTitle,
  questions,
  durationMinutes = 45,
  roomPassword,
  showSolutionAfterSubmit = true,
  defaultShuffle = true,
  onSubmitted,
  onActiveChange,
}) => {
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [enteredPass, setEnteredPass] = useState('');
  const [passError, setPassError] = useState('');
  const [shuffleEnabled, setShuffleEnabled] = useState(defaultShuffle);
  const [started, setStarted] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [secondsLeft, setSecondsLeft] = useState(durationMinutes * 60);
  const [displayQuestions, setDisplayQuestions] = useState<Question[]>(questions);
  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [confirmUnanswered, setConfirmUnanswered] = useState<number | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [tabWarning, setTabWarning] = useState<string | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  // Chống chuyển tab (Cảnh báo mềm + ghi nhận vào bài nộp)
  useEffect(() => {
    if (!started || submitted) return;
    const onVisChange = () => {
      if (document.hidden) {
        setTabSwitchCount((c) => {
          const next = c + 1;
          setTabWarning(
            `⚠️ Phát hiện rời khỏi màn hình làm bài (lần thứ ${next}). Hệ thống đã ghi nhận vào bài nộp.`
          );
          return next;
        });
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, [started, submitted]);

  useEffect(() => {
    onActiveChange?.(started && !submitted);
    return () => onActiveChange?.(false);
  }, [started, submitted, onActiveChange]);

  // Khôi phục bản nháp nếu học sinh lỡ tay F5
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft.examId === examId && draft.started && !draft.submitted) {
        setStudentName(draft.studentName || '');
        setStudentClass(draft.studentClass || '');
        setAnswers(draft.answers || {});
        setSecondsLeft(Math.max(10, draft.secondsLeft || durationMinutes * 60));
        setStartedAt(draft.startedAt || Date.now());
        setStarted(true);
      }
    } catch {
      // Ignore corrupt draft
    }
  }, [examId, durationMinutes]);

  // Tự động lưu bản nháp khi làm bài
  useEffect(() => {
    if (!started || submitted) return;
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        examId,
        studentName,
        studentClass,
        answers,
        secondsLeft,
        startedAt,
        started,
        submitted,
      })
    );
  }, [examId, studentName, studentClass, answers, secondsLeft, startedAt, started, submitted]);

  // Đồng hồ đếm ngược tổng bài
  useEffect(() => {
    if (!started || submitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [started, submitted]);

  const gradeResult = useMemo(
    () =>
      gradeExam(displayQuestions, answers, {
        part1Point: 0.25,
        part3Point: 0.5,
      }),
    [displayQuestions, answers]
  );

  const answeredCount = useMemo(
    () => displayQuestions.filter((q) => isQuestionAnswered(answers[q.id])).length,
    [displayQuestions, answers]
  );

  const progressPct =
    displayQuestions.length > 0
      ? Math.round((answeredCount / displayQuestions.length) * 100)
      : 0;

  const finalizeSubmit = async () => {
    if (submitted) return;
    setConfirmUnanswered(null);
    setSubmitted(true);
    localStorage.removeItem(DRAFT_KEY);
    const sub: Submission = {
      id: `sub-${Date.now()}`,
      examId,
      studentName: studentName.trim() || 'Học sinh ẩn danh',
      studentClass: studentClass.trim() || 'Chưa nhập lớp',
      answers,
      totalScore: gradeResult.totalScore,
      maxScore: gradeResult.maxScore,
      grades: gradeResult.grades,
      tabSwitchCount,
      startedAt,
      submittedAt: Date.now(),
    };
    await saveSubmission(sub);
    onSubmitted(sub);
  };

  const requestSubmit = () => {
    const missing = displayQuestions.length - answeredCount;
    if (missing > 0) {
      setConfirmUnanswered(missing);
    } else {
      void finalizeSubmit();
    }
  };

  // Tự động nộp bài khi hết giờ
  useEffect(() => {
    if (started && !submitted && secondsLeft === 0) {
      void finalizeSubmit();
    }
  }, [secondsLeft, started, submitted]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) return;
    if (roomPassword && enteredPass.trim() !== roomPassword.trim()) {
      setPassError('Mật khẩu phòng thi không đúng. Vui lòng kiểm tra lại!');
      return;
    }
    setPassError('');
    const prepared = shuffleEnabled
      ? shuffleArray(questions).map((q) =>
          q.part === 1 && q.options
            ? {
                ...q,
                options: shuffleArray(q.options).map((opt, idx) => ({
                  ...opt,
                  label: ['A', 'B', 'C', 'D'][idx] ?? opt.label,
                })),
              }
            : q
        )
      : questions;
    setDisplayQuestions(prepared);
    setAnswers({});
    setFlagged(new Set());
    setTabSwitchCount(0);
    setTabWarning(null);
    setSubmitted(false);
    setStartedAt(Date.now());
    setSecondsLeft(durationMinutes * 60);
    setStarted(true);
  };

  const toggleFlag = (qId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const scrollToQ = (qId: string) => {
    document.getElementById(`exam-q-${qId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  if (!started) {
    return (
      <main className="exam-container">
        <form className="entry-card" onSubmit={handleStart}>
          <h2>
            <UserCheck size={22} /> {examTitle || 'Vào phòng thi trực tuyến'}
          </h2>
          <p className="muted">
            Đề gồm <strong>{questions.length} câu</strong> • Thời gian:{' '}
            <strong>{durationMinutes} phút</strong> • Tự động lưu bài khi rớt
            mạng/F5.
          </p>

          <div className="entry-field">
            <label>Họ và tên học sinh *</label>
            <input
              required
              placeholder="VD: Nguyễn Văn An"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
            />
          </div>

          <div className="entry-field">
            <label>Lớp</label>
            <input
              placeholder="VD: 12A1"
              value={studentClass}
              onChange={(e) => setStudentClass(e.target.value)}
            />
          </div>

          {roomPassword && (
            <div className="entry-field">
              <label>Mật khẩu phòng thi *</label>
              <input
                type="password"
                required
                placeholder="Nhập mật khẩu giáo viên cung cấp"
                value={enteredPass}
                onChange={(e) => setEnteredPass(e.target.value)}
              />
              {passError && (
                <span style={{ color: '#dc2626', fontSize: '0.84rem' }}>
                  {passError}
                </span>
              )}
            </div>
          )}

          <label className="check-row">
            <input
              type="checkbox"
              checked={shuffleEnabled}
              onChange={(e) => setShuffleEnabled(e.target.checked)}
            />
            <Shuffle size={15} /> Xáo trộn thứ tự câu hỏi & đáp án (Phần I)
          </label>

          <button
            type="submit"
            className="btn primary"
            style={{ justifyContent: 'center' }}
          >
            Bắt đầu làm bài
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="exam-layout">
      <div className="exam-main-col">
        <div className="exam-bar sticky-bar">
          <div>
            <strong>{studentName}</strong> {studentClass && `• ${studentClass}`}
            <div className="progress-mini">
              Đã làm {answeredCount}/{displayQuestions.length} câu ({progressPct}%)
            </div>
          </div>
          <div className="exam-actions">
            <span className={`clock-pill ${secondsLeft < 300 ? 'low' : ''}`}>
              <Clock size={15} /> {formatClock(secondsLeft)}
            </span>
            <button
              className="btn secondary mobile-pal-toggle"
              onClick={() => setMobilePaletteOpen((v) => !v)}
            >
              📋 Sơ đồ ({answeredCount}/{displayQuestions.length})
            </button>
            {submitted ? (
              <>
                <span className="score-badge">
                  Điểm: {gradeResult.totalScore} / {gradeResult.maxScore}
                </span>
                <button
                  className="btn secondary"
                  onClick={() => {
                    localStorage.removeItem(DRAFT_KEY);
                    setStarted(false);
                    setSubmitted(false);
                    setAnswers({});
                  }}
                >
                  <RotateCcw size={15} /> Làm lượt mới
                </button>
              </>
            ) : (
              <button className="btn primary" onClick={requestSubmit}>
                <CheckCircle2 size={16} /> Nộp bài
              </button>
            )}
          </div>
        </div>

        {tabWarning && !submitted && (
          <div className="tab-warn-banner">
            <span>{tabWarning}</span>
            <button className="link-btn" onClick={() => setTabWarning(null)}>
              Đã hiểu
            </button>
          </div>
        )}

        {displayQuestions.map((q, qIdx) => {
          const ans = answers[q.id];
          const isFlagged = flagged.has(q.id);
          return (
            <div key={q.id} id={`exam-q-${q.id}`} className="q-card exam-q">
              <div className="q-meta-row">
                <div className="q-meta">
                  <strong>Câu {qIdx + 1}</strong> (Phần {q.part})
                </div>
                {!submitted && (
                  <button
                    className={`flag-btn ${isFlagged ? 'on' : ''}`}
                    onClick={() => toggleFlag(q.id)}
                  >
                    <Flag size={13} /> {isFlagged ? 'Đã gắn cờ' : 'Xem lại'}
                  </button>
                )}
              </div>

              <div className="q-stem">
                <MathText text={q.stem} tikzBlocks={q.tikzBlocks} />
              </div>

              {q.part === 1 && q.options && (
                <div className="q-options">
                  {q.options.map((opt, idx) => {
                    const picked = ans?.part === 1 && ans.selectedIndex === idx;
                    return (
                      <button
                        key={idx}
                        className={`q-opt clickable ${picked ? 'picked' : ''} ${
                          submitted && opt.isCorrect ? 'is-true' : ''
                        }`}
                        onClick={() =>
                          !submitted &&
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: { part: 1, selectedIndex: idx },
                          }))
                        }
                      >
                        <span className="opt-label">{opt.label}.</span>
                        <MathText text={opt.content} />
                      </button>
                    );
                  })}
                </div>
              )}

              {q.part === 2 && q.options && (
                <div className="tf-list">
                  {q.options.map((opt, idx) => {
                    const cur = ans?.part === 2 ? ans.selected[idx] : null;
                    const setTf = (val: boolean) => {
                      if (submitted) return;
                      const arr =
                        ans?.part === 2
                          ? [...ans.selected]
                          : [null, null, null, null];
                      arr[idx] = val;
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: { part: 2, selected: arr },
                      }));
                    };
                    return (
                      <div key={idx} className="tf-row">
                        <div className="tf-text">
                          <strong>{opt.label})</strong>{' '}
                          <MathText text={opt.content} />
                        </div>
                        <div className="tf-btns">
                          <button
                            className={`tf-btn ${cur === true ? 'picked' : ''}`}
                            onClick={() => setTf(true)}
                          >
                            Đúng
                          </button>
                          <button
                            className={`tf-btn ${cur === false ? 'picked' : ''}`}
                            onClick={() => setTf(false)}
                          >
                            Sai
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {q.part === 3 && (
                <div className="short-input-row">
                  <label>Đáp án:</label>
                  <input
                    disabled={submitted}
                    inputMode="decimal"
                    value={ans?.part === 3 ? ans.value : ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: { part: 3, value: e.target.value },
                      }))
                    }
                    placeholder="Nhập số hoặc phân số (VD: 2,5 hoặc -3/4)"
                  />
                </div>
              )}

              {submitted && showSolutionAfterSubmit && q.solution && (
                <SolutionBox solution={q.solution} title="Lời giải chi tiết" />
              )}
            </div>
          );
        })}
      </div>

      {/* Sticky Right Question Palette (Drawer on Mobile) */}
      <aside className={`exam-palette ${mobilePaletteOpen ? 'mobile-open' : ''}`}>
        <h4>Sơ đồ câu hỏi</h4>
        <div className="progress-bar-track">
          <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="palette-grid">
          {displayQuestions.map((q, i) => {
            const done = isQuestionAnswered(answers[q.id]);
            const flg = flagged.has(q.id);
            const g = submitted
              ? gradeResult.grades.find((x) => x.questionId === q.id)
              : undefined;
            const cls = submitted
              ? g?.status === 'correct'
                ? 'ok'
                : g?.status === 'partial'
                ? 'part'
                : 'bad'
              : flg
              ? 'flag'
              : done
              ? 'done'
              : '';
            return (
              <button
                key={q.id}
                className={`pal-btn ${cls}`}
                onClick={() => scrollToQ(q.id)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="palette-legend">
          <span><i className="dot done" /> Đã làm</span>
          <span><i className="dot flag" /> Xem lại</span>
          <span><i className="dot" /> Chưa làm</span>
        </div>
      </aside>

      {/* Unanswered Warning Modal */}
      {confirmUnanswered !== null && (
        <div className="modal-bg" onClick={() => setConfirmUnanswered(null)}>
          <div
            className="modal-box"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center', color: '#d97706' }}>
              <AlertTriangle size={20} /> Còn {confirmUnanswered} câu chưa làm!
            </h3>
            <p className="muted" style={{ margin: 0 }}>
              Bạn vẫn còn <strong>{confirmUnanswered} câu hỏi</strong> đang bỏ trống.
              Bạn có chắc chắn muốn nộp bài ngay bây giờ không?
            </p>
            <div className="panel-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                className="btn secondary"
                onClick={() => setConfirmUnanswered(null)}
              >
                Quay lại làm tiếp
              </button>
              <button className="btn primary" onClick={() => void finalizeSubmit()}>
                Vẫn nộp bài
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
