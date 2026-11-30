import React, { useState } from 'react';
import {
  FileCode2,
  FolderOpen,
  Presentation,
  Play,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Database,
  Layers,
} from 'lucide-react';
import type {
  CognitiveLevel,
  GradeFolder,
  Question,
  TopicFolder,
} from '../../core/types';

export type AppMode = 'studio' | 'exams' | 'slide' | 'exam' | 'analytics';

interface AppSidebarProps {
  mode: AppMode;
  collapsed: boolean;
  dbSource: 'server' | 'local';
  questions: Question[];
  savedExamCount: number;
  submissionCount: number;
  topics: TopicFolder[];
  activeGrade: 'Tất cả' | GradeFolder;
  activeTopicId: string | null;
  activeLevel: 'Tất cả' | CognitiveLevel;
  onToggleCollapse: () => void;
  onSelectMode: (m: AppMode) => void;
  onSelectGrade: (g: 'Tất cả' | GradeFolder) => void;
  onSelectTopic: (topicId: string | null, grade?: GradeFolder) => void;
  onSelectLevel: (lv: 'Tất cả' | CognitiveLevel) => void;
  onCreateTopic: (name: string, grade: GradeFolder) => void;
  onDeleteTopic: (id: string) => void;
}

const GRADES: GradeFolder[] = ['Lớp 12', 'Ôn thi THPT', 'Lớp 11', 'Lớp 10'];
const LEVELS: ('Tất cả' | CognitiveLevel)[] = ['Tất cả', 'NB', 'TH', 'VD', 'VDC'];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  mode,
  collapsed,
  dbSource,
  questions,
  savedExamCount,
  submissionCount,
  topics,
  activeGrade,
  activeTopicId,
  activeLevel,
  onToggleCollapse,
  onSelectMode,
  onSelectGrade,
  onSelectTopic,
  onSelectLevel,
  onCreateTopic,
  onDeleteTopic,
}) => {
  const [addingTopic, setAddingTopic] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicGrade, setNewTopicGrade] = useState<GradeFolder>('Lớp 12');

  const submitTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;
    onCreateTopic(newTopicName.trim(), newTopicGrade);
    setNewTopicName('');
    setAddingTopic(false);
  };

  return (
    <aside className={`app-sidebar no-print ${collapsed ? 'collapsed' : ''}`}>
      <div className="sb-head">
        {!collapsed && (
          <span className="sb-db-pill" title="Trạng thái kết nối Backend Fullstack">
            <Database size={13} />{' '}
            {dbSource === 'server' ? 'Backend DB: Đã nối' : 'Chế độ Local'}
          </span>
        )}
        <button
          className="icon-btn-sm"
          onClick={onToggleCollapse}
          title={collapsed ? 'Mở rộng Sidebar' : 'Thu gọn Sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="sb-nav">
        <button
          className={`sb-item ${mode === 'studio' ? 'active' : ''}`}
          onClick={() => onSelectMode('studio')}
          title="Ngân hàng câu hỏi"
        >
          <FileCode2 size={17} />
          {!collapsed && (
            <>
              <span>Ngân hàng câu hỏi</span>
              <b className="sb-count">{questions.length}</b>
            </>
          )}
        </button>

        <button
          className={`sb-item ${mode === 'exams' ? 'active' : ''}`}
          onClick={() => onSelectMode('exams')}
          title="Kho đề thi"
        >
          <FolderOpen size={17} />
          {!collapsed && (
            <>
              <span>Kho đề thi</span>
              <b className="sb-count">{savedExamCount}</b>
            </>
          )}
        </button>

        <button
          className={`sb-item ${mode === 'slide' ? 'active' : ''}`}
          onClick={() => onSelectMode('slide')}
          title="Trình chiếu trên lớp"
        >
          <Presentation size={17} />
          {!collapsed && <span>Trình chiếu</span>}
        </button>

        <button
          className={`sb-item ${mode === 'exam' ? 'active' : ''}`}
          onClick={() => onSelectMode('exam')}
          title="Thi thử"
        >
          <Play size={17} />
          {!collapsed && <span>Thi thử</span>}
        </button>

        <button
          className={`sb-item ${mode === 'analytics' ? 'active' : ''}`}
          onClick={() => onSelectMode('analytics')}
          title="Bảng điểm & Thống kê"
        >
          <BarChart3 size={17} />
          {!collapsed && (
            <>
              <span>Bảng điểm</span>
              <b className="sb-count">{submissionCount}</b>
            </>
          )}
        </button>
      </nav>

      {/* Grade & Topic Tree */}
      {!collapsed && (
        <>
          <div className="sb-section">
            <div className="sb-sec-head">
              <span>
                <Layers size={13} /> Khối lớp & Chuyên đề
              </span>
              <button
                className="icon-btn-sm"
                onClick={() => setAddingTopic((v) => !v)}
                title="Thêm chuyên đề mới"
              >
                <Plus size={13} />
              </button>
            </div>

            {addingTopic && (
              <form className="sb-add-form" onSubmit={submitTopic}>
                <input
                  placeholder="Tên chuyên đề..."
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  autoFocus
                />
                <select
                  value={newTopicGrade}
                  onChange={(e) => setNewTopicGrade(e.target.value as GradeFolder)}
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn primary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}>
                  Thêm
                </button>
              </form>
            )}

            <button
              className={`sb-tree-btn ${
                activeGrade === 'Tất cả' && !activeTopicId ? 'active' : ''
              }`}
              onClick={() => {
                onSelectGrade('Tất cả');
                onSelectTopic(null);
                onSelectMode('studio');
              }}
            >
              <span>Tất cả câu hỏi</span>
              <span className="sb-mini-cnt">{questions.length}</span>
            </button>

            <button
              className={`sb-tree-btn ${
                activeTopicId === '__unclassified__' ? 'active' : ''
              }`}
              onClick={() => {
                onSelectGrade('Tất cả');
                onSelectTopic('__unclassified__');
                onSelectMode('studio');
              }}
              title="Lọc các câu hỏi chưa được gán vào Chuyên đề nào"
            >
              <span>⚠️ Chưa phân loại</span>
              <span className="sb-mini-cnt">
                {questions.filter((q) => !q.topicId).length}
              </span>
            </button>

            {GRADES.map((g) => {
              const gCount = questions.filter((q) => (q.grade || 'Lớp 12') === g).length;
              const gTopics = topics.filter((t) => t.grade === g);
              return (
                <div key={g} className="sb-grade-group">
                  <button
                    className={`sb-tree-btn grade ${
                      activeGrade === g && !activeTopicId ? 'active' : ''
                    }`}
                    onClick={() => {
                      onSelectGrade(g);
                      onSelectTopic(null);
                      onSelectMode('studio');
                    }}
                  >
                    <span>📁 {g}</span>
                    <span className="sb-mini-cnt">{gCount}</span>
                  </button>

                  {gTopics.map((t) => {
                    const tCount = questions.filter((q) => q.topicId === t.id).length;
                    return (
                      <div key={t.id} className="sb-topic-row">
                        <button
                          className={`sb-tree-btn topic ${
                            activeTopicId === t.id ? 'active' : ''
                          }`}
                          onClick={() => {
                            onSelectTopic(t.id, g);
                            onSelectMode('studio');
                          }}
                        >
                          <span>↳ {t.name}</span>
                          <span className="sb-mini-cnt">{tCount}</span>
                        </button>
                        <button
                          className="sb-del-btn"
                          onClick={() => onDeleteTopic(t.id)}
                          title="Xóa chuyên đề"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="sb-section">
            <div className="sb-sec-head">
              <span>Mức độ nhận thức</span>
            </div>
            <div className="sb-level-pills">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  className={`q-pill ${activeLevel === lv ? 'active' : ''}`}
                  onClick={() => {
                    onSelectLevel(lv);
                    onSelectMode('studio');
                  }}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </aside>
  );
};
