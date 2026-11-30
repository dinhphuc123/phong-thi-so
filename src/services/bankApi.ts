import type {
  CognitiveLevel,
  GradeFolder,
  Question,
  TopicFolder,
} from '../core/types';
import { DEFAULT_TOPICS } from '../core/classifier/topicClassifier';
import { readIdbBank, writeIdbBank } from './bankIdb';

export const BANK_API_BASE = 'http://localhost:4123';

export interface BankSnapshot {
  questions: Question[];
  topics: TopicFolder[];
  source: 'server' | 'local';
}

const LOCAL_BANK_KEY = 'eln_local_bank_v8';

function mergeDefaultTopics(existing: unknown): TopicFolder[] {
  const list: TopicFolder[] = Array.isArray(existing) ? [...existing] : [];
  const ids = new Set(list.map((t) => t.id));
  for (const dt of DEFAULT_TOPICS) {
    if (!ids.has(dt.id)) list.push(dt);
  }
  return list;
}

async function readBrowserBank(): Promise<{ questions: Question[]; topics: TopicFolder[] }> {
  const idb = await readIdbBank();
  if (idb) {
    return {
      questions: Array.isArray(idb.questions) ? idb.questions : [],
      topics: mergeDefaultTopics(idb.topics),
    };
  }
  // Tự động di chuyển dữ liệu cũ từ localStorage sang IndexedDB nếu có
  try {
    const raw = localStorage.getItem(LOCAL_BANK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const migrated = {
        questions: Array.isArray(parsed.questions) ? parsed.questions : [],
        topics: mergeDefaultTopics(parsed.topics),
      };
      await writeIdbBank(migrated);
      return migrated;
    }
  } catch {
    // Ignore
  }
  return { questions: [], topics: [...DEFAULT_TOPICS] };
}

async function writeBrowserBank(data: { questions: Question[]; topics: TopicFolder[] }) {
  await writeIdbBank(data);
  try {
    // Giữ bản sao nhẹ ở localStorage nếu kích thước nhỏ (< 2MB) để tương thích ngược
    const json = JSON.stringify(data);
    if (json.length < 2_000_000) {
      localStorage.setItem(LOCAL_BANK_KEY, json);
    }
  } catch {
    // IndexedDB đã lưu an toàn, bỏ qua lỗi quota của localStorage
  }
}

export async function fetchBank(): Promise<BankSnapshot> {
  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank`);
    if (res.ok) {
      const data = await res.json();
      const topics = mergeDefaultTopics(data.topics);
      const questions = Array.isArray(data.questions) ? data.questions : [];
      await writeBrowserBank({ questions, topics });
      return { questions, topics, source: 'server' };
    }
  } catch {
    // Fallback sang IndexedDB khi chạy trên Vercel hoặc tắt local server
  }
  const local = await readBrowserBank();
  return { ...local, source: 'local' };
}

export async function importToBank(params: {
  questions: Question[];
  grade: GradeFolder;
  topicId?: string;
  level: CognitiveLevel;
}): Promise<{
  added: number;
  skipped: number;
  questions: Question[];
  source: 'server' | 'local';
}> {
  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      const local = await readBrowserBank();
      await writeBrowserBank({ questions: data.questions, topics: local.topics });
      return {
        added: data.added,
        skipped: data.skipped,
        questions: data.questions,
        source: 'server',
      };
    }
  } catch {
    // Fallback IndexedDB
  }

  const local = await readBrowserBank();
  const seen = new Set(local.questions.map((q) => `${q.part}|${q.stem.trim()}`));
  let added = 0;
  let skipped = 0;
  let maxIdx = local.questions.reduce((m, q) => Math.max(m, q.index || 0), 0);
  const merged = [...local.questions];

  for (const q of params.questions) {
    const key = `${q.part}|${q.stem.trim()}`;
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    maxIdx++;
    merged.push({
      ...q,
      id: `bq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      index: maxIdx,
      grade: q.grade || params.grade,
      topicId: q.topicId || params.topicId || undefined,
      level: q.level || params.level,
    });
    added++;
  }
  await writeBrowserBank({ questions: merged, topics: local.topics });
  return { added, skipped, questions: merged, source: 'local' };
}

export interface BulkQuestionPatch {
  id: string;
  grade?: GradeFolder;
  topicId?: string;
  level?: CognitiveLevel;
  starred?: boolean;
}

