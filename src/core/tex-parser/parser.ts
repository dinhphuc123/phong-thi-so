import type { Question, QuestionOption, QuestionPart, TikzBlock, TikzStep } from '../types';
import { classifyQuestion, parseExTestId } from '../classifier/topicClassifier';

export interface ParsedTexResult {
  preamble: string;
  questions: Question[];
  tikzCount: number;
}

/**
 * Xóa comment LaTeX (%) nhưng giữ lại \% và các marker đặc biệt %@step
 */
export function stripTexComments(src: string): string {
  return src
    .split(/\r?\n/)
    .map((line) => {
      if (/^\s*%@step\b/i.test(line)) return line;
      let out = '';
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '\\' && i + 1 < line.length) {
          out += line[i] + line[i + 1];
          i++;
          continue;
        }
        if (line[i] === '%') break;
        out += line[i];
      }
      return out;
    })
    .join('\n');
}

/**
 * Đọc nhóm ngoặc nhọn cân bằng { ... } bắt đầu từ vị trí start
 */
export function readBalancedBraces(
  s: string,
  start: number
): { text: string; start: number; end: number } | null {
  let i = start;
  while (i < s.length && /\s/.test(s[i])) i++;
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') {
      j++;
      continue;
    }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') {
      depth--;
      if (depth === 0) {
        return { text: s.slice(i + 1, j), start: i, end: j + 1 };
      }
    }
  }
  return null;
}

function skipOptBracket(s: string, start: number): number {
  let i = start;
  while (i < s.length && /\s/.test(s[i])) i++;
  if (s[i] !== '[') return start;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') {
      j++;
      continue;
    }
    if (s[j] === '[') depth++;
    else if (s[j] === ']') {
      depth--;
      if (depth === 0) return j + 1;
    }
  }
  return start;
}

function replaceBalancedCmd(
  src: string,
  cmd: string,
  wrap: (inner: string) => string
): string {
  let out = src;
  const re = new RegExp(`\\\\${cmd}\\b`);
  let m: RegExpExecArray | null;
  while ((m = re.exec(out)) !== null) {
    const grp = readBalancedBraces(out, m.index + m[0].length);
    if (!grp) break;
    out = out.slice(0, m.index) + wrap(grp.text) + out.slice(grp.end);
  }
  return out;
}

/**
 * Chuẩn hóa các macro Toán THPT VN phổ biến sang LaTeX chuẩn KaTeX
 */
export function expandVnMacros(str: string): string {
  let out = str
    .replace(/\\vv\*?(?![a-zA-Z])/g, '\\overrightarrow')
    .replace(/\\mathscr\b/g, '\\mathcal')
    .replace(/\\tg\b/g, '\\tan')
    .replace(/\\cotg\b/g, '\\cot')
    .replace(/\\begin\{center\}|\\end\{center\}/g, '')
    .replace(/\\setlength\{[^}]*\}\{[^}]*\}/g, '')
    .replace(/\\renewcommand\{\\arraystretch\}\{[^}]*\}/g, '')
    .replace(/\\(centering|noindent|smallskip|medskip|bigskip|hfill|quad|qquad|small|footnotesize|scriptsize|tiny|normalsize|large|Large)\b/g, '')
    .replace(/\\(vspace|hspace)\*?\{[^}]*\}/g, '')
    .replace(/^\s*[{}]+\s*$/gm, '')
    .replace(/\\immini\s*(?:\[[^\]]*\])?\s*/g, '');

  // Dọn dấu ngoặc nhọn dư của \immini{text}{fig} nếu còn sót ở đầu/giữa dòng
  out = out
    .replace(/^\s*\{\s*/g, '')
    .replace(/\s*\}\s*\{\s*/g, '\n')
    .replace(/\s*\}\s*$/g, '');

  out = replaceBalancedCmd(
    out,
    'heva',
    (inner) => `\\left\\{\\begin{aligned}${inner}\\end{aligned}\\right.`
  );
  out = replaceBalancedCmd(
    out,
    'hoac',
    (inner) => `\\left[\\begin{aligned}${inner}\\end{aligned}\\right.`
  );

  // Chuyển \begin{itemchoice} ... \itemch ... \end{itemchoice} thành a) b) c) d)
  out = out.replace(
    /\\begin\{itemchoice\}([\s\S]*?)\\end\{itemchoice\}/g,
    (_, inner: string) => {
      const letters = ['a)', 'b)', 'c)', 'd)', 'e)', 'f)'];
      let idx = 0;
      return inner
        .replace(/\\itemch\b/g, () => `\n${letters[idx++] ?? '•'} `)
        .trim();
    }
  );

  // Chuyển \begin{itemize} / \begin{enumerate}
  out = out.replace(
    /\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g,
    (_, inner: string) => inner.replace(/\\item\b/g, '\n• ').trim()
  );
  out = out.replace(
    /\\begin\{enumerate\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{enumerate\}/g,
    (_, inner: string) => {
      let idx = 1;
      return inner.replace(/\\item\b/g, () => `\n${idx++}. `).trim();
    }
  );

  return out;
}

