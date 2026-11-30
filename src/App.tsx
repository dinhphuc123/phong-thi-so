import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import {
  Moon,
  Sun,
  BookOpen,
  PenTool,
  LogIn,
  LogOut,
  Lock,
  Palette,
} from 'lucide-react';
import { parseTexDocument } from './core/tex-parser/parser';
import {
  compileTikzBlock,
  DEFAULT_COMPILER_URL,
  sha256Hex,
} from './core/tikz-compiler/client';
import { AppSidebar, type AppMode } from './features/layout/AppSidebar';
import { RealExamView } from './features/exam-player/RealExamView';
import type { AppThemeId, ButtonShape } from './features/layout/ThemePickerModal';

// Tách code (Lazy-load) các phân hệ dành riêng cho Giáo viên để link thi của Học sinh tải siêu nhẹ trên 4G
const ConvertAndStudioModal = lazy(() =>
  import('./features/studio/ConvertAndStudioModal').then((m) => ({ default: m.ConvertAndStudioModal }))
);
const PrintExamModal = lazy(() =>
  import('./features/studio/PrintExamModal').then((m) => ({ default: m.PrintExamModal }))
);
const ThemePickerModal = lazy(() =>
  import('./features/layout/ThemePickerModal').then((m) => ({ default: m.ThemePickerModal }))
);
const QuestionBankView = lazy(() =>
  import('./features/studio/QuestionBankView').then((m) => ({ default: m.QuestionBankView }))
);
const ExamBankView = lazy(() =>
  import('./features/studio/ExamBankView').then((m) => ({ default: m.ExamBankView }))
);
const PublishExamModal = lazy(() =>
  import('./features/studio/PublishExamModal').then((m) => ({ default: m.PublishExamModal }))
);
const QuestionEditorModal = lazy(() =>
  import('./features/studio/QuestionEditorModal').then((m) => ({ default: m.QuestionEditorModal }))
);
const TikzEditorModal = lazy(() =>
  import('./features/studio/TikzEditorModal').then((m) => ({ default: m.TikzEditorModal }))
);
const CoverageMatrixModal = lazy(() =>
  import('./features/studio/CoverageMatrixModal').then((m) => ({ default: m.CoverageMatrixModal }))
);
const WhiteboardModal = lazy(() =>
  import('./features/classroom/WhiteboardModal').then((m) => ({ default: m.WhiteboardModal }))
);
const SlideModeView = lazy(() =>
  import('./features/classroom/SlideModeView').then((m) => ({ default: m.SlideModeView }))
);
const AnalyticsDashboard = lazy(() =>
  import('./features/analytics/AnalyticsDashboard').then((m) => ({ default: m.AnalyticsDashboard }))
);
import {
  deleteExam,
  getCachedTikzSvg,
  listExams,
  loadExam,
  saveCachedTikzSvg,
  saveExam,
} from './services/firebase/examService';
import {
  listSubmissions,
  loadLocalSubmissions,
} from './services/firebase/submissionService';
import {
  loginTeacherGoogle,
  logoutTeacher,
  subscribeTeacherAuth,
  type TeacherProfile,
} from './services/firebase/authService';
import {
  bulkUpdateBankQuestions,
  createBankTopic,
  deleteBankQuestion,
  deleteBankTopic,
  exportBankBackupJson,
  fetchBank,
  importBankBackupJson,
  importToBank,
  updateBankQuestion,
} from './services/bankApi';
import { classifyQuestion } from './core/classifier/topicClassifier';
import type {
  CognitiveLevel,
  Exam,
  GradeFolder,
  Question,
  Submission,
  TikzBlock,
  TopicFolder,
} from './core/types';
import './App.css';

