import type { TikzBlock } from '../types';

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
  try {
    const res = await fetch(compilerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: block.rawCode,
        preamble,
        smartDarkMode: true,
      } satisfies CompileTikzRequest),
    });
    const data = (await res.json()) as CompileTikzResponse;
    if (!res.ok || !data.ok || !data.svg) {
      return {
        ...block,
        hash,
        status: 'error',
        errorLog: data.error || data.log || `HTTP ${res.status}`,
      };
    }
    return {
      ...block,
      hash,
      svgInline: data.svg,
      status: 'done',
      errorLog: undefined,
    };
  } catch (err) {
    return {
      ...block,
      hash,
      status: 'error',
      errorLog:
        err instanceof Error
          ? `Không kết nối được Compiler (${compilerUrl}): ${err.message}`
          : 'Lỗi kết nối Compiler',
    };
  }
}