/**
 * Thu thập các macro 0 tham số (\newcommand{\ten}{...}, \def\ten{...})
 * có chứa tikzpicture để tự động bung ra khi gặp trong đề bài
 */
function extractTikzMacros(src: string): Map<string, string> {
  const map = new Map<string, string>();
  const re =
    /\\(?:(?:re)?newcommand|DeclareRobustCommand|providecommand)\*?\s*(?:\{\\([a-zA-Z]+)\}|\\([a-zA-Z]+))\s*(?:\[0\])?\s*|\\(?:[ge]?def)\\([a-zA-Z]+)\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const name = m[1] || m[2] || m[3];
    if (!name) continue;
    const grp = readBalancedBraces(src, re.lastIndex);
    if (grp && grp.text.includes('\\begin{tikzpicture}')) {
      map.set(name, grp.text);
    }
  }
  return map;
}

function expandTikzMacrosInBody(body: string, macros: Map<string, string>): string {
  if (macros.size === 0) return body;
  let out = body;
  for (const [name, replacement] of macros.entries()) {
    const re = new RegExp(`\\\\${name}(?![a-zA-Z])`, 'g');
    out = out.replace(re, replacement);
  }
  return out;
}

/**
 * Trích xuất Preamble (trước \begin{document}) an toàn với lệnh nhiều dòng
 * để tránh cắt cụt dấu ngoặc gây lỗi \@argdef trong pdflatex
 */
export function extractPreamble(rawTex: string): string {
  const idx = rawTex.indexOf('\\begin{document}');
  if (idx === -1) return '';
  const head = stripTexComments(rawTex.slice(0, idx));
  const out: string[] = [];

  // 1. Lấy các lệnh 1 dòng an toàn có ngoặc cân bằng (\usepackage, \usetikzlibrary, \definecolor)
  for (const line of head.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (/^\\(usepackage|usetikzlibrary|definecolor)\b/.test(t)) {
      const opens = (t.match(/\{/g) || []).length;
      const closes = (t.match(/\}/g) || []).length;
      if (opens === closes && opens > 0 && !/ex_test|fancyhdr|geometry|hyperref|multicol/.test(t)) {
        out.push(t);
      }
    }
  }

  // 2. Lấy các khối đa dòng có ngoặc cân bằng (\tikzset{...}, \pgfplotsset{...}, \tkzSetUp...{...})
  const multiRe = /\\(tikzset|pgfplotsset|tkzSetUp[a-zA-Z]*)\b/g;
  let m: RegExpExecArray | null;
  while ((m = multiRe.exec(head)) !== null) {
    const grp = readBalancedBraces(head, multiRe.lastIndex);
    if (grp) {
      out.push(`\\${m[1]}{${grp.text}}`);
    }
  }

  return out.join('\n');
}

/**
 * Phân tích các marker %@step bên trong một khối tikzpicture
 */
