import type { ExamSettings, Question, QuestionGrade, StudentAnswer } from '../types';

/**
 * Thang điểm lũy tiến chuẩn GDPT 2025 cho Phần II (Đúng/Sai 4 ý):
 * 1 ý đúng = 0.1đ | 2 ý đúng = 0.25đ | 3 ý đúng = 0.5đ | 4 ý đúng = 1.0đ
 */
const PART2_PROGRESSIVE_TABLE = [0, 0.1, 0.25, 0.5, 1.0] as const;

export function normalizeShortAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/−/g, '-')
    .toLowerCase();
}

export function gradeQuestion(
  q: Question,
  answer: StudentAnswer | undefined,
  settings: Pick<ExamSettings, 'part1Point' | 'part3Point'>
): QuestionGrade {
  if (q.part === 1) {
    const max = settings.part1Point ?? 0.25;
    if (!answer || answer.part !== 1 || answer.selectedIndex === null) {
      return { questionId: q.id, part: 1, earned: 0, max, status: 'unanswered' };
    }
    const correctIdx = q.options?.findIndex((o) => o.isCorrect) ?? -1;
    const isRight = answer.selectedIndex === correctIdx && correctIdx !== -1;
    return {
      questionId: q.id,
      part: 1,
      earned: isRight ? max : 0,
      max,
      status: isRight ? 'correct' : 'wrong',
    };
  }

  if (q.part === 2) {
    const max = 1.0;
    if (!answer || answer.part !== 2 || answer.selected.every((v) => v === null)) {
      return { questionId: q.id, part: 2, earned: 0, max, status: 'unanswered' };
    }
    const opts = q.options ?? [];
    let correctCount = 0;
    for (let i = 0; i < Math.min(4, opts.length); i++) {
      if (answer.selected[i] !== null && answer.selected[i] === opts[i].isCorrect) {
        correctCount++;
      }
    }
    const earned = PART2_PROGRESSIVE_TABLE[correctCount] ?? 0;
    const status =
      correctCount === 4 ? 'correct' : correctCount > 0 ? 'partial' : 'wrong';
    return { questionId: q.id, part: 2, earned, max, status };
  }

  // Part 3: Short answer
  const max = settings.part3Point ?? 0.5;
  if (!answer || answer.part !== 3 || !answer.value.trim()) {
    return { questionId: q.id, part: 3, earned: 0, max, status: 'unanswered' };
  }
  const expected = normalizeShortAnswer(q.shortAnswer ?? '');
  const actual = normalizeShortAnswer(answer.value);
  const isRight = expected.length > 0 && actual === expected;
  return {
    questionId: q.id,
    part: 3,
    earned: isRight ? max : 0,
    max,
    status: isRight ? 'correct' : 'wrong',
  };
}

export function gradeExam(
  questions: Question[],
  answers: Record<string, StudentAnswer>,
  settings: Pick<ExamSettings, 'part1Point' | 'part3Point'>
): { totalScore: number; maxScore: number; grades: QuestionGrade[] } {
  const grades = questions.map((q) => gradeQuestion(q, answers[q.id], settings));
  const totalScore = Number(
    grades.reduce((sum, g) => sum + g.earned, 0).toFixed(2)
  );
  const maxScore = Number(
    grades.reduce((sum, g) => sum + g.max, 0).toFixed(2)
  );
  return { totalScore, maxScore, grades };
}
