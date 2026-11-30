import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from './config';
import type { Exam } from '../../core/types';

const LOCAL_EXAMS_INDEX_KEY = 'eln_exams_index_v7';
const LOCAL_EXAM_PREFIX = 'eln_exam_';
const LOCAL_SVG_PREFIX = 'eln_tikz_svg_';

export async function getCachedTikzSvg(hash: string): Promise<string | null> {
  const local = localStorage.getItem(LOCAL_SVG_PREFIX + hash);
  if (local) return local;

  if (isFirebaseConfigured && storage) {
    try {
      const url = await getDownloadURL(ref(storage, `tikz-cache/${hash}.svg`));
      const res = await fetch(url);
      if (res.ok) {
        const svg = await res.text();
        localStorage.setItem(LOCAL_SVG_PREFIX + hash, svg);
        return svg;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function saveCachedTikzSvg(
  hash: string,
  svg: string
): Promise<string | undefined> {
  try {
    localStorage.setItem(LOCAL_SVG_PREFIX + hash, svg);
  } catch {
    // Ignore quota exceeded
  }

  if (isFirebaseConfigured && storage) {
    const svgRef = ref(storage, `tikz-cache/${hash}.svg`);
    await uploadString(svgRef, svg, 'raw', { contentType: 'image/svg+xml' });
    return getDownloadURL(svgRef);
  }
  return undefined;
}

function getLocalExamIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_EXAMS_INDEX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setLocalExamIds(ids: string[]): void {
  localStorage.setItem(LOCAL_EXAMS_INDEX_KEY, JSON.stringify(ids));
}

export async function saveExam(
  exam: Exam
): Promise<{ mode: 'firebase' | 'local' }> {
  const payload: Exam = { ...exam, updatedAt: Date.now() };
  localStorage.setItem(LOCAL_EXAM_PREFIX + exam.id, JSON.stringify(payload));
  const ids = getLocalExamIds();
  if (!ids.includes(exam.id)) {
    setLocalExamIds([exam.id, ...ids]);
  }

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'exams', exam.id), payload);
    return { mode: 'firebase' };
  }
  return { mode: 'local' };
}

export async function loadExam(examId: string): Promise<Exam | null> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'exams', examId));
      if (snap.exists()) return snap.data() as Exam;
    } catch {
      // Fallback to localStorage
    }
  }
  const raw = localStorage.getItem(LOCAL_EXAM_PREFIX + examId);
  return raw ? (JSON.parse(raw) as Exam) : null;
}

export async function listExams(teacherId?: string): Promise<Exam[]> {
  if (isFirebaseConfigured && db && teacherId) {
    const q = query(
      collection(db, 'exams'),
      where('teacherId', '==', teacherId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Exam)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  const ids = getLocalExamIds();
  const list: Exam[] = [];
  for (const id of ids) {
    const raw = localStorage.getItem(LOCAL_EXAM_PREFIX + id);
    if (raw) {
      try {
        list.push(JSON.parse(raw) as Exam);
      } catch {
        // Ignore corrupt entry
      }
    }
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteExam(examId: string): Promise<void> {
  localStorage.removeItem(LOCAL_EXAM_PREFIX + examId);
  setLocalExamIds(getLocalExamIds().filter((id) => id !== examId));

  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'exams', examId));
  }
}

const PUBLIC_URL_KEY = 'eln_public_site_url_v7';

export function getPublicSiteUrl(): string {
  const saved = localStorage.getItem(PUBLIC_URL_KEY)?.trim();
  if (saved) return saved.replace(/\/+$/, '');
  const envUrl = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return `${window.location.origin}${window.location.pathname}`.replace(/\/+$/, '');
}

export function setPublicSiteUrl(url: string): void {
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) localStorage.setItem(PUBLIC_URL_KEY, clean);
  else localStorage.removeItem(PUBLIC_URL_KEY);
}

export function buildExamShareUrl(examId: string, overrideBase?: string): string {
  const base = (overrideBase?.trim() || getPublicSiteUrl()).replace(/\/+$/, '');
  return `${base}/?exam=${encodeURIComponent(examId)}`;
}

export function buildZaloShareMessage(exam: Exam, url: string): string {
  const lines = [
    `📝 ${exam.title.toUpperCase()}`,
    `📚 Số câu: ${exam.questions.length} câu • ⏱ Thời gian: ${exam.settings.durationMinutes} phút`,
  ];
  if (exam.settings.roomPassword) {
    lines.push(`🔐 Mật khẩu phòng thi: ${exam.settings.roomPassword}`);
  }
  lines.push(`👉 Bấm vào link để làm bài ngay: ${url}`);
  return lines.join('\n');
}
