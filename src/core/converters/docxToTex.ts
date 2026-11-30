import JSZip from 'jszip';
import type { Question } from '../types';

const UNICODE_TO_LATEX: Record<string, string> = {
  '≤': '\\le ',
  '≥': '\\ge ',
  '≠': '\\ne ',
  '≈': '\\approx ',
  '∞': '\\infty ',
  '±': '\\pm ',
  '∓': '\\mp ',
  '×': '\\times ',
  '·': '\\cdot ',
  '÷': '\\div ',
  '∈': '\\in ',
  '∉': '\\notin ',
  '⊂': '\\subset ',
  '⊆': '\\subseteq ',
  '∪': '\\cup ',
  '∩': '\\cap ',
  '∅': '\\emptyset ',
  '∀': '\\forall ',
  '∃': '\\exists ',
  '⇒': '\\Rightarrow ',
  '⇔': '\\Leftrightarrow ',
  '→': '\\to ',
  '⊥': '\\perp ',
  '∥': '\\parallel ',
  '∠': '\\widehat{}',
  '°': '^\\circ ',
  'π': '\\pi ',
  'α': '\\alpha ',
  'β': '\\beta ',
  'γ': '\\gamma ',
  'Δ': '\\Delta ',
  'δ': '\\delta ',
  'θ': '\\theta ',
  'λ': '\\lambda ',
  'μ': '\\mu ',
  'σ': '\\sigma ',
  'φ': '\\varphi ',
  'ω': '\\omega ',
  'ℝ': '\\mathbb{R}',
  'ℤ': '\\mathbb{Z}',
  'ℕ': '\\mathbb{N}',
  'ℚ': '\\mathbb{Q}',
  '−': '-',
};

function mapMathChars(s: string): string {
  let out = '';
  for (const ch of s) {
    out += UNICODE_TO_LATEX[ch] ?? ch;
  }
  return out;
}

function getChildByLocalName(el: Element, localName: string): Element | null {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].localName === localName) return el.children[i];
  }
  return null;
}

function getChildrenByLocalName(el: Element, localName: string): Element[] {
  const res: Element[] = [];
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].localName === localName) res.push(el.children[i]);
  }
  return res;
}

/**
 * Đệ quy chuyển đổi cây XML Word Equation (OMML <m:oMath>) sang LaTeX chuẩn
 */
