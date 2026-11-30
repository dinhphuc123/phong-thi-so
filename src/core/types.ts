export type QuestionPart = 1 | 2 | 3;
export type CognitiveLevel = 'NB' | 'TH' | 'VD' | 'VDC';

export interface TopicFolder {
  id: string;
  name: string;
  grade: GradeFolder;
}

export interface TikzStep {
  step: number;
  label: string;
  code: string;
}

export interface TikzBlock {
  id: string;
  rawCode: string;
  hash?: string;
  svgUrl?: string;
  svgInline?: string;
  status: 'pending' | 'compiling' | 'done' | 'error';
  errorLog?: string;
  steps?: TikzStep[];
}

export interface QuestionOption {
  label: string; // A, B, C, D or a, b, c, d
  content: string;
  isCorrect: boolean;
  imageUrl?: string;
  tikz?: TikzBlock;
}

export interface Question {
  id: string;
  index: number;
  part: QuestionPart;
  stem: string;
  options?: QuestionOption[]; // Part 1 (4 options) & Part 2 (4 TF statements)
  shortAnswer?: string;       // Part 3
  solution?: string;
  hints?: string[];
  imageUrl?: string;
  tikzBlocks?: TikzBlock[];
  optionCols?: 1 | 2 | 4 | 'auto';
  grade?: GradeFolder;
  topicId?: string;
  level?: CognitiveLevel;
  starred?: boolean;
  contentHash?: string;
}

export interface ExamSettings {
  durationMinutes: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  requireGoogleAuth: boolean;
  roomPassword?: string;
  showSolutionAfterSubmit: boolean;
  part1Point: number; // default 0.25
  part3Point: number; // default 0.5
}

export type GradeFolder = 'Lớp 10' | 'Lớp 11' | 'Lớp 12' | 'Ôn thi THPT';

export interface Exam {
  id: string;
  teacherId?: string;
  title: string;
  grade?: GradeFolder;
  subtitle?: string;
  author: string;
  preamble: string;
  questions: Question[];
  settings: ExamSettings;
  status: 'draft' | 'published' | 'closed';
  createdAt: number;
  updatedAt: number;
}

export type StudentAnswer =
  | { part: 1; selectedIndex: number | null }
  | { part: 2; selected: (boolean | null)[] }
  | { part: 3; value: string };

export interface QuestionGrade {
  questionId: string;
  part: QuestionPart;
  earned: number;
  max: number;
  status: 'correct' | 'partial' | 'wrong' | 'unanswered';
}

export interface Submission {
  id: string;
  examId: string;
  studentName: string;
  studentClass: string;
  studentEmail?: string;
  answers: Record<string, StudentAnswer>;
  totalScore: number;
  maxScore: number;
  grades: QuestionGrade[];
  tabSwitchCount?: number;
  startedAt: number;
  submittedAt: number;
}