export async function bulkUpdateBankQuestions(
  updates: BulkQuestionPatch[]
): Promise<Question[]> {
  const map = new Map(updates.map((u) => [u.id, u]));
  const local = await readBrowserBank();
  const nextQuestions = local.questions.map((q) => {
    const patch = map.get(q.id);
    if (!patch) return q;
    return {
      ...q,
      grade: patch.grade !== undefined ? patch.grade : q.grade,
      topicId: patch.topicId !== undefined ? (patch.topicId || undefined) : q.topicId,
      level: patch.level !== undefined ? patch.level : q.level,
      starred: patch.starred !== undefined ? patch.starred : q.starred,
    };
  });
  await writeBrowserBank({ ...local, questions: nextQuestions });

  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank/questions/bulk-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.questions)) {
        await writeBrowserBank({ ...local, questions: data.questions });
        return data.questions;
      }
    }
  } catch {
    // IndexedDB đã lưu an toàn
  }
  return nextQuestions;
}

export async function updateBankQuestion(q: Question): Promise<void> {
  const local = await readBrowserBank();
  await writeBrowserBank({
    ...local,
    questions: local.questions.map((x) => (x.id === q.id ? q : x)),
  });
  try {
    await fetch(`${BANK_API_BASE}/api/bank/questions/${encodeURIComponent(q.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(q),
    });
  } catch {
    // Offline fallback already saved
  }
}

export async function deleteBankQuestion(id: string): Promise<void> {
  const local = await readBrowserBank();
  await writeBrowserBank({
    ...local,
    questions: local.questions.filter((x) => x.id !== id),
  });
  try {
    await fetch(`${BANK_API_BASE}/api/bank/questions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch {
    // Offline fallback already saved
  }
}

export async function createBankTopic(
  name: string,
  grade: GradeFolder
): Promise<TopicFolder[]> {
  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank/topics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, grade }),
    });
    if (res.ok) {
      const data = await res.json();
      const local = await readBrowserBank();
      await writeBrowserBank({ ...local, topics: data.topics });
      return data.topics;
    }
  } catch {
    // Fallback
  }
  const local = await readBrowserBank();
  const next = [...local.topics, { id: `t-${Date.now().toString(36)}`, name, grade }];
  await writeBrowserBank({ ...local, topics: next });
  return next;
}

export async function deleteBankTopic(id: string): Promise<TopicFolder[]> {
  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank/topics/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = await res.json();
      const local = await readBrowserBank();
      await writeBrowserBank({ ...local, topics: data.topics });
      return data.topics;
    }
  } catch {
    // Fallback
  }
  const local = await readBrowserBank();
  const next = local.topics.filter((t) => t.id !== id);
  await writeBrowserBank({ ...local, topics: next });
  return next;
}

/**
 * Xuất toàn bộ Ngân hàng câu hỏi + Chuyên đề ra file JSON sao lưu
 */
export function exportBankBackupJson(questions: Question[], topics: TopicFolder[]): void {
  const payload = {
    app: 'Phòng Thi Số',
    version: 1,
    exportedAt: new Date().toISOString(),
    topics,
    questions,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `phong-thi-so-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Khôi phục / gộp Ngân hàng từ file JSON sao lưu (chống trùng lặp)
 */
export async function importBankBackupJson(file: File): Promise<{
  added: number;
  skipped: number;
  questions: Question[];
  topics: TopicFolder[];
}> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const incomingQuestions: Question[] = Array.isArray(parsed.questions)
    ? parsed.questions
    : [];
  const incomingTopics: TopicFolder[] = Array.isArray(parsed.topics)
    ? parsed.topics
    : [];

  const local = await readBrowserBank();
  const mergedTopics = mergeDefaultTopics([...local.topics, ...incomingTopics]);
  const seen = new Set(local.questions.map((q) => `${q.part}|${q.stem.trim()}`));

  let added = 0;
  let skipped = 0;
  let maxIdx = local.questions.reduce((m, q) => Math.max(m, q.index || 0), 0);
  const mergedQuestions = [...local.questions];

  for (const q of incomingQuestions) {
    const key = `${q.part}|${(q.stem || '').trim()}`;
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    maxIdx++;
    mergedQuestions.push({
      ...q,
      id: q.id || `bq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      index: maxIdx,
    });
    added++;
  }

  await writeBrowserBank({ questions: mergedQuestions, topics: mergedTopics });
  return { added, skipped, questions: mergedQuestions, topics: mergedTopics };
}
