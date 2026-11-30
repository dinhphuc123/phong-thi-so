import type {
  CognitiveLevel,
  GradeFolder,
  Question,
  TopicFolder,
} from '../core/types';
import { DEFAULT_TOPICS } from '../core/classifier/topicClassifier';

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

function readLocalBank(): { questions: Question[]; topics: TopicFolder[] } {
  try {
    const raw = localStorage.getItem(LOCAL_BANK_KEY);
    if (!raw) return { questions: [], topics: [...DEFAULT_TOPICS] };
    const parsed = JSON.parse(raw);
    return {
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      topics: mergeDefaultTopics(parsed.topics),
    };
  } catch {
    return { questions: [], topics: [...DEFAULT_TOPICS] };
  }
}

function writeLocalBank(data: { questions: Question[]; topics: TopicFolder[] }) {
  try {
    localStorage.setItem(LOCAL_BANK_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota
  }
}

export async function fetchBank(): Promise<BankSnapshot> {
  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank`);
    if (res.ok) {
      const data = await res.json();
      writeLocalBank({ questions: data.questions, topics: data.topics });
      return {
        questions: data.questions || [],
        topics: data.topics || DEFAULT_TOPICS,
        source: 'server',
      };
    }
  } catch {
    // Fallback to localStorage
  }
  const local = readLocalBank();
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
      const local = readLocalBank();
      writeLocalBank({ questions: data.questions, topics: local.topics });
      return {
        added: data.added,
        skipped: data.skipped,
        questions: data.questions,
        source: 'server',
      };
    }
  } catch {
    // Local fallback
  }

  const local = readLocalBank();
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
  writeLocalBank({ questions: merged, topics: local.topics });
  return { added, skipped, questions: merged, source: 'local' };
}

export interface BulkQuestionPatch {
  id: string;
  grade?: GradeFolder;
  topicId?: string;
  level?: CognitiveLevel;
}

export async function bulkUpdateBankQuestions(
  updates: BulkQuestionPatch[]
): Promise<Question[]> {
  const map = new Map(updates.map((u) => [u.id, u]));
  const local = readLocalBank();
  const nextQuestions = local.questions.map((q) => {
    const patch = map.get(q.id);
    if (!patch) return q;
    return {
      ...q,
      grade: patch.grade !== undefined ? patch.grade : q.grade,
      topicId: patch.topicId !== undefined ? (patch.topicId || undefined) : q.topicId,
      level: patch.level !== undefined ? patch.level : q.level,
    };
  });
  writeLocalBank({ ...local, questions: nextQuestions });

  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank/questions/bulk-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.questions)) {
        writeLocalBank({ ...local, questions: data.questions });
        return data.questions;
      }
    }
  } catch {
    // Offline fallback already saved
  }
  return nextQuestions;
}

export async function updateBankQuestion(q: Question): Promise<void> {
  const local = readLocalBank();
  writeLocalBank({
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
  const local = readLocalBank();
  writeLocalBank({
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
      const local = readLocalBank();
      writeLocalBank({ ...local, topics: data.topics });
      return data.topics;
    }
  } catch {
    // Fallback
  }
  const local = readLocalBank();
  const next = [...local.topics, { id: `t-${Date.now().toString(36)}`, name, grade }];
  writeLocalBank({ ...local, topics: next });
  return next;
}

export async function deleteBankTopic(id: string): Promise<TopicFolder[]> {
  try {
    const res = await fetch(`${BANK_API_BASE}/api/bank/topics/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = await res.json();
      const local = readLocalBank();
      writeLocalBank({ ...local, topics: data.topics });
      return data.topics;
    }
  } catch {
    // Fallback
  }
  const local = readLocalBank();
  const next = local.topics.filter((t) => t.id !== id);
  writeLocalBank({ ...local, topics: next });
  return next;
}