function ommlNodeToLatex(node: Element): string {
  const name = node.localName;

  if (name === 't') {
    return mapMathChars(node.textContent || '');
  }

  if (name === 'r') {
    let out = '';
    for (let i = 0; i < node.children.length; i++) {
      if (node.children[i].localName === 't') {
        out += mapMathChars(node.children[i].textContent || '');
      }
    }
    return out;
  }

  if (name === 'f') {
    const num = getChildByLocalName(node, 'num');
    const den = getChildByLocalName(node, 'den');
    return `\\dfrac{${num ? ommlChildrenToLatex(num) : ''}}{${
      den ? ommlChildrenToLatex(den) : ''
    }}`;
  }

  if (name === 'rad') {
    const deg = getChildByLocalName(node, 'deg');
    const e = getChildByLocalName(node, 'e');
    const degTxt = deg ? ommlChildrenToLatex(deg).trim() : '';
    const eTxt = e ? ommlChildrenToLatex(e) : '';
    return degTxt ? `\\sqrt[${degTxt}]{${eTxt}}` : `\\sqrt{${eTxt}}`;
  }

  if (name === 'sSup') {
    const e = getChildByLocalName(node, 'e');
    const sup = getChildByLocalName(node, 'sup');
    return `{${e ? ommlChildrenToLatex(e) : ''}}^{${sup ? ommlChildrenToLatex(sup) : ''}}`;
  }

  if (name === 'sSub') {
    const e = getChildByLocalName(node, 'e');
    const sub = getChildByLocalName(node, 'sub');
    return `{${e ? ommlChildrenToLatex(e) : ''}}_{${sub ? ommlChildrenToLatex(sub) : ''}}`;
  }

  if (name === 'sSubSup') {
    const e = getChildByLocalName(node, 'e');
    const sub = getChildByLocalName(node, 'sub');
    const sup = getChildByLocalName(node, 'sup');
    return `{${e ? ommlChildrenToLatex(e) : ''}}_{${
      sub ? ommlChildrenToLatex(sub) : ''
    }}^{${sup ? ommlChildrenToLatex(sup) : ''}}`;
  }

  if (name === 'nary') {
    const pr = getChildByLocalName(node, 'naryPr');
    const chrEl = pr ? getChildByLocalName(pr, 'chr') : null;
    const chr = chrEl?.getAttribute('m:val') || chrEl?.getAttribute('val') || '∫';
    const op =
      chr === '∑' ? '\\sum' : chr === '∏' ? '\\prod' : '\\int';
    const sub = getChildByLocalName(node, 'sub');
    const sup = getChildByLocalName(node, 'sup');
    const e = getChildByLocalName(node, 'e');
    const subTxt = sub ? ommlChildrenToLatex(sub).trim() : '';
    const supTxt = sup ? ommlChildrenToLatex(sup).trim() : '';
    return `${op}${subTxt ? `_{${subTxt}}` : ''}${supTxt ? `^{${supTxt}}` : ''}{${
      e ? ommlChildrenToLatex(e) : ''
    }}`;
  }

  if (name === 'd') {
    const pr = getChildByLocalName(node, 'dPr');
    const beg = pr
      ? getChildByLocalName(pr, 'begChr')?.getAttribute('m:val') ??
        getChildByLocalName(pr, 'begChr')?.getAttribute('val') ??
        '('
      : '(';
    const end = pr
      ? getChildByLocalName(pr, 'endChr')?.getAttribute('m:val') ??
        getChildByLocalName(pr, 'endChr')?.getAttribute('val') ??
        ')'
      : ')';
    const leftDelim = beg === '{' ? '\\{' : beg || '.';
    const rightDelim = end === '}' ? '\\}' : end || '.';
    const es = getChildrenByLocalName(node, 'e').map((e) => ommlChildrenToLatex(e));
    return `\\left${leftDelim}${es.join(', ')}\\right${rightDelim}`;
  }

  if (name === 'bar') {
    const e = getChildByLocalName(node, 'e');
    return `\\overline{${e ? ommlChildrenToLatex(e) : ''}}`;
  }

  if (name === 'acc') {
    const pr = getChildByLocalName(node, 'accPr');
    const chr =
      pr &&
      (getChildByLocalName(pr, 'chr')?.getAttribute('m:val') ||
        getChildByLocalName(pr, 'chr')?.getAttribute('val'));
    const e = getChildByLocalName(node, 'e');
    const inner = e ? ommlChildrenToLatex(e) : '';
    if (chr === '⃗' || chr === '→') return `\\overrightarrow{${inner}}`;
    return `\\widehat{${inner}}`;
  }

  if (name === 'limLow') {
    const e = getChildByLocalName(node, 'e');
    const lim = getChildByLocalName(node, 'lim');
    return `\\${(e ? ommlChildrenToLatex(e) : 'lim').trim()}_{${
      lim ? ommlChildrenToLatex(lim) : ''
    }}`;
  }

  if (name === 'm') {
    const mrs = getChildrenByLocalName(node, 'mr');
    const rows = mrs.map((mr) =>
      getChildrenByLocalName(mr, 'e')
        .map((cell) => ommlChildrenToLatex(cell))
        .join(' & ')
    );
    return `\\begin{matrix}${rows.join(' \\\\ ')}\\end{matrix}`;
  }

  return ommlChildrenToLatex(node);
}

function ommlChildrenToLatex(el: Element): string {
  let out = '';
  for (let i = 0; i < el.children.length; i++) {
    const child = el.children[i];
    if (child.localName.endsWith('Pr')) continue;
    out += ommlNodeToLatex(child);
  }
  return out;
}

/**
 * Đọc file .docx trực tiếp trên trình duyệt, chuyển Word Equation (OMML) sang $...$
 * và nhận diện đáp án đúng qua gạch chân / tô đỏ / dấu *
 */
