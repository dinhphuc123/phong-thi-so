import type { TikzBlock } from '../types';
import { compileTikzWithSiglumWasm } from './siglumWasm';
import { renderTkzTabToSvg } from './tkzTabNative';

export interface CompileTikzRequest {
  code: string;
  preamble: string;
  smartDarkMode?: boolean;
}

export interface CompileTikzResponse {
  ok: boolean;
  svg?: string;
  log?: string;
  error?: string;
}

export const DEFAULT_COMPILER_URL =
  (import.meta.env.VITE_COMPILER_URL as string | undefined)?.trim() ||
  'http://localhost:4123/api/compile-tikz';

export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

let cachedHealth: { url: string; ok: boolean; ts: number } | null = null;

async function isCompilerServerReachable(compilerUrl: string): Promise<boolean> {
  const now = Date.now();
  if (cachedHealth && cachedHealth.url === compilerUrl && now - cachedHealth.ts < 15000) {
    return cachedHealth.ok;
  }
  try {
    const healthUrl = compilerUrl.replace(/\/api\/compile-tikz\/?$/, '/health');
    const controller = new AbortController();
    const tid = window.setTimeout(() => controller.abort(), 1200);
    const res = await fetch(healthUrl, { signal: controller.signal });
    window.clearTimeout(tid);
    const ok = res.ok;
    cachedHealth = { url: compilerUrl, ok, ts: now };
    return ok;
  } catch {
    cachedHealth = { url: compilerUrl, ok: false, ts: now };
    return false;
  }
}

export async function compileTikzBlock(
  block: TikzBlock,
  preamble: string,
  compilerUrl: string = DEFAULT_COMPILER_URL
): Promise<TikzBlock> {
  const hash = await sha256Hex(`${preamble}\n---\n${block.rawCode}`);

  // Tầng 1: Kiểm tra nhanh /health (1.2s) -> nếu Local/Cloud Server đang bật thì dịch với timeout rộng 25s
  if (compilerUrl && compilerUrl.trim() !== 'wasm') {
    const alive = await isCompilerServerReachable(compilerUrl);
    if (alive) {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 25000);
      try {
        const res = await fetch(compilerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            code: block.rawCode,
            preamble,
            smartDarkMode: true,
          } satisfies CompileTikzRequest),
        });
        window.clearTimeout(timeoutId);
        const data = (await res.json()) as CompileTikzResponse;
        if (res.ok && data.ok && data.svg) {
          return {
            ...block,
            hash,
            svgInline: data.svg,
            status: 'done',
            errorLog: undefined,
          };
        }
        if (res.status === 422) {
          return {
            ...block,
            hash,
            status: 'error',
            errorLog: data.error || data.log || `HTTP ${res.status}`,
          };
        }
      } catch {
        window.clearTimeout(timeoutId);
      }
    }
  }

  // Tầng 2A (Tức thì 0ms trên Vercel & Mobile): Bảng biến thiên \tkzTabInit -> SVG thuần
  if (block.rawCode.includes('\\tkzTabInit')) {
    const nativeSvg = renderTkzTabToSvg(block.rawCode);
    if (nativeSvg) {
      return {
        ...block,
        hash,
        svgInline: nativeSvg,
        status: 'done',
        errorLog: undefined,
      };
    }
  }

  // Tầng 2B: Biên dịch TikZ tổng quát bằng lõi Siglum WASM (TeX Live 2026 pdfLaTeX) + pdf.js
  const wasmRes = await compileTikzWithSiglumWasm(block.rawCode, preamble);
  if (wasmRes.ok && wasmRes.svg) {
    return {
      ...block,
      hash,
      svgInline: wasmRes.svg,
      status: 'done',
      errorLog: undefined,
    };
  }

  return {
    ...block,
    hash,
    status: 'error',
    errorLog:
      wasmRes.error ||
      `Không kết nối được Local Compiler (${compilerUrl}) và Siglum WASM không dịch được khối TikZ này.`,
  };
}
