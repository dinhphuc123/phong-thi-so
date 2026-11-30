/**
 * Biên dịch TikZ -> SVG trực tiếp trên trình duyệt bằng WASM (TikZJax)
 * Chạy hoàn toàn client-side trong iframe ẩn, chỉ tải WASM lần đầu khi cần (lưu cache trình duyệt).
 */
export async function compileTikzInBrowserWasm(
  rawCode: string,
  timeoutMs = 12000
): Promise<{ ok: boolean; svg?: string; error?: string }> {
  if (typeof document === 'undefined') {
    return { ok: false, error: 'WASM TikZ chỉ chạy trên trình duyệt.' };
  }

  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-99999px';
    iframe.style.top = '-99999px';
    iframe.style.width = '800px';
    iframe.style.height = '600px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    let settled = false;
    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        ok: false,
        error:
          'Quá thời gian biên dịch TikZ WASM trên trình duyệt (lần đầu tải gói ~20MB có thể mất 15–30s, hãy bấm thử lại).',
      });
    }, timeoutMs);

    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== iframe.contentWindow) return;
      if (ev.data?.type === 'PTS_TIKZ_SVG' && !settled) {
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        cleanup();
        resolve({ ok: true, svg: String(ev.data.svg) });
      } else if (ev.data?.type === 'PTS_TIKZ_ERR' && !settled) {
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        cleanup();
        resolve({ ok: false, error: String(ev.data.error || 'Lỗi biên dịch TikZ WASM') });
      }
    };
    window.addEventListener('message', onMessage);

    // Đảm bảo mã TikZ nằm trong \begin{tikzpicture}...\end{tikzpicture}
    const cleanCode = rawCode.trim();
    const safeScriptCode = cleanCode.replace(/<\/script>/gi, '<\\/script>');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <link rel="stylesheet" type="text/css" href="https://tikzjax.com/v1/fonts.css" />
  <script src="https://tikzjax.com/v1/tikzjax.js"></script>
</head>
<body>
  <div id="host">
    <script type="text/tikz">
${safeScriptCode}
    </script>
  </div>
  <script>
    (function watchSvg() {
      const host = document.getElementById('host');
      const check = () => {
        const svg = host && host.querySelector('svg');
        if (svg) {
          svg.setAttribute('style', 'max-width:100%;height:auto;background:#fff;border-radius:6px;padding:4px;');
          window.parent.postMessage({ type: 'PTS_TIKZ_SVG', svg: svg.outerHTML }, '*');
          return true;
        }
        return false;
      };
      if (check()) return;
      const obs = new MutationObserver(() => {
        if (check()) obs.disconnect();
      });
      obs.observe(host, { childList: true, subtree: true });
      window.addEventListener('error', (e) => {
        window.parent.postMessage({ type: 'PTS_TIKZ_ERR', error: e.message || 'TikZJax error' }, '*');
      });
    })();
  </script>
</body>
</html>`;

    document.body.appendChild(iframe);
    iframe.srcdoc = html;
  });
}