export function parseTikzSteps(rawTikz: string): TikzStep[] | undefined {
  const lines = rawTikz.split(/\r?\n/);
  const hasSteps = lines.some((l) => /^\s*%@step\s+\d+/i.test(l));
  if (!hasSteps) return undefined;

  const steps: TikzStep[] = [];
  let currentStep = 0;
  let currentLabel = 'Khởi tạo';
  let buffer: string[] = [];

  for (const line of lines) {
    const m = line.match(/^\s*%@step\s+(\d+)\s*:?\s*(.*)$/i);
    if (m) {
      if (buffer.length > 0 && currentStep > 0) {
        steps.push({
          step: currentStep,
          label: currentLabel,
          code: buffer.join('\n').trim(),
        });
      }
      currentStep = Number(m[1]);
      currentLabel = m[2].trim() || `Bước ${currentStep}`;
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (buffer.length > 0 && currentStep > 0) {
    steps.push({
      step: currentStep,
      label: currentLabel,
      code: buffer.join('\n').trim(),
    });
  }
  return steps.length > 0 ? steps : undefined;
}

/**
 * Trích xuất tất cả các khối \begin{tikzpicture}...\end{tikzpicture}
 */
export function extractTikzBlocks(
  text: string,
  qId: string
): { cleaned: string; blocks: TikzBlock[] } {
  const blocks: TikzBlock[] = [];
  const regex = /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g;
  let idx = 0;
  const cleaned = text.replace(regex, (match) => {
    const id = `${qId}-tikz-${++idx}`;
    blocks.push({
      id,
      rawCode: match.trim(),
      status: 'pending',
      steps: parseTikzSteps(match),
    });
    return `\n[[TIKZ:${id}]]\n`;
  });
  return { cleaned: cleaned.trim(), blocks };
}

function extractCommandArg(
  src: string,
  cmd: string
): { value: string; rest: string } | null {
  const re = new RegExp(`\\\\${cmd}\\b`);
  const m = re.exec(src);
  if (!m) return null;
  let pos = skipOptBracket(src, m.index + m[0].length);
  const grp = readBalancedBraces(src, pos);
  if (!grp) return null;
  const rest = src.slice(0, m.index) + src.slice(grp.end);
  return { value: grp.text.trim(), rest };
}

function extractFourChoices(
  src: string,
  cmd: 'choice' | 'choiceTF'
): { options: QuestionOption[]; rest: string } | null {
  const re = new RegExp(`\\\\${cmd}\\b`);
  const m = re.exec(src);
  if (!m) return null;
  let pos = skipOptBracket(src, m.index + m[0].length);
  const items: QuestionOption[] = [];
  const labels = cmd === 'choice' ? ['A', 'B', 'C', 'D'] : ['a', 'b', 'c', 'd'];

  for (let k = 0; k < 4; k++) {
    const grp = readBalancedBraces(src, pos);
    if (!grp) break;
    let raw = grp.text.trim();
    const isCorrect = /\\True\b/.test(raw);
    raw = raw.replace(/\\True\b/g, '').trim();
    items.push({
      label: labels[k],
      content: expandVnMacros(raw),
      isCorrect,
    });
    pos = grp.end;
  }

  if (items.length === 0) return null;
  const rest = src.slice(0, m.index) + src.slice(pos);
  return { options: items, rest };
}

/**
 * Parse toàn bộ nội dung file .tex (chuẩn ex_test) thành danh sách Question
 */
export function parseTexDocument(rawTex: string): ParsedTexResult {
  const preamble = extractPreamble(rawTex);
  const tikzMacros = extractTikzMacros(stripTexComments(rawTex));
  const exRegex = /\\begin\{ex\}([\s\S]*?)\\end\{ex\}/g;

  const questions: Question[] = [];
  let totalTikz = 0;
  let m: RegExpExecArray | null;
  let seq = 0;

  while ((m = exRegex.exec(rawTex)) !== null) {
    seq++;
    const qId = `q-${seq}`;
    const rawExBlock = m[1];
    const exIdClass = parseExTestId(rawExBlock);
    let body = stripTexComments(rawExBlock).trim();

    // 1. Tách lời giải \loigiai{...}
    let solution: string | undefined;
    const solRes = extractCommandArg(body, 'loigiai');
    if (solRes) {
      solution = expandVnMacros(solRes.value);
      body = solRes.rest;
    }

    // 2. Xác định loại câu hỏi (Phần I, II, III)
    let part: QuestionPart = 1;
    let options: QuestionOption[] | undefined;
    let shortAnswer: string | undefined;

    const tfRes = extractFourChoices(body, 'choiceTF');
    if (tfRes) {
      part = 2;
      options = tfRes.options;
      body = tfRes.rest;
    } else {
      const saRes = extractCommandArg(body, 'shortans');
      if (saRes) {
        part = 3;
        shortAnswer = saRes.value.replace(/^\$|\$$/g, '').trim();
        body = saRes.rest;
      } else {
        const mcRes = extractFourChoices(body, 'choice');
        if (mcRes) {
          part = 1;
          options = mcRes.options;
          body = mcRes.rest;
        }
      }
    }

    // 3. Bung macro chứa tikzpicture (VD: \hinhhop) rồi tách các khối TikZ khỏi đề bài
    const expandedBody = expandTikzMacrosInBody(body, tikzMacros);
    const { cleaned, blocks } = extractTikzBlocks(expandedBody, qId);
    totalTikz += blocks.length;

    const baseQ: Question = {
      id: qId,
      index: seq,
      part,
      stem: expandVnMacros(cleaned),
      options,
      shortAnswer,
      solution,
      tikzBlocks: blocks.length > 0 ? blocks : undefined,
      optionCols: 'auto',
    };

    const autoClass = exIdClass ?? classifyQuestion(baseQ);
    questions.push({
      ...baseQ,
      grade: autoClass.grade,
      topicId: autoClass.topicId,
      level: autoClass.level,
    });
  }

  return { preamble, questions, tikzCount: totalTikz };
}