const SAMPLE_TEX = String.raw`\begin{ex}
Cho hàm số $y = x^3 - 3x + 2$. Số điểm cực trị của hàm số đã cho là
\choice
{$0$}
{$1$}
{\True $2$}
{$3$}
\loigiai{
Ta có $y' = 3x^2 - 3 = 0 \Leftrightarrow x = \pm 1$.
Vì $y'$ đổi dấu qua hai điểm $x = -1$ và $x = 1$ nên hàm số có $2$ điểm cực trị.
}
\end{ex}

\begin{ex}
Cho hình chóp $S.ABCD$ có đáy là hình vuông cạnh $a$, $SA \perp (ABCD)$ và $SA = a\sqrt{3}$.
\begin{tikzpicture}[scale=0.8]
%@step 1: Dựng đáy ABCD
\draw[dashed] (0,0) coordinate (A) -- (3,0) coordinate (B) (A) -- (-1.2,-1.2) coordinate (D);
\draw (B) -- (1.8,-1.2) coordinate (C) -- (D);
%@step 2: Dựng đường cao SA và các cạnh bên
\draw[dashed] (A) -- (0,3) coordinate (S);
\draw (S) -- (B) (S) -- (C) (S) -- (D);
\foreach \p/\pos in {A/left,B/right,C/below,D/below,S/above}
  \fill (\p) circle (1.5pt) node[\pos] {$\p$};
\end{tikzpicture}
Xét tính đúng sai của các khẳng định sau:
\choiceTF
{\True $BC \perp (SAB)$}
{\True Thể tích khối chóp $S.ABCD$ bằng $\dfrac{a^3\sqrt{3}}{3}$}
{Góc giữa $SC$ và mặt đáy bằng $60^\circ$}
{Khoảng cách từ $A$ đến $(SBD)$ bằng $\dfrac{a}{2}$}
\loigiai{
\begin{itemchoice}
\itemch Đúng vì $BC \perp AB$ và $BC \perp SA$.
\itemch Đúng vì $V = \dfrac{1}{3} S_{ABCD} \cdot SA = \dfrac{a^3\sqrt{3}}{3}$.
\itemch Sai.
\itemch Sai.
\end{itemchoice}
}
\end{ex}

\begin{ex}
Tính tích phân $I = \displaystyle\int_0^2 (3x^2 + 1)\,\mathrm{d}x$.
\shortans{10}
\loigiai{
Ta có $I = \left.(x^3 + x)\right|_0^2 = (8 + 2) - 0 = 10$.
}
\end{ex}`;

const DEFAULT_EXAM_ID = 'eln-demo-exam-v6';

function getExamIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('exam');
}