export async function extractTextWithLatexFromDocx(file: File): Promise<{
  plainText: string;
  equationCount: number;
}> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) {
    throw new Error('Không tìm thấy word/document.xml trong file .docx');
  }

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(docXml, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'p'
  );

  let equationCount = 0;
  const lines: string[] = [];

  for (const p of paragraphs) {
    let line = '';
    for (let i = 0; i < p.children.length; i++) {
      const child = p.children[i];
      if (child.localName === 'oMath' || child.localName === 'oMathPara') {
        const latex = ommlChildrenToLatex(child).trim();
        if (latex) {
          equationCount++;
          line += `$${latex}$`;
        }
      } else if (child.localName === 'r') {
        const rPr = getChildByLocalName(child, 'rPr');
        const hasUnderline = Boolean(rPr && getChildByLocalName(rPr, 'u'));
        const colorEl = rPr ? getChildByLocalName(rPr, 'color') : null;
        const colorVal = (
          colorEl?.getAttribute('w:val') ||
          colorEl?.getAttribute('val') ||
          ''
        ).toUpperCase();
        const isRed =
          colorVal === 'FF0000' ||
          colorVal === 'C00000' ||
          colorVal === 'E00000' ||
          colorVal === 'DC2626';

        let runText = '';
        for (let j = 0; j < child.children.length; j++) {
          const rc = child.children[j];
          if (rc.localName === 't') runText += rc.textContent || '';
          else if (rc.localName === 'tab') runText += ' ';
          else if (rc.localName === 'br') runText += '\n';
        }
        // Đánh dấu * nếu giáo viên tô đỏ hoặc gạch chân ký tự A. B. C. D.
        if ((hasUnderline || isRed) && /^\s*[A-D]\s*[.)]/.test(runText)) {
          line += `*${runText.trimStart()}`;
        } else {
          line += runText;
        }
      }
    }
    const trimmed = line.trim();
    if (trimmed) lines.push(trimmed);
  }

  return { plainText: lines.join('\n'), equationCount };
}

/**
 * Chuyển văn bản thường (đáp án đánh dấu *, Đúng/Sai (Đ)/(S), Trả lời ngắn Đáp án:) sang chuẩn ex_test
 */
export function plainTextToExTest(input: string): {
  tex: string;
  questionCount: number;
} {
  const normalized = input.replace(/\r\n/g, '\n').trim();
  if (!normalized) return { tex: '', questionCount: 0 };

  // Tách từng câu theo "Câu 1:" / "Câu 1." / "Bài 1."
  const blocks = normalized
    .split(/(?=^(?:Câu|Bài)\s+\d+\s*[:.)])/im)
    .map((b) => b.trim())
    .filter(Boolean);

  const exBlocks: string[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.replace(/^(?:Câu|Bài)\s+\d+\s*[:.)]\s*/i, '').trim();
    if (!block) continue;

    // Tách Lời giải nếu có
    let mainPart = block;
    let solution = '';
    const solMatch = block.match(/(?:^|\n)\s*(?:Lời giải|Hướng dẫn giải|HDG)\s*[:.]?\s*([\s\S]*)$/i);
    if (solMatch && solMatch.index !== undefined) {
      mainPart = block.slice(0, solMatch.index).trim();
      solution = solMatch[1].trim();
    }

    // Kiểm tra Phần II (Đúng/Sai: a) ... b) ... c) ... d) ...)
    const tfMatches = [...mainPart.matchAll(/(?:^|\n)\s*(\*?[a-d])\)\s*([^\n]+)/gi)];
    if (tfMatches.length >= 2) {
      const firstIdx = tfMatches[0].index ?? mainPart.length;
      const stem = mainPart.slice(0, firstIdx).trim();
      const opts = tfMatches.slice(0, 4).map((m) => {
        const lbl = m[1];
        let txt = m[2].trim();
        const isTrue =
          lbl.startsWith('*') || /\((?:Đ|Đúng|True)\)\s*$/i.test(txt);
        txt = txt.replace(/\((?:Đ|S|Đúng|Sai|True|False)\)\s*$/i, '').trim();
        return `{${isTrue ? '\\True ' : ''}${txt}}`;
      });
      while (opts.length < 4) opts.push('{}');
      exBlocks.push(
        `\\begin{ex}\n${stem}\n\\choiceTF\n${opts.join('\n')}${
          solution ? `\n\\loigiai{\n${solution}\n}` : ''
        }\n\\end{ex}`
      );
      continue;
    }

    // Kiểm tra Phần I (Trắc nghiệm A. B. C. D.)
    const mcMatches = [
      ...mainPart.matchAll(/(?:^|\n|\s{2,})(\*?[A-D])[.)]\s*([\s\S]*?)(?=(?:^|\n|\s{2,})\*?[A-D][.)]\s|$)/gm),
    ];
    if (mcMatches.length >= 2) {
      const firstIdx = mcMatches[0].index ?? mainPart.length;
      const stem = mainPart.slice(0, firstIdx).trim();
      const opts = mcMatches.slice(0, 4).map((m) => {
        const isTrue = m[1].startsWith('*');
        const txt = m[2].trim();
        return `{${isTrue ? '\\True ' : ''}${txt}}`;
      });
      while (opts.length < 4) opts.push('{}');
      exBlocks.push(
        `\\begin{ex}\n${stem}\n\\choice\n${opts.join('\n')}${
          solution ? `\n\\loigiai{\n${solution}\n}` : ''
        }\n\\end{ex}`
      );
      continue;
    }

    // Kiểm tra Phần III (Trả lời ngắn: Đáp án: ...)
    const saMatch = mainPart.match(/(?:^|\n)\s*(?:Đáp án|ĐS|KQ)\s*[:.]\s*([^\n]+)/i);
    if (saMatch && saMatch.index !== undefined) {
      const stem = mainPart.slice(0, saMatch.index).trim();
      const ans = saMatch[1].trim();
      exBlocks.push(
        `\\begin{ex}\n${stem}\n\\shortans{${ans}}${
          solution ? `\n\\loigiai{\n${solution}\n}` : ''
        }\n\\end{ex}`
      );
      continue;
    }

    // Mặc định đưa vào ex (trả lời ngắn / tự luận)
    exBlocks.push(
      `\\begin{ex}\n${mainPart}${
        solution ? `\n\\loigiai{\n${solution}\n}` : ''
      }\n\\end{ex}`
    );
  }

  return {
    tex: exBlocks.join('\n\n'),
    questionCount: exBlocks.length,
  };
}

