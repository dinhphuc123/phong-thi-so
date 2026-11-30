import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import type { Question, Submission } from '../../core/types';

const LOCAL_SUBS_KEY = 'eln_submissions_v6';

export async function saveSubmission(sub: Submission): Promise<void> {
  const existing = loadLocalSubmissions();
  const next = [sub, ...existing.filter((s) => s.id !== sub.id)];
  localStorage.setItem(LOCAL_SUBS_KEY, JSON.stringify(next));

  if (isFirebaseConfigured && db) {
    await addDoc(collection(db, 'submissions'), sub);
  }
}

export function loadLocalSubmissions(examId?: string): Submission[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUBS_KEY);
    const list: Submission[] = raw ? JSON.parse(raw) : [];
    return examId ? list.filter((s) => s.examId === examId) : list;
  } catch {
    return [];
  }
}

export async function listSubmissions(examId: string): Promise<Submission[]> {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'submissions'),
      where('examId', '==', examId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Submission)
      .sort((a, b) => b.submittedAt - a.submittedAt);
  }
  return loadLocalSubmissions(examId).sort(
    (a, b) => b.submittedAt - a.submittedAt
  );
}

export interface QuestionAccuracyStat {
  questionId: string;
  index: number;
  part: number;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  total: number;
  correctRate: number; // 0..100
}

export function computeQuestionStats(
  questions: Question[],
  submissions: Submission[]
): QuestionAccuracyStat[] {
  return questions.map((q) => {
    let correctCount = 0;
    let partialCount = 0;
    let wrongCount = 0;
    for (const sub of submissions) {
      const g = sub.grades.find((item) => item.questionId === q.id);
      if (!g || g.status === 'wrong' || g.status === 'unanswered') wrongCount++;
      else if (g.status === 'correct') correctCount++;
      else partialCount++;
    }
    const total = submissions.length;
    const correctRate = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return {
      questionId: q.id,
      index: q.index,
      part: q.part,
      correctCount,
      partialCount,
      wrongCount,
      total,
      correctRate,
    };
  });
}

/**
 * Xuất bảng điểm CSV có BOM UTF-8 để mở trực tiếp trên Excel không lỗi tiếng Việt
 */
export function exportSubmissionsToCsv(
  submissions: Submission[],
  filename = 'bang-diem-phong-thi-so.csv'
): void {
  const header = [
    'STT',
    'Họ và tên',
    'Lớp',
    'Điểm đạt được',
    'Điểm tối đa',
    'Thời gian làm (phút)',
    'Số lần rời tab',
    'Thời điểm nộp',
  ];
  const rows = submissions.map((s, idx) => {
    const mins = Math.max(
      1,
      Math.round((s.submittedAt - s.startedAt) / 60000)
    );
    const dateStr = new Date(s.submittedAt).toLocaleString('vi-VN');
    return [
      String(idx + 1),
      `"${s.studentName.replace(/"/g, '""')}"`,
      `"${s.studentClass.replace(/"/g, '""')}"`,
      String(s.totalScore),
      String(s.maxScore),
      String(mins),
      String(s.tabSwitchCount ?? 0),
      `"${dateStr}"`,
    ].join(',');
  });

  const csvContent = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
