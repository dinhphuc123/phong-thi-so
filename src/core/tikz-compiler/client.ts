import type { TikzBlock } from '../types';
import { compileTikzInBrowserWasm } from './browserWasm';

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

export const DEFAULT_COMPILER_URL = 'http://localhost:4123/api/compile-tikz';

export async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function compileTikzBlock(
  block: TikzBlock,
  preamble: string,
  compilerUrl: string = DEFAULT_COMPILER_URL
): Promise<TikzBlock> {
  const hash = await sha256Hex(`${preamble}\n---\n${block.rawCode}`);

  // Tầng 1: Thử gọi Local / Custom Compiler (timeout nhanh 3s nếu là localhost để fallback WASM tức thì)
  if (compilerUrl && compilerUrl.trim() !== 'wasm') {
    const controller = new AbortController();
    const isLocal = /localhost|127\.0\.0\.1/.test(compilerUrl);
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      isLocal ? 3000 : 15000
    );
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
      // Nếu server chạy nhưng báo lỗi cú pháp LaTeX, trả lỗi thật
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
      // Không kết nối được Local Server (VD: đang chạy trên Vercel) -> Tự động chuyển sang Tầng 2: WASM trên trình duyệt!
    }
  }

  // Tầng 2: Biên dịch TikZ -> SVG trực tiếp trên trình duyệt bằng WASM (TikZJax)
  const wasmRes = await compileTikzInBrowserWasm(block.rawCode);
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
      `Không kết nối được Local Compiler (${compilerUrl}) và WASM trên trình duyệt không dịch được khối TikZ này.`,
  };
}
