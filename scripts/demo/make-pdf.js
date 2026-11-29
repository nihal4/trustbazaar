#!/usr/bin/env node
// Makes a PDF of a filled demonstration script (the output of make-script.js), for a team member to practise from.
//   node scripts/demo/make-pdf.js [demo-script.local.md] [out.pdf]       defaults: demo-script.test.local.md  demo-script.test.local.pdf
// Needs pandoc (Markdown to HTML) and the Chromium that Playwright installed under frontend/ (HTML to PDF). The PDF holds passwords: do not commit it.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const input = path.resolve(process.argv[2] || path.join(root, 'demo-script.test.local.md'));
const out = path.resolve(process.argv[3] || input.replace(/\.md$/, '.pdf'));
if (!fs.existsSync(input)) { console.error(`no script at ${input}: run make-script.js first`); process.exit(1); }
const body = execFileSync('pandoc', [input, '-f', 'gfm', '-t', 'html5'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const CSS = `
@page { size: A4; margin: 14mm 14mm 16mm 14mm; }
* { box-sizing: border-box; }
body { font: 10pt/1.42 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #17202a; }
h1 { font-size: 22pt; margin: 0 0 4pt; letter-spacing: -.3px; border-bottom: 3px solid #e8501c; padding-bottom: 6pt; }
h2 { font-size: 14.5pt; margin: 20pt 0 6pt; padding-top: 8pt; border-top: 1.5px solid #cfd6dd; page-break-after: avoid; }
h2[id^="feature"] { page-break-before: always; border-top: 0; background: #17202a; color: #fff; padding: 7pt 10pt; font-size: 13.5pt; border-radius: 4pt; margin-top: 0; }
p { margin: 5pt 0; }
a { color: #0b5cad; word-break: break-all; text-decoration: none; }
code { font: 9.2pt/1.3 "SFMono-Regular", Menlo, Consolas, monospace; background: #eef1f4; padding: 1pt 4pt; border-radius: 3pt; word-break: break-all; }
strong { font-weight: 650; }
ul, ol { margin: 5pt 0; padding-left: 18pt; }
li { margin: 2.5pt 0; }
li p { margin: 0; }
table { border-collapse: collapse; width: 100%; margin: 7pt 0; font-size: 9pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th { background: #e9edf1; text-align: left; }
th, td { border: 1px solid #c9d1d9; padding: 4pt 6pt; vertical-align: top; }
blockquote { margin: 8pt 0; padding: 7pt 11pt; background: #fff4ee; border-left: 4px solid #e8501c; border-radius: 0 4pt 4pt 0; }
blockquote p { margin: 0; }
hr { border: 0; margin: 0; }
/* the sign-in block of each feature: set apart, because it is what people look for first */
h2[id^="feature"] ~ p:has(> strong:first-child) { }
.signin { background: #f0f7ff; border: 1px solid #b8d4f0; border-radius: 4pt; padding: 6pt 10pt; margin: 8pt 0; }
.signin ul { margin: 4pt 0 2pt; }
.done, .say { page-break-inside: avoid; }
.see { font-size: 9.2pt; line-height: 1.36; background: #fafbfc; border: 1px solid #e1e6eb; border-radius: 4pt; padding: 4pt 10pt 4pt 6pt; margin: 8pt 0; }
.see ol { margin: 3pt 0; padding-left: 16pt; }
.see li { margin: 2pt 0; }
.see p { margin: 2pt 0; font-weight: 650; }
.done { background: #effaf2; border-left: 4px solid #2e9e57; padding: 5pt 10pt; border-radius: 0 4pt 4pt 0; margin: 8pt 0; }
.say { background: #f6f3ff; border-left: 4px solid #6b4fd8; padding: 5pt 10pt; border-radius: 0 4pt 4pt 0; margin: 8pt 0; }
`;
// the blocks that matter get a frame: the sign-in lists, the "Done when" and the "Say" lines
let html = body
  .replace(/<p><strong>Sign in<\/strong>([\s\S]*?)<\/p>\s*<ul>([\s\S]*?)<\/ul>(\s*<p>Then the member[\s\S]*?<\/p>\s*<ul>[\s\S]*?<\/ul>)?/g, (m) => `<div class="signin">${m}</div>`)
  .replace(/<p><strong>What you will see, step by step:<\/strong><\/p>\s*<ol>[\s\S]*?<\/ol>/g, (m) => `<div class="see">${m}</div>`)
  .replace(/<p>(<strong>Done when:<\/strong>[\s\S]*?)<\/p>/g, '<p class="done">$1</p>')
  .replace(/<p>(<strong>Say:<\/strong>[\s\S]*?)<\/p>/g, '<p class="say">$1</p>');
const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>TrustBazaar demonstration script</title><style>${CSS}</style></head><body>${html}</body></html>`;
const tmp = out.replace(/\.pdf$/, '.tmp.html');
fs.writeFileSync(tmp, doc);
(async () => {
  const { chromium } = require(path.join(root, 'frontend', 'node_modules', '@playwright', 'test'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + tmp);
  await page.pdf({
    path: out, format: 'A4', printBackground: true, displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="font:8pt Helvetica;color:#6a7480;width:100%;padding:0 15mm;display:flex;justify-content:space-between"><span>TrustBazaar demonstration script</span><span>page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
    margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' },
  });
  await browser.close();
  fs.unlinkSync(tmp);
  console.log(`written ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB); it holds passwords: do not commit it`);
})();