export default function App() {
  const [dark, setDark] = useState(false);

  // Chế độ Học sinh mở link trực tiếp từ Zalo (?exam=ID)
  const [directExamId] = useState<string | null>(() => getExamIdFromUrl());
  const [directExam, setDirectExam] = useState<Exam | null | undefined>(
    directExamId ? undefined : null
  );

  // Chế độ Giáo viên (Fullstack Studio + Sidebar)
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [mode, setMode] = useState<AppMode>('studio');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [examLocked, setExamLocked] = useState(false);

  const [rawTex, setRawTex] = useState(SAMPLE_TEX);
  const [preamble, setPreamble] = useState('');
  const [compilerUrl, setCompilerUrl] = useState(DEFAULT_COMPILER_URL);

  // Persistent Question Bank state
  const [dbSource, setDbSource] = useState<'server' | 'local'>('local');
  const [topics, setTopics] = useState<TopicFolder[]>([]);
  const [questions, setQuestions] = useState<Question[]>(
    () => parseTexDocument(SAMPLE_TEX).questions
  );
  const [activeGrade, setActiveGrade] = useState<'Tất cả' | GradeFolder>('Tất cả');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [activeLevel, setActiveLevel] = useState<'Tất cả' | CognitiveLevel>('Tất cả');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [showCoverage, setShowCoverage] = useState(false);
  const [showConvertStudio, setShowConvertStudio] = useState(false);
  const [showPrintPdf, setShowPrintPdf] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [autoRenderTikz, setAutoRenderTikz] = useState(false);
  const [theme, setTheme] = useState<AppThemeId>(
    () => (localStorage.getItem('pts_theme_v1') as AppThemeId) || 'royal'
  );
  const [btnShape, setBtnShape] = useState<ButtonShape>(
    () => (localStorage.getItem('pts_btn_shape_v1') as ButtonShape) || 'modern'
  );

  useEffect(() => {
    localStorage.setItem('pts_theme_v1', theme);
    localStorage.setItem('pts_btn_shape_v1', btnShape);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-btn', btnShape);
    setDark(theme === 'dark');
  }, [theme, btnShape]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [compileProgress, setCompileProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const [savedExams, setSavedExams] = useState<Exam[]>([]);
  const [publishModalExam, setPublishModalExam] = useState<Exam | null | undefined>(
    undefined
  );
  const [analyticsExam, setAnalyticsExam] = useState<Exam | null>(null);
  const [slideOverride, setSlideOverride] = useState<Question[] | null>(null);

  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [editingTikz, setEditingTikz] = useState<TikzBlock | null>(null);
  const [wbOpen, setWbOpen] = useState(false);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  useEffect(() => subscribeTeacherAuth(setTeacher), []);

  // Tải Ngân hàng câu hỏi bền vững từ Backend khi mở app
  useEffect(() => {
    if (directExamId) return;
    void fetchBank().then((snap) => {
      setDbSource(snap.source);
      setTopics(snap.topics);
      if (snap.questions.length > 0) {
        setQuestions(snap.questions);
      }
    });
  }, [directExamId]);

  useEffect(() => {
    if (!directExamId) return;
    void loadExam(directExamId).then((ex) => setDirectExam(ex));
  }, [directExamId]);

  const refreshExams = async () => {
    const list = await listExams(teacher?.uid);
    setSavedExams(list);
  };

  useEffect(() => {
    if (!directExamId) {
      void refreshExams();
    }
  }, [teacher, directExamId]);

  const activeAnalyticsExamId = analyticsExam?.id || DEFAULT_EXAM_ID;

  useEffect(() => {
    if (!directExamId) {
      void listSubmissions(activeAnalyticsExamId).then(setSubmissions);
    }
  }, [activeAnalyticsExamId, directExamId]);

  const submissionCounts = useMemo(() => {
    const all = loadLocalSubmissions();
    const map: Record<string, number> = {};
    for (const s of all) {
      map[s.examId] = (map[s.examId] || 0) + 1;
    }
    return map;
  }, [submissions, savedExams]);

  // Lọc câu hỏi theo Sidebar (Khối lớp + Chuyên đề + Mức độ)
  const sidebarFilteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (activeGrade !== 'Tất cả' && (q.grade || 'Lớp 12') !== activeGrade)
        return false;
      if (activeTopicId === '__unclassified__') {
        if (q.topicId) return false;
      } else if (activeTopicId && q.topicId !== activeTopicId) {
        return false;
      }
      if (activeLevel !== 'Tất cả' && q.level !== activeLevel) return false;
      return true;
    });
  }, [questions, activeGrade, activeTopicId, activeLevel]);

  const activeQuestions = useMemo(() => {
    if (selectedIds.size === 0) return sidebarFilteredQuestions;
    return questions.filter((q) => selectedIds.has(q.id));
  }, [questions, sidebarFilteredQuestions, selectedIds]);

  // Nếu đang mở bằng link Zalo cho Học sinh (?exam=ID)
  if (directExamId) {
    return (
      <div className={`app-shell ${dark ? 'dark' : ''}`}>
        <header className="topbar no-print">
          <div className="brand">
            <BookOpen size={20} />
            <span>{directExam ? directExam.title : 'Phòng Thi Số — Thi trực tuyến'}</span>
          </div>
          <div className="topbar-right">
            <button
              className="icon-btn"
              onClick={() => setDark((d) => !d)}
              title="Đổi giao diện Sáng / Tối"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {directExam === undefined ? (
          <main className="exam-container">
            <div className="q-card">⏳ Đang tải đề thi...</div>
          </main>
        ) : directExam === null ? (
          <main className="exam-container">
            <div className="q-card">
              <h3>Không tìm thấy đề thi</h3>
              <p className="muted">
                Đường link đề thi không tồn tại hoặc chưa được đồng bộ lên Firebase.
              </p>
            </div>
          </main>
        ) : directExam.status === 'closed' ? (
          <main className="exam-container">
            <div className="q-card" style={{ alignItems: 'center', padding: '2rem' }}>
              <Lock size={36} color="#dc2626" />
              <h3 style={{ margin: 0 }}>Đề thi đã đóng</h3>
              <p className="muted" style={{ margin: 0 }}>
                Giáo viên đã đóng phòng thi <strong>{directExam.title}</strong>.
              </p>
            </div>
          </main>
        ) : (
          <RealExamView
            examId={directExam.id}
            examTitle={directExam.title}
            questions={directExam.questions}
            durationMinutes={directExam.settings.durationMinutes}
            roomPassword={directExam.settings.roomPassword}
            showSolutionAfterSubmit={directExam.settings.showSolutionAfterSubmit}
            defaultShuffle={directExam.settings.shuffleQuestions}
            onSubmitted={() => {}}
          />
        )}
      </div>
    );
  }

  const handleParseTex = () => {
    const res = parseTexDocument(rawTex);
    setPreamble(res.preamble);
    setQuestions(res.questions);
    setSelectedIds(new Set());
  };

  const handleUploadFile = async (file: File) => {
    const text = await file.text();
    setRawTex(text);
    const res = parseTexDocument(text);
    setPreamble(res.preamble);
    setQuestions(res.questions);
    setSelectedIds(new Set());
  };

  const handleSaveToBank = async (
    grade: GradeFolder,
    topicId: string,
    level: CognitiveLevel
  ) => {
    const toSave = selectedIds.size > 0 ? activeQuestions : questions;
    if (toSave.length === 0) return;
    const res = await importToBank({
      questions: toSave,
      grade,
      topicId: topicId || undefined,
      level,
    });
    setDbSource(res.source);
    setQuestions(res.questions);
    setSaveToast(
      `✅ Đã lưu +${res.added} câu mới${
        res.skipped > 0 ? ` (bỏ qua ${res.skipped} câu trùng)` : ''
      }`
    );
    setTimeout(() => setSaveToast(null), 4000);
  };

  const handleAutoClassifyAll = async () => {
    const targets = questions.filter((q) => !q.topicId);
    if (targets.length === 0) {
      setSaveToast('✅ Tất cả câu hỏi trong Ngân hàng đã được phân loại!');
      setTimeout(() => setSaveToast(null), 3000);
      return;
    }
    const patches = targets
      .map((q) => {
        const res = classifyQuestion(q, topics);
        if (!res.topicId) return null;
        return {
          id: q.id,
          grade: res.grade,
          topicId: res.topicId,
          level: res.level,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (patches.length === 0) {
      setSaveToast(
        '⚠️ Không nhận diện được thêm chuyên đề nào — bạn có thể chọn và gán thủ công.'
      );
      setTimeout(() => setSaveToast(null), 4000);
      return;
    }

    const updated = await bulkUpdateBankQuestions(patches);
    setQuestions(updated);
    setSaveToast(
      `✨ Đã tự động phân loại ${patches.length}/${targets.length} câu hỏi vào các Chuyên đề!`
    );
    setTimeout(() => setSaveToast(null), 4500);
  };

  const handleBulkAssign = async (
    ids: string[],
    grade: GradeFolder,
    topicId: string,
    level: CognitiveLevel
  ) => {
    if (ids.length === 0) return;
    const matchedTopic = topics.find((t) => t.id === topicId);
    const effectiveGrade = matchedTopic ? matchedTopic.grade : grade;
    const patches = ids.map((id) => ({
      id,
      grade: effectiveGrade,
      topicId: topicId || undefined,
      level,
    }));
    const updated = await bulkUpdateBankQuestions(patches);
    setQuestions(updated);
    setSaveToast(`✅ Đã gán Chuyên đề & Mức độ cho ${ids.length} câu hỏi!`);
    setTimeout(() => setSaveToast(null), 3500);
  };

  const handleQuickClassifyOne = async (
    q: Question,
    topicId: string,
    level?: CognitiveLevel
  ) => {
    const matchedTopic = topics.find((t) => t.id === topicId);
    const updated = await bulkUpdateBankQuestions([
      {
        id: q.id,
        grade: matchedTopic ? matchedTopic.grade : q.grade,
        topicId: topicId || '',
        level: level ?? q.level,
      },
    ]);
    setQuestions(updated);
  };

  const handleQuickCompileTikz = async (blk: TikzBlock) => {
    // Sau lần bấm dựng hình đầu tiên, bật tự động dựng hình khi cuộn tới (giống S.Tex)
    setAutoRenderTikz(true);
    setQuestions((prev) =>
      prev.map((q) =>
        q.tikzBlocks?.some((b) => b.id === blk.id)
          ? {
              ...q,
              tikzBlocks: q.tikzBlocks.map((b) =>
                b.id === blk.id ? { ...b, status: 'compiling' } : b
              ),
            }
          : q
      )
    );

    let compiled: TikzBlock;
    try {
      const hash = await sha256Hex(`${preamble}\n---\n${blk.rawCode}`);
      const cached = await getCachedTikzSvg(hash);
      compiled = cached
        ? { ...blk, hash, svgInline: cached, status: 'done', errorLog: undefined }
        : await compileTikzBlock(blk, preamble, compilerUrl);

      if (compiled.status === 'done' && compiled.svgInline && !cached) {
        await saveCachedTikzSvg(hash, compiled.svgInline);
      }
    } catch (err) {
      compiled = {
        ...blk,
        status: 'error',
        errorLog: err instanceof Error ? err.message : String(err),
      };
    }

    setQuestions((prev) =>
      prev.map((q) => {
        if (!q.tikzBlocks?.some((b) => b.id === blk.id)) return q;
        const nextQ: Question = {
          ...q,
          tikzBlocks: q.tikzBlocks.map((b) => (b.id === blk.id ? compiled : b)),
        };
        if (compiled.status === 'done') {
          void updateBankQuestion(nextQ);
        }
        return nextQ;
      })
    );
  };

  const handleToggleStar = async (q: Question) => {
    const updated = await bulkUpdateBankQuestions([
      { id: q.id, starred: !q.starred },
    ]);
    setQuestions(updated);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const res = await importBankBackupJson(file);
      setQuestions(res.questions);
      setTopics(res.topics);
      setSaveToast(
        `✅ Đã khôi phục +${res.added} câu hỏi từ file sao lưu${
          res.skipped > 0 ? ` (bỏ qua ${res.skipped} câu trùng)` : ''
        }`
      );
      setTimeout(() => setSaveToast(null), 4500);
    } catch {
      setSaveToast('⚠️ File sao lưu JSON không hợp lệ.');
      setTimeout(() => setSaveToast(null), 3500);
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    await deleteBankQuestion(qId);
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(qId);
      return next;
    });
  };

  const handleSaveEditedQuestion = async (u: Question) => {
    setQuestions((prev) => prev.map((q) => (q.id === u.id ? u : q)));
    await updateBankQuestion(u);
  };

  const compileWithCache = async (blk: TikzBlock): Promise<TikzBlock> => {
    const hash = await sha256Hex(`${preamble}\n---\n${blk.rawCode}`);
    const cached = await getCachedTikzSvg(hash);
    if (cached) {
      return { ...blk, hash, svgInline: cached, status: 'done', errorLog: undefined };
    }
    const res = await compileTikzBlock(blk, preamble, compilerUrl);
    if (res.status === 'done' && res.svgInline && res.hash) {
      await saveCachedTikzSvg(res.hash, res.svgInline);
    }
    return res;
  };

  const handleCompileCartTikz = async () => {
    const targetIds = new Set(activeQuestions.map((q) => q.id));
    const totalTikz = activeQuestions.reduce(
      (sum, q) => sum + (q.tikzBlocks?.length ?? 0),
      0
    );
    if (totalTikz === 0) return;

    let done = 0;
    setCompileProgress({ done: 0, total: totalTikz });
    const updated = [...questions];

    for (let i = 0; i < updated.length; i++) {
      const q = updated[i];
      if (!targetIds.has(q.id) || !q.tikzBlocks?.length) continue;
      const newBlocks: TikzBlock[] = [];
      for (const blk of q.tikzBlocks) {
        newBlocks.push(await compileWithCache(blk));
        done++;
        setCompileProgress({ done, total: totalTikz });
      }
      updated[i] = { ...q, tikzBlocks: newBlocks };
      setQuestions([...updated]);
    }
    setCompileProgress(null);
  };

  const handleRecompileSingle = async (
    blockId: string,
    newCode: string
  ): Promise<TikzBlock> => {
    const target: TikzBlock = {
      id: blockId,
      rawCode: newCode,
      status: 'compiling',
    };
    const res = await compileWithCache(target);
    setQuestions((prev) =>
      prev.map((q) =>
        q.tikzBlocks?.some((b) => b.id === blockId)
          ? {
              ...q,
              tikzBlocks: q.tikzBlocks.map((b) =>
                b.id === blockId ? res : b
              ),
            }
          : q
      )
    );
    return res;
  };

  const handleToggleExamStatus = async (ex: Exam) => {
    const next: Exam = {
      ...ex,
      status: ex.status === 'published' ? 'closed' : 'published',
    };
    await saveExam(next);
    await refreshExams();
  };

  const handleDuplicateExam = async (ex: Exam) => {
    const copy: Exam = {
      ...ex,
      id: `de-${Date.now().toString(36)}`,
      title: `${ex.title} (Bản sao)`,
      status: 'published',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveExam(copy);
    await refreshExams();
  };

  const handleDeleteExam = async (examId: string) => {
    await deleteExam(examId);
    await refreshExams();
  };

  const handleTeacherLogin = async () => {
    try {
      await loginTeacherGoogle();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Lỗi đăng nhập Google');
    }
  };

  return (
    <div className={`app-shell ${dark ? 'dark' : ''}`}>
      <header className="topbar no-print">
        <div className="brand">
          <BookOpen size={20} />
          <span>Phòng Thi Số</span>
          <small style={{ fontSize: '0.72rem', fontWeight: 500, opacity: 0.72, marginLeft: 4 }}>
            Ngân hàng đề &amp; Thi Toán THPT
          </small>
          <span className="pill">GDPT 2025</span>
        </div>

        <div className="topbar-right">
          {!examLocked && (
            <>
              <button
                className="tab-btn"
                onClick={() => setShowThemePicker(true)}
                title="Đổi bảng màu giao diện & kiểu nút bấm"
              >
                <Palette size={15} /> Giao diện
              </button>
              <button
                className="tab-btn"
                onClick={() => setWbOpen(true)}
                title="Mở Bảng trắng giảng dạy"
              >
                <PenTool size={15} /> Bảng trắng
              </button>
              {teacher ? (
                <button
                  className="tab-btn"
                  onClick={() => void logoutTeacher()}
                  title={`Đang đăng nhập: ${teacher.email}`}
                >
                  <LogOut size={15} /> {teacher.displayName}
                </button>
              ) : (
                <button
                  className="tab-btn"
                  onClick={() => void handleTeacherLogin()}
                  title="Đăng nhập Google (Giáo viên)"
                >
                  <LogIn size={15} /> GV Google
                </button>
              )}
            </>
          )}
          <button
            className="icon-btn"
            onClick={() => setDark((d) => !d)}
            title="Đổi giao diện Sáng / Tối"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className="workspace-body">
        {!examLocked && (
          <AppSidebar
            mode={mode}
            collapsed={sidebarCollapsed}
            dbSource={dbSource}
            questions={questions}
            savedExamCount={savedExams.length}
            submissionCount={submissions.length}
            topics={topics}
            activeGrade={activeGrade}
            activeTopicId={activeTopicId}
            activeLevel={activeLevel}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            onSelectMode={(m) => {
              if (m === 'slide') setSlideOverride(null);
              setMode(m);
            }}
            onSelectGrade={setActiveGrade}
            onSelectTopic={(tid, g) => {
              setActiveTopicId(tid);
              if (g) setActiveGrade(g);
            }}
            onSelectLevel={setActiveLevel}
            onCreateTopic={(name, grade) =>
              void createBankTopic(name, grade).then(setTopics)
            }
            onDeleteTopic={(id) =>
              void deleteBankTopic(id).then((next) => {
                setTopics(next);
                if (activeTopicId === id) setActiveTopicId(null);
              })
            }
          />
        )}

        <div className="workspace-main">
          <Suspense fallback={<div className="empty-state">Đang tải giao diện...</div>}>
          {mode === 'studio' && (
            <QuestionBankView
              rawTex={rawTex}
              preamble={preamble}
              compilerUrl={compilerUrl}
              questions={sidebarFilteredQuestions}
              topics={topics}
              selectedIds={selectedIds}
              compileProgress={compileProgress}
              saveToast={saveToast}
              onChangeRawTex={setRawTex}
              onChangeCompilerUrl={setCompilerUrl}
              onParseTex={handleParseTex}
              onSaveToBank={(g, tid, lv) => void handleSaveToBank(g, tid, lv)}
              onAutoClassifyAll={() => void handleAutoClassifyAll()}
              onBulkAssign={(ids, g, tid, lv) => void handleBulkAssign(ids, g, tid, lv)}
              onQuickClassifyOne={(q, tid, lv) => void handleQuickClassifyOne(q, tid, lv)}
              onToggleStar={(q) => void handleToggleStar(q)}
              onOpenCoverage={() => setShowCoverage(true)}
              onOpenConvertStudio={() => setShowConvertStudio(true)}
              onOpenPrintPdf={() => setShowPrintPdf(true)}
              onExportBackup={() => exportBankBackupJson(questions, topics)}
              onImportBackup={(f) => void handleImportBackup(f)}
              onDeleteQuestion={(id) => void handleDeleteQuestion(id)}
              onUploadFile={(f) => void handleUploadFile(f)}
              onToggleSelect={(qId) =>
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(qId)) next.delete(qId);
                  else next.add(qId);
                  return next;
                })
              }
              onSetSelectedIds={setSelectedIds}
              onEditQuestion={setEditingQuestion}
              onSelectTikz={setEditingTikz}
              onQuickCompileTikz={(blk) => void handleQuickCompileTikz(blk)}
              autoRenderTikz={autoRenderTikz}
              onCompileCartTikz={() => void handleCompileCartTikz()}
              onPublishCart={() => setPublishModalExam(null)}
              onLaunchSlideMode={() => {
                setSlideOverride(null);
                setMode('slide');
              }}
              onLaunchExamMode={() => setMode('exam')}
            />
          )}

          {mode === 'exams' && (
            <ExamBankView
              exams={savedExams}
              submissionCounts={submissionCounts}
              onShareExam={(ex) => setPublishModalExam(ex)}
              onToggleStatus={(ex) => void handleToggleExamStatus(ex)}
              onOpenAnalytics={(ex) => {
                setAnalyticsExam(ex);
                setMode('analytics');
              }}
              onOpenSlide={(ex) => {
                setSlideOverride(ex.questions);
                setMode('slide');
              }}
              onDuplicateExam={(ex) => void handleDuplicateExam(ex)}
              onDeleteExam={(id) => void handleDeleteExam(id)}
            />
          )}

          {mode === 'slide' && (
            <SlideModeView
              questions={slideOverride || activeQuestions}
              onBack={() => setMode('studio')}
              onOpenWhiteboard={() => setWbOpen(true)}
            />
          )}

          {mode === 'exam' && (
            <RealExamView
              examId={DEFAULT_EXAM_ID}
              questions={activeQuestions}
              durationMinutes={45}
              onSubmitted={(sub) => setSubmissions((prev) => [sub, ...prev])}
              onActiveChange={setExamLocked}
            />
          )}

          {mode === 'analytics' && (
            <AnalyticsDashboard
              questions={analyticsExam ? analyticsExam.questions : questions}
              submissions={submissions}
            />
          )}
          </Suspense>
        </div>
      </div>

      <Suspense fallback={null}>
      {publishModalExam !== undefined && (
        <PublishExamModal
          existingExam={publishModalExam}
          questions={activeQuestions}
          preamble={preamble}
          teacherId={teacher?.uid}
          teacherName={teacher?.displayName}
          onClose={() => setPublishModalExam(undefined)}
          onPublished={() => void refreshExams()}
        />
      )}

      {editingQuestion && (
        <QuestionEditorModal
          question={editingQuestion}
          onClose={() => setEditingQuestion(null)}
          onSave={(u) => void handleSaveEditedQuestion(u)}
        />
      )}

      {editingTikz && (
        <TikzEditorModal
          block={editingTikz}
          onClose={() => setEditingTikz(null)}
          onRecompile={handleRecompileSingle}
        />
      )}

      {showCoverage && (
        <CoverageMatrixModal
          questions={questions}
          topics={topics}
          onClose={() => setShowCoverage(false)}
          onFilterCell={(tid, g, lv) => {
            setActiveGrade(g);
            setActiveTopicId(tid);
            setActiveLevel(lv);
            setMode('studio');
          }}
        />
      )}

      {showConvertStudio && (
        <ConvertAndStudioModal
          initialTex={rawTex}
          onClose={() => setShowConvertStudio(false)}
          onImportQuestions={(qs, newTex) => {
            setRawTex(newTex);
            void importToBank({
              questions: qs,
              grade: 'Lớp 12',
              level: 'TH',
            }).then((res) => {
              setQuestions(res.questions);
              setDbSource(res.source);
              setSaveToast(
                `✅ Đã nạp +${res.added} câu hỏi từ Word/Studio vào Ngân hàng!`
              );
              setTimeout(() => setSaveToast(null), 4000);
            });
          }}
        />
      )}

      {showPrintPdf && (
        <PrintExamModal
          questions={activeQuestions}
          onClose={() => setShowPrintPdf(false)}
        />
      )}

      {showThemePicker && (
        <ThemePickerModal
          theme={theme}
          btnShape={btnShape}
          onChangeTheme={setTheme}
          onChangeBtnShape={setBtnShape}
          onClose={() => setShowThemePicker(false)}
        />
      )}

      <WhiteboardModal open={wbOpen} onClose={() => setWbOpen(false)} />
      </Suspense>
    </div>
  );
}
