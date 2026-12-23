import { escapeHtml } from '../pages/render.js';

export function renderLogin(photo: string | null, error?: string): string {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Masuk · Demo cafe</title>
<style>
  :root { color-scheme: light; --ink: #1C1A17; --muted: #5F5A53; --edge: #857F76; --bg: #FAFAF9; --bad: #B42318; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100dvh; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; display: grid; grid-template-rows: auto 1fr; }
  img { display: block; width: 100%; height: 32vh; object-fit: cover; background: #E3DFD9; }
  main { width: 100%; max-width: 440px; margin: 0 auto; padding: 32px 20px 40px; }
  h1 { margin: 0; font-size: 30px; line-height: 1.15; letter-spacing: -0.02em; }
  p { margin: 8px 0 0; color: var(--muted); }
  form { display: flex; flex-direction: column; gap: 6px; margin-top: 28px; }
  label { font-size: 14px; font-weight: 600; }
  input { width: 100%; height: 52px; padding: 0 14px; border: 1px solid var(--edge); border-radius: 10px; background: #fff; color: var(--ink); font: inherit; }
  input:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; }
  input[aria-invalid] { border-color: var(--bad); }
  .error { margin: 0; color: var(--bad); font-size: 14px; font-weight: 600; }
  button { height: 52px; margin-top: 10px; border: 0; border-radius: 10px; background: var(--ink); color: #fff; font: inherit; font-weight: 600; cursor: pointer; transition: transform 160ms ease-out; }
  button:active { transform: scale(0.97); }
  button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  @media (min-width: 820px) {
    body { grid-template: 1fr / minmax(0, 1fr) minmax(420px, 44%); }
    img { height: 100dvh; }
    main { align-self: center; }
    body:not(:has(img)) { grid-template-columns: 1fr; }
  }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } button:active { transform: none; } }
</style>
</head>
<body>
${photo ? `<img src="${escapeHtml(photo)}" alt="">` : ''}
<main>
  <h1>Demo cafe</h1>
  <p>Masuk untuk melihat demo mana yang sudah dibuka.</p>
  <form method="post" action="/admin/masuk">
    <input type="text" name="username" value="admin" autocomplete="username" hidden readonly>
    <label for="pw">Password</label>
    <input id="pw" name="password" type="password" autocomplete="current-password" maxlength="200" required autofocus${error ? ' aria-invalid="true" aria-describedby="salah"' : ''}>
    ${error ? `<p id="salah" class="error" role="alert">${escapeHtml(error)}</p>` : ''}
    <button type="submit">Masuk</button>
  </form>
</main>
</body>
</html>`;
}
