import type { Question } from '../types';

/**
 * Xuất danh sách câu hỏi đã chọn (Giỏ đề) thành file .tex chuẩn ex_test
 */
export function exportQuestionsToTex(
  questions: Question[],
  preamble = '',
  title = 'ĐỀ THI TỔNG HỢP - ELN STUDIO V6 PRO'
): string {
  const header = [
    '\\documentclass[12pt,a4paper]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[vietnamese]{babel}',
    '\\usepackage{amsmath,amssymb,tikz,pgfplots}',
    '\\usepackage[dethi]{ex_test}',
    preamble.trim(),
    '\\begin{document}',
    `\\begin{center}\\textbf{\\Large ${title}}\\end{center}`,
    '',
  ]
    .filter(Boolean)
    .join('\n');

  const body = questions
    .map((q) => {
      let stem = q.stem;
      if (q.tikzBlocks?.length) {
        for (const blk of q.tikzBlocks) {
          stem = stem.replace(`[[TIKZ:${blk.id}]]`, blk.rawCode);
        }
      }

      let choiceBlock = '';
      if (q.part === 1 && q.options) {
        choiceBlock =
          '\\choice\n' +
          q.options
            .map((o) => `{${o.isCorrect ? '\\True ' : ''}${o.content}}`)
            .join('\n');
      } else if (q.part === 2 && q.options) {
        choiceBlock =
          '\\choiceTF\n' +
          q.options
            .map((o) => `{${o.isCorrect ? '\\True ' : ''}${o.content}}`)
            .join('\n');
      } else if (q.part === 3) {
        choiceBlock = `\\shortans{${q.shortAnswer ?? ''}}`;
      }

      const solBlock = q.solution ? `\\loigiai{\n${q.solution}\n}` : '';

      return [
        `% Câu ${q.index} (Phần ${q.part})`,
        '\\begin{ex}',
        stem,
        choiceBlock,
        solBlock,
        '\\end{ex}',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  return `${header}\n${body}\n\n\\end{document}\n`;
}

export function downloadTextFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
