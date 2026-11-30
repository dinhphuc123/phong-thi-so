/**
 * Bộ dựng nhanh Bảng biến thiên (\tkzTabInit / \tkzTabLine / \tkzTabVar) -> SVG thuần
 * Chạy 0ms ngay trên trình duyệt (không cần server, không cần WASM), hoạt động 100% trên Vercel & Mobile.
 */
function readBraceGroup(src: string, start: number): { text: string; end: number } | null {
  let i = start;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (src[i] !== '{') return null;
  let depth = 0;
  const from = i + 1;
  for (; i < src.length; i++) {
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return { text: src.slice(from, i), end: i + 1 };
    }
  }
  return null;
}

function cleanMathLabel(s: string): string {
  return s
    .replace(/\$/g, '')
    .replace(/\\infty/g, '∞')
    .replace(/\\pi/g, 'π')
    .replace(/\\dfrac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\sqrt\{([^}]+)\}/g, '√$1')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/[{}]/g, '')
    .trim();
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderTkzTabToSvg(rawCode: string): string | null {
  const initIdx = rawCode.indexOf('\\tkzTabInit');
  if (initIdx === -1) return null;

  let pos = initIdx + '\\tkzTabInit'.length;
  while (pos < rawCode.length && /\s/.test(rawCode[pos])) pos++;
  if (rawCode[pos] === '[') {
    const close = rawCode.indexOf(']', pos);
    if (close !== -1) pos = close + 1;
  }

  const rowsGrp = readBraceGroup(rawCode, pos);
  if (!rowsGrp) return null;
  const xGrp = readBraceGroup(rawCode, rowsGrp.end);
  if (!xGrp) return null;

  const rowHeaders = rowsGrp.text
    .split(',')
    .map((r) => cleanMathLabel(r.split('/')[0] || ''))
    .filter(Boolean);
  const xVals = xGrp.text.split(',').map((v) => cleanMathLabel(v));
  if (xVals.length < 2) return null;

  // Parse \tkzTabLine{...}
  let lineTokens: string[] = [];
  const lineIdx = rawCode.indexOf('\\tkzTabLine');
  if (lineIdx !== -1) {
    const lg = readBraceGroup(rawCode, lineIdx + '\\tkzTabLine'.length);
    if (lg) lineTokens = lg.text.split(',').map((t) => t.trim());
  }

  // Parse \tkzTabVar{...}
  interface VarNode {
    leftPos: 'top' | 'bot';
    rightPos: 'top' | 'bot';
    isDouble: boolean;
    leftVal: string;
    rightVal: string;
  }
  const varNodes: VarNode[] = [];
  const varIdx = rawCode.indexOf('\\tkzTabVar');
  if (varIdx !== -1) {
    const vg = readBraceGroup(rawCode, varIdx + '\\tkzTabVar'.length);
    if (vg) {
      for (const item of vg.text.split(',')) {
        const parts = item.split('/').map((p) => p.trim());
        const spec = parts[0] || '';
        const isDouble = /D/i.test(spec);
        const leftPos: 'top' | 'bot' = spec.startsWith('+') ? 'top' : 'bot';
        const rightPos: 'top' | 'bot' = isDouble
          ? spec.endsWith('+')
            ? 'top'
            : 'bot'
          : leftPos;
        varNodes.push({
          leftPos,
          rightPos,
          isDouble,
          leftVal: cleanMathLabel(parts[1] || ''),
          rightVal: cleanMathLabel(parts[2] || parts[1] || ''),
        });
      }
    }
  }

  const leftW = 68;
  const colW = 110;
  const totalW = leftW + (xVals.length - 1) * colW + 44;
  const hX = 38;
  const hYp = 38;
  const hY = varNodes.length > 0 ? 110 : 0;
  const totalH = hX + hYp + hY;

  const xCoord = (i: number) => leftW + 22 + i * colW;
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" style="max-width:100%;max-height:240px;width:auto;height:auto;display:block;margin:0 auto;background:#fff;border-radius:6px;font-family:'Times New Roman',serif;">`
  );
  parts.push(
    `<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#1e293b"/></marker></defs>`
  );
  // Outer border & horizontal lines
  parts.push(
    `<rect x="1" y="1" width="${totalW - 2}" height="${totalH - 2}" fill="#fff" stroke="#334155" stroke-width="1.4"/>`
  );
  parts.push(
    `<line x1="${leftW}" y1="1" x2="${leftW}" y2="${totalH - 1}" stroke="#334155" stroke-width="1.2"/>`
  );
  parts.push(
    `<line x1="1" y1="${hX}" x2="${totalW - 1}" y2="${hX}" stroke="#334155" stroke-width="1.2"/>`
  );
  if (hY > 0) {
    parts.push(
      `<line x1="1" y1="${hX + hYp}" x2="${totalW - 1}" y2="${hX + hYp}" stroke="#334155" stroke-width="1.2"/>`
    );
  }

  // Row labels
  parts.push(
    `<text x="${leftW / 2}" y="${hX / 2 + 5}" text-anchor="middle" font-size="15" font-style="italic" fill="#0f172a">${escapeXml(
      rowHeaders[0] || 'x'
    )}</text>`
  );
  parts.push(
    `<text x="${leftW / 2}" y="${hX + hYp / 2 + 5}" text-anchor="middle" font-size="15" font-style="italic" fill="#0f172a">${escapeXml(
      rowHeaders[1] || "y'"
    )}</text>`
  );
  if (hY > 0) {
    parts.push(
      `<text x="${leftW / 2}" y="${hX + hYp + hY / 2 + 5}" text-anchor="middle" font-size="15" font-style="italic" fill="#0f172a">${escapeXml(
        rowHeaders[2] || 'y'
      )}</text>`
    );
  }

  // X values
  xVals.forEach((v, i) => {
    parts.push(
      `<text x="${xCoord(i)}" y="${hX / 2 + 5}" text-anchor="middle" font-size="15" fill="#0f172a">${escapeXml(
        v
      )}</text>`
    );
  });

  // y' line signs & 0 / d
  for (let i = 0; i < xVals.length; i++) {
    const cx = xCoord(i);
    const tokAtNode = lineTokens[i * 2] || '';
    if (tokAtNode === 'd') {
      parts.push(
        `<line x1="${cx - 2}" y1="${hX}" x2="${cx - 2}" y2="${totalH}" stroke="#334155" stroke-width="1.2"/>`
      );
      parts.push(
        `<line x1="${cx + 2}" y1="${hX}" x2="${cx + 2}" y2="${totalH}" stroke="#334155" stroke-width="1.2"/>`
      );
    } else if (tokAtNode === 'z' || tokAtNode === '0') {
      parts.push(
        `<text x="${cx}" y="${hX + hYp / 2 + 5}" text-anchor="middle" font-size="15" fill="#0f172a">0</text>`
      );
    }
    if (i < xVals.length - 1) {
      const sign = lineTokens[i * 2 + 1] || '';
      if (sign === '+' || sign === '-') {
        const midX = (xCoord(i) + xCoord(i + 1)) / 2;
        parts.push(
          `<text x="${midX}" y="${hX + hYp / 2 + 5}" text-anchor="middle" font-size="17" font-weight="700" fill="#0f172a">${sign}</text>`
        );
      }
    }
  }

  // y variation nodes & arrows
  if (hY > 0 && varNodes.length > 0) {
    const yTop = hX + hYp + 24;
    const yBot = totalH - 16;
    const getY = (p: 'top' | 'bot') => (p === 'top' ? yTop : yBot);

    varNodes.forEach((n, i) => {
      const cx = xCoord(i);
      if (n.isDouble) {
        parts.push(
          `<text x="${cx - 12}" y="${getY(n.leftPos)}" text-anchor="end" font-size="14" fill="#0f172a">${escapeXml(
            n.leftVal
          )}</text>`
        );
        parts.push(
          `<text x="${cx + 12}" y="${getY(n.rightPos)}" text-anchor="start" font-size="14" fill="#0f172a">${escapeXml(
            n.rightVal
          )}</text>`
        );
      } else {
        parts.push(
          `<text x="${cx}" y="${getY(n.leftPos)}" text-anchor="middle" font-size="14" fill="#0f172a">${escapeXml(
            n.leftVal
          )}</text>`
        );
      }

      if (i < varNodes.length - 1) {
        const next = varNodes[i + 1];
        const startPos = n.isDouble ? n.rightPos : n.leftPos;
        const endPos = next.leftPos;
        const x1 = xCoord(i) + (n.isDouble ? 28 : 20);
        const y1 = getY(startPos) + (startPos === 'top' ? 6 : -10);
        const x2 = xCoord(i + 1) - (next.isDouble ? 28 : 20);
        const y2 = getY(endPos) + (endPos === 'top' ? 6 : -10);
        parts.push(
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1e293b" stroke-width="1.3" marker-end="url(#arr)"/>`
        );
      }
    });
  }

  parts.push('</svg>');
  return parts.join('');
}
