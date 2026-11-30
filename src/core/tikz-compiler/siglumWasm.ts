/**
 * Lõi biên dịch LaTeX/TikZ 100% trên trình duyệt bằng Siglum WASM (TeX Live 2026 pdfLaTeX) + pdf.js
 * - Tự động tải gói thiếu (tikz, tkz-tab, pgfplots, tkz-euclide...) từ CTAN và lưu cache trình duyệt.
 * - Lazy-import nên KHÔNG làm nặng gói JS khởi chạy cho học sinh trên 4G.
 */

type SiglumInstance = {
  compile: (
    source: string,
    options?: Record<string, unknown>
  ) => Promise<{ success: boolean; pdf?: Uint8Array; log?: string; error?: string }>;
};

let compilerPromise: Promise<SiglumInstance> | null = null;
let compileQueue: Promise<unknown> = Promise.resolve();

async function getSiglumCompiler(): Promise<SiglumInstance> {
  if (!compilerPromise) {
    compilerPromise = (async () => {
      const siglumUrl = 'https://esm.sh/@siglum/engine@0.2.2';
      const { SiglumCompiler } = await import(/* @vite-ignore */ siglumUrl);
      return new SiglumCompiler({
        enableCtan: true,
        enableLazyFS: true,
        enableDocCache: true,
      }) as unknown as SiglumInstance;
    })();
  }
  return compilerPromise;
}

function buildStandaloneTex(code: string, userPreamble: string): string {
  const pkgs = [
    '\\documentclass[tikz,border=4pt]{standalone}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[T5]{fontenc}',
    '\\usepackage{amsmath,amssymb}',
    '\\usepackage{tikz}',
    '\\usetikzlibrary{calc,angles,quotes,intersections,patterns,arrows.meta}',
  ];
  const combined = `${userPreamble}\n${code}`;
  if (/\\tkzTab|tkz-tab/.test(combined)) {
    pkgs.push('\\usepackage{tkz-tab}');
  }
  if (/\\tkzDef|\\tkzDraw|\\tkzMark|tkz-euclide/.test(combined)) {
    pkgs.push('\\usepackage{tkz-euclide}');
  }
  if (/\\begin\{axis\}|pgfplots/.test(combined)) {
    pkgs.push('\\usepackage{pgfplots}\\pgfplotsset{compat=1.18}');
  }
  if (userPreamble.trim()) {
    pkgs.push(userPreamble.trim());
  }
  return [...pkgs, '\\begin{document}', code.trim(), '\\end{document}'].join('\n');
}

async function pdfBytesToPngImgHtml(pdfBytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // Dùng worker CDN khớp phiên bản để không cần copy file worker thủ công trên Vercel
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }
  const loadingTask = pdfjs.getDocument({ data: pdfBytes });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);
  const scale = 2.2;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const dataUrl = canvas.toDataURL('image/png');
  return `<img src="${dataUrl}" alt="TikZ" style="max-width:100%;height:auto;border-radius:6px;background:#fff;padding:4px;" />`;
}

/**
 * Biên dịch 1 khối TikZ bằng Siglum WASM (xếp hàng tuần tự để tránh tranh chấp Worker)
 */
export function compileTikzWithSiglumWasm(
  rawCode: string,
  preamble = '',
  timeoutMs = 25000
): Promise<{ ok: boolean; svg?: string; error?: string }> {
  const run = async (): Promise<{ ok: boolean; svg?: string; error?: string }> => {
    let tid: number | undefined;
    try {
      const work = (async () => {
        const compiler = await getSiglumCompiler();
        const fullTex = buildStandaloneTex(rawCode, preamble);
        const res = await compiler.compile(fullTex);
        if (!res.success || !res.pdf || res.pdf.length === 0) {
          const tailLog = res.log ? res.log.slice(-600) : '';
          return {
            ok: false,
            error: res.error || tailLog || 'Siglum WASM không tạo được PDF.',
          };
        }
        const imgHtml = await pdfBytesToPngImgHtml(res.pdf);
        return { ok: true, svg: imgHtml };
      })();

      const timeout = new Promise<{ ok: boolean; error: string }>((resolve) => {
        tid = window.setTimeout(() => {
          // Reset worker nếu bị treo để các hình tiếp theo không bị kẹt theo
          compilerPromise = null;
          resolve({
            ok: false,
            error: 'Quá thời gian dựng hình (25s). Bấm "Thử lại" để dựng lại.',
          });
        }, timeoutMs);
      });

      return await Promise.race([work, timeout]);
    } catch (err) {
      return {
        ok: false,
        error: `Lỗi Siglum WASM: ${err instanceof Error ? err.message : String(err)}`,
      };
    } finally {
      if (tid !== undefined) window.clearTimeout(tid);
    }
  };

  const next = compileQueue.then(run, run);
  compileQueue = next.catch(() => {});
  return next;
}
