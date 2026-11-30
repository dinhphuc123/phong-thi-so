import React, { useEffect, useMemo, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import type { TikzBlock } from '../types';

interface MathTextProps {
  text: string;
  tikzBlocks?: TikzBlock[];
  className?: string;
  onSelectTikz?: (block: TikzBlock) => void;
  onQuickCompileTikz?: (block: TikzBlock) => void;
  autoRenderTikz?: boolean;
}

const TikzSlot: React.FC<{
  block: TikzBlock;
  onSelectTikz?: (block: TikzBlock) => void;
  onQuickCompileTikz?: (block: TikzBlock) => void;
  autoRenderTikz?: boolean;
}> = ({ block, onSelectTikz, onQuickCompileTikz, autoRenderTikz }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (!autoRenderTikz || !onQuickCompileTikz) return;
    if (block.status !== 'pending' || block.svgInline || block.svgUrl) return;
    if (triggeredRef.current) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !triggeredRef.current) {
          triggeredRef.current = true;
          obs.disconnect();
          onQuickCompileTikz(block);
        }
      },
      { rootMargin: '120px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [autoRenderTikz, block, onQuickCompileTikz]);

  return (
    <div
      ref={ref}
      className={`tikz-box tikz-${block.status}`}
      onClick={() => onSelectTikz?.(block)}
      title="Bấm để xem hoặc sửa mã TikZ"
    >
      {block.svgInline ? (
        <div
          className="tikz-svg"
          dangerouslySetInnerHTML={{ __html: block.svgInline }}
        />
      ) : block.svgUrl ? (
        <img src={block.svgUrl} alt={block.id} className="tikz-img" />
      ) : (
        <div className="tikz-placeholder">
          {block.status === 'compiling' ? (
            <span>⏳ Đang dựng hình TikZ...</span>
          ) : block.status === 'error' ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span>⚠️ Lỗi dựng hình</span>
              {onQuickCompileTikz && (
                <button
                  type="button"
                  className="btn secondary"
                  style={{ padding: '0.22rem 0.6rem', fontSize: '0.78rem' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickCompileTikz(block);
                  }}
                >
                  🔄 Thử lại
                </button>
              )}
              <span style={{ fontSize: '0.76rem', opacity: 0.75 }}>(Bấm để sửa mã)</span>
            </div>
          ) : onQuickCompileTikz ? (
            <button
              type="button"
              className="btn secondary"
              style={{ padding: '0.32rem 0.85rem', fontSize: '0.84rem' }}
              onClick={(e) => {
                e.stopPropagation();
                onQuickCompileTikz(block);
              }}
              title="Biên dịch hình vẽ TikZ ngay lập tức (tự lưu cache IndexedDB)"
            >
              🖼 Dựng hình
            </button>
          ) : (
            <span>📐 Hình TikZ (Chưa biên dịch)</span>
          )}
        </div>
      )}
    </div>
  );
};

type Segment =
  | { type: 'text'; value: string }
  | { type: 'math'; value: string; display: boolean }
  | { type: 'tikz'; id: string }
  | { type: 'tabular'; body: string };

const TOKEN_RE =
  /(\\begin\{tabular\}\{[^}]*\}[\s\S]*?\\end\{tabular\}|\[\[TIKZ:[^\]]+\]\]|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$]+?\$)/g;

function tokenize(input: string): Segment[] {
  const parts: Segment[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((m = TOKEN_RE.exec(input)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ type: 'text', value: input.slice(lastIndex, m.index) });
    }
    const tok = m[0];
    if (tok.startsWith('\\begin{tabular}')) {
      const inner = tok
        .replace(/^\\begin\{tabular\}\{[^}]*\}/, '')
        .replace(/\\end\{tabular\}$/, '');
      parts.push({ type: 'tabular', body: inner });
    } else if (tok.startsWith('[[TIKZ:')) {
      parts.push({ type: 'tikz', id: tok.slice(7, -2) });
    } else if (tok.startsWith('$$') && tok.endsWith('$$')) {
      parts.push({ type: 'math', value: tok.slice(2, -2), display: true });
    } else if (tok.startsWith('\\[') && tok.endsWith('\\]')) {
      parts.push({ type: 'math', value: tok.slice(2, -2), display: true });
    } else if (tok.startsWith('\\(') && tok.endsWith('\\)')) {
      parts.push({ type: 'math', value: tok.slice(2, -2), display: false });
    } else if (tok.startsWith('$') && tok.endsWith('$')) {
      parts.push({ type: 'math', value: tok.slice(1, -1), display: false });
    }
    lastIndex = TOKEN_RE.lastIndex;
  }

  if (lastIndex < input.length) {
    parts.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return parts;
}

export const MathText: React.FC<MathTextProps> = ({
  text,
  tikzBlocks,
  className,
  onSelectTikz,
  onQuickCompileTikz,
  autoRenderTikz,
}) => {
  const segments = useMemo(() => tokenize(text || ''), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          const cleanText = seg.value
            .replace(/\\\\(?:\s*\[[^\]]*\])?/g, '\n')
            .replace(/\s--\s/g, ' – ')
            .replace(/\\(quad|qquad|hfill|centering|noindent)\b/g, '')
            .replace(/\\(?:textit|emph)\{([^}]*)\}/g, '$1')
            .replace(/\\textbf\{([^}]*)\}/g, '$1')
            .replace(/^\s*\{\s*/g, '')
            .replace(/^\s*[{}]+\s*$/gm, '');
          return (
            <React.Fragment key={idx}>
              {cleanText.split('\n').map((line, li) => (
                <React.Fragment key={li}>
                  {li > 0 && <br />}
                  {line}
                </React.Fragment>
              ))}
            </React.Fragment>
          );
        }

        if (seg.type === 'math') {
          let html = '';
          try {
            html = katex.renderToString(seg.value, {
              displayMode: seg.display,
              throwOnError: false,
              strict: false,
              macros: {
                '\\vv': '\\overrightarrow',
              },
            });
          } catch {
            html = seg.value;
          }
          return (
            <span
              key={idx}
              className={seg.display ? 'math-display' : 'math-inline'}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        if (seg.type === 'tabular') {
          const rows = seg.body
            .replace(/\\(hline|toprule|midrule|bottomrule)\b/g, '')
            .replace(/\\cline\{[^}]*\}/g, '')
            .split(/\\\\(?:\s*\[[^\]]*\])?/)
            .map((r) => r.trim())
            .filter(Boolean)
            .map((r) => r.split('&').map((c) => c.trim()));
          return (
            <div key={idx} className="latex-table-wrap">
              <table className="latex-table">
                <tbody>
                  {rows.map((cells, ri) => (
                    <tr key={ri}>
                      {cells.map((cell, ci) => {
                        const mc = cell.match(
                          /^\\multicolumn\{(\d+)\}\{[^}]*\}\{([\s\S]*)\}$/
                        );
                        if (mc) {
                          return (
                            <td key={ci} colSpan={Number(mc[1])}>
                              <MathText text={mc[2]} />
                            </td>
                          );
                        }
                        return (
                          <td key={ci}>
                            <MathText text={cell} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        // TikZ block
        const block = tikzBlocks?.find((b) => b.id === seg.id);
        if (!block) return null;

        return (
          <TikzSlot
            key={idx}
            block={block}
            onSelectTikz={onSelectTikz}
            onQuickCompileTikz={onQuickCompileTikz}
            autoRenderTikz={autoRenderTikz}
          />
        );
      })}
    </span>
  );
};