export interface ExamLintIssue {
  questionIndex: number;
  severity: 'error' | 'warn';
  message: string;
}

/**
 * Trình soát lỗi đề tự động (Exam Linter) tương tự S.Tex
 */
export function lintQuestions(questions: Question[]): ExamLintIssue[] {
  const issues: ExamLintIssue[] = [];
  for (const q of questions) {
    if (!q.stem.trim()) {
      issues.push({
        questionIndex: q.index,
        severity: 'error',
        message: 'Đề bài đang bị trống.',
      });
    }
    if (q.part === 1) {
      const opts = q.options || [];
      if (opts.length < 4) {
        issues.push({
          questionIndex: q.index,
          severity: 'error',
          message: `Phần I mới có ${opts.length}/4 phương án.`,
        });
      }
      const trueCnt = opts.filter((o) => o.isCorrect).length;
      if (trueCnt === 0) {
        issues.push({
          questionIndex: q.index,
          severity: 'error',
          message: 'Thiếu đáp án đúng (\\True).',
        });
      } else if (trueCnt > 1) {
        issues.push({
          questionIndex: q.index,
          severity: 'warn',
          message: `Có ${trueCnt} phương án gắn \\True (nên chỉ có 1).`,
        });
      }
    } else if (q.part === 2) {
      const opts = q.options || [];
      if (opts.length < 4) {
        issues.push({
          questionIndex: q.index,
          severity: 'error',
          message: `Phần II Đúng/Sai mới có ${opts.length}/4 ý.`,
        });
      }
    } else if (q.part === 3) {
      if (!q.shortAnswer?.trim()) {
        issues.push({
          questionIndex: q.index,
          severity: 'error',
          message: 'Phần III thiếu đáp án \\shortans{...}.',
        });
      }
    }
    if (q.tikzBlocks?.some((b) => b.status === 'error')) {
      issues.push({
        questionIndex: q.index,
        severity: 'error',
        message: 'Có hình vẽ TikZ bị lỗi biên dịch.',
      });
    }
    if (!q.solution?.trim()) {
      issues.push({
        questionIndex: q.index,
        severity: 'warn',
        message: 'Chưa có lời giải chi tiết (\\loigiai).',
      });
    }
  }
  return issues;
}
