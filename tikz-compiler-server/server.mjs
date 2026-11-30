/**
 * ELN Fullstack Local Server (TikZ -> SVG Compiler + Persistent Question Bank DB)
 * Chạy: node tikz-compiler-server/server.mjs
 * Lưu dữ liệu bền vững tại: E:\ELN\eln-studio\data\bank-db.json
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 4123);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'bank-db.json');
const CACHE_DIR = path.join(DATA_DIR, 'tikz-cache');
const MEM_CACHE = new Map();

async function getDiskCache(hash) {
  if (MEM_CACHE.has(hash)) return MEM_CACHE.get(hash);
  try {
    const val = await fs.readFile(path.join(CACHE_DIR, `${hash}.txt`), 'utf8');
    MEM_CACHE.set(hash, val);
    return val;
  } catch {
    return null;
  }
}

async function setDiskCache(hash, svg) {
  MEM_CACHE.set(hash, svg);
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(path.join(CACHE_DIR, `${hash}.txt`), svg, 'utf8');
  } catch {
    // Ignore read-only disk environments
  }
}

const DEFAULT_TOPICS = [
  { id: 't-12-kshs', name: 'Khảo sát hàm số', grade: 'Lớp 12' },
  { id: 't-12-oxyz', name: 'Vectơ & Hệ tọa độ Oxyz', grade: 'Lớp 12' },
  { id: 't-12-tp', name: 'Nguyên hàm - Tích phân', grade: 'Lớp 12' },
  { id: 't-12-tk', name: 'Thống kê - Xác suất', grade: 'Lớp 12' },
  { id: 't-11-lg', name: 'Hàm số lượng giác & PT', grade: 'Lớp 11' },
  { id: 't-11-ds', name: 'Dãy số - Cấp số', grade: 'Lớp 11' },
  { id: 't-11-ml', name: 'Hàm số Mũ - Logarit', grade: 'Lớp 11' },
  { id: 't-11-hh', name: 'Hình học không gian 11', grade: 'Lớp 11' },
  { id: 't-11-dh', name: 'Giới hạn & Đạo hàm', grade: 'Lớp 11' },
  { id: 't-10-md', name: 'Mệnh đề - Tập hợp', grade: 'Lớp 10' },
  { id: 't-10-hs', name: 'Hàm số bậc hai & BPT', grade: 'Lớp 10' },
  { id: 't-10-oxy', name: 'Vectơ & Tọa độ Oxy', grade: 'Lớp 10' },
  { id: 't-10-th', name: 'Tổ hợp - Xác suất 10', grade: 'Lớp 10' },
  { id: 't-thpt-th', name: 'Đề tổng hợp THPT', grade: 'Ôn thi THPT' },
];

function mergeDefaultTopics(existing) {
  const list = Array.isArray(existing) ? [...existing] : [];
  const ids = new Set(list.map((t) => t.id));
  for (const dt of DEFAULT_TOPICS) {
    if (!ids.has(dt.id)) list.push(dt);
  }
  return list;
}

async function readDb() {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      topics: mergeDefaultTopics(parsed.topics),
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
    };
  } catch {
    return { topics: [...DEFAULT_TOPICS], questions: [] };
  }
}

async function writeDb(db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function hashQuestion(q) {
  const norm = `${q.part}|${(q.stem || '').replace(/\s+/g, ' ').trim()}|${(q.options || [])
    .map((o) => o.content)
    .join('|')}|${q.shortAnswer || ''}`;
  return crypto.createHash('sha256').update(norm).digest('hex').slice(0, 16);
}

function buildAutoPreamble(code, userPreamble = '') {
  const pkgs = [
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[T5]{fontenc}',
    '\\usepackage{amsmath,amssymb}',
    '\\usepackage{tikz}',
    '\\usetikzlibrary{arrows.meta,calc,angles,quotes,intersections,patterns,3d}',
  ];
  if (/\\begin\{axis\}|\\addplot|pgfplot/i.test(code + userPreamble)) {
    pkgs.push('\\usepackage{pgfplots}', '\\pgfplotsset{compat=1.18}');
  }
  if (/\\tkz(Def|Draw|Mark|Label|Inter|Calc|Init|Clip|Point)/i.test(code + userPreamble)) {
    pkgs.push('\\usepackage{tkz-euclide}');
  }
  if (/\\tkzTab/i.test(code + userPreamble)) {
    pkgs.push('\\usepackage{tkz-tab}');
  }
  return pkgs.join('\n');
}

function applySmartDarkMode(svg) {
  return svg
    .replace(/stroke=(['"])#000000\1/gi, 'stroke="currentColor"')
    .replace(/stroke=(['"])#000\1/gi, 'stroke="currentColor"')
    .replace(/fill=(['"])#000000\1/gi, 'fill="currentColor"')
    .replace(/fill=(['"])#000\1/gi, 'fill="currentColor"');
}

async function compileTikz({ code, preamble = '', smartDarkMode = true }) {
  const hash = crypto
    .createHash('sha256')
    .update(`${preamble}\n---\n${code}`)
    .digest('hex')
    .slice(0, 24);
  const cached = await getDiskCache(hash);
  if (cached) return { ok: true, svg: cached, cached: true };

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eln-tikz-'));
  const texPath = path.join(tmpDir, 'fig.tex');
  const svgPath = path.join(tmpDir, 'fig.svg');

  const fullTex = [
    '\\documentclass[dvisvgm,tikz,border=4pt]{standalone}',
    buildAutoPreamble(code, preamble),
    preamble,
    '\\begin{document}',
    code,
    '\\end{document}',
  ].join('\n');

  try {
    await fs.writeFile(texPath, fullTex, 'utf8');
    try {
      await execFileAsync(
        'latex',
        ['-interaction=nonstopmode', '-halt-on-error', '-output-directory', tmpDir, texPath],
        { timeout: 25000 }
      );
    } catch (err) {
      const logPath = path.join(tmpDir, 'fig.log');
      const logText = await fs.readFile(logPath, 'utf8').catch(() => String(err.stdout || err.message));
      const errLines = logText
        .split(/\r?\n/)
        .filter((l) => /^!|^l\.\d+|not found|Emergency stop|Undefined control sequence/i.test(l.trim()))
        .slice(0, 15)
        .join('\n');
      return { ok: false, error: errLines || logText.slice(-800), log: logText.slice(-2000) };
    }

    try {
      await execFileAsync('dvisvgm', ['--no-fonts', '--exact-bbox', 'fig.dvi', '-o', 'fig.svg'], {
        cwd: tmpDir,
        timeout: 15000,
      });
      let svg = await fs.readFile(svgPath, 'utf8');
      if (smartDarkMode) svg = applySmartDarkMode(svg);
      return { ok: true, svg };
    } catch {
      const pdfPath = path.join(tmpDir, 'fig.pdf');
      const pngBase = path.join(tmpDir, 'fig-out');
      const pngPath = `${pngBase}.png`;
      const pdfTex = fullTex.replace(
        '\\documentclass[dvisvgm,tikz,border=4pt]{standalone}',
        '\\documentclass[tikz,border=4pt]{standalone}'
      );
      await fs.writeFile(texPath, pdfTex, 'utf8');
      await execFileAsync(
        'pdflatex',
        ['-interaction=nonstopmode', '-halt-on-error', '-output-directory', tmpDir, texPath],
        { timeout: 25000 }
      );
      await execFileAsync('pdftoppm', ['-png', '-r', '220', '-singlefile', pdfPath, pngBase], {
        timeout: 15000,
      });
      const pngBuf = await fs.readFile(pngPath);
      const b64 = pngBuf.toString('base64');
      const imgHtml = `<img src="data:image/png;base64,${b64}" alt="TikZ" style="max-width:100%;height:auto;border-radius:6px;background:#fff;padding:4px;" />`;
      await setDiskCache(hash, imgHtml);
      return { ok: true, svg: imgHtml };
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function readJsonBody(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    if (req.method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, { ok: true, service: 'eln-fullstack-server' });
    }

    if (req.method === 'POST' && pathname === '/api/compile-tikz') {
      const payload = await readJsonBody(req);
      const result = await compileTikz(payload);
      return sendJson(res, result.ok ? 200 : 422, result);
    }

    // Biên dịch gộp theo lô (Batch) với Cache SHA-256 + chạy song song
    if (req.method === 'POST' && pathname === '/api/compile-tikz-batch') {
      const { items = [], preamble = '' } = await readJsonBody(req);
      const results = await Promise.all(
        items.map(async (it) => {
          const r = await compileTikz({ code: it.code, preamble });
          return { id: it.id, ...r };
        })
      );
      return sendJson(res, 200, { ok: true, results });
    }

    // === PERSISTENT QUESTION BANK API ===
    if (req.method === 'GET' && pathname === '/api/bank') {
      const db = await readDb();
      return sendJson(res, 200, { ok: true, ...db });
    }

    if (req.method === 'POST' && pathname === '/api/bank/import') {
      const { questions = [], grade = 'Lớp 12', topicId = '', level = 'TH' } =
        await readJsonBody(req);
      const db = await readDb();
      const existingHashes = new Set(
        db.questions.map((q) => q.contentHash || hashQuestion(q))
      );

      let added = 0;
      let skipped = 0;
      let maxIdx = db.questions.reduce((m, q) => Math.max(m, q.index || 0), 0);

      for (const q of questions) {
        const h = hashQuestion(q);
        if (existingHashes.has(h)) {
          skipped++;
          continue;
        }
        existingHashes.add(h);
        maxIdx++;
        db.questions.push({
          ...q,
          id: `bq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          index: maxIdx,
          grade: q.grade || grade,
          topicId: q.topicId || topicId || undefined,
          level: q.level || level,
          contentHash: h,
        });
        added++;
      }

      await writeDb(db);
      return sendJson(res, 200, {
        ok: true,
        added,
        skipped,
        total: db.questions.length,
        questions: db.questions,
      });
    }

    if (req.method === 'POST' && pathname === '/api/bank/questions/bulk-update') {
      const { updates = [] } = await readJsonBody(req);
      const db = await readDb();
      const map = new Map(updates.map((u) => [u.id, u]));
      let updatedCount = 0;
      db.questions = db.questions.map((q) => {
        const patch = map.get(q.id);
        if (!patch) return q;
        updatedCount++;
        return {
          ...q,
          grade: patch.grade !== undefined ? patch.grade : q.grade,
          topicId: patch.topicId !== undefined ? (patch.topicId || undefined) : q.topicId,
          level: patch.level !== undefined ? patch.level : q.level,
          starred: patch.starred !== undefined ? patch.starred : q.starred,
        };
      });
      await writeDb(db);
      return sendJson(res, 200, { ok: true, updatedCount, questions: db.questions });
    }

    if (req.method === 'PUT' && pathname.startsWith('/api/bank/questions/')) {
      const id = decodeURIComponent(pathname.replace('/api/bank/questions/', ''));
      const updated = await readJsonBody(req);
      const db = await readDb();
      db.questions = db.questions.map((q) =>
        q.id === id ? { ...q, ...updated, id, contentHash: hashQuestion(updated) } : q
      );
      await writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/bank/questions/')) {
      const id = decodeURIComponent(pathname.replace('/api/bank/questions/', ''));
      const db = await readDb();
      db.questions = db.questions.filter((q) => q.id !== id);
      await writeDb(db);
      return sendJson(res, 200, { ok: true, total: db.questions.length });
    }

    if (req.method === 'POST' && pathname === '/api/bank/topics') {
      const { name, grade = 'Lớp 12' } = await readJsonBody(req);
      if (!name || !String(name).trim()) {
        return sendJson(res, 400, { ok: false, error: 'Tên chuyên đề không được trống' });
      }
      const db = await readDb();
      const topic = {
        id: `t-${Date.now().toString(36)}`,
        name: String(name).trim(),
        grade,
      };
      db.topics.push(topic);
      await writeDb(db);
      return sendJson(res, 200, { ok: true, topic, topics: db.topics });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/bank/topics/')) {
      const id = decodeURIComponent(pathname.replace('/api/bank/topics/', ''));
      const db = await readDb();
      db.topics = db.topics.filter((t) => t.id !== id);
      await writeDb(db);
      return sendJson(res, 200, { ok: true, topics: db.topics });
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Server error',
    });
  }
});

server.listen(PORT, () => {
  console.log(`[ELN Fullstack Server] Ready at http://localhost:${PORT} (DB: ${DB_PATH})`);
});
