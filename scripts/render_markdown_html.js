const fs = require("fs");
const path = require("path");

const [inputPath, outputPath, titleArg] = process.argv.slice(2);

if (!inputPath || !outputPath) {
  console.error("Usage: node scripts/render_markdown_html.js <input.md> <output.html> [title]");
  process.exit(1);
}

const title = titleArg || path.basename(inputPath, path.extname(inputPath));
const markdown = fs.readFileSync(inputPath, "utf8").replace(/^\uFEFF/, "");

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(value) {
  let escaped = escapeHtml(value);
  escaped = escaped.replace(/`([^`]+)`/g, "<code>$1</code>");
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return escaped;
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function closeList(state, html) {
  if (state.listType) {
    html.push(`</${state.listType}>`);
    state.listType = null;
  }
}

function render(md) {
  const lines = md.split(/\r?\n/);
  const html = [];
  const state = { inCode: false, codeLang: "", listType: null };
  let paragraph = [];

  function flushParagraph() {
    if (paragraph.length) {
      html.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      flushParagraph();
      closeList(state, html);
      if (!state.inCode) {
        state.inCode = true;
        state.codeLang = trimmed.slice(3).trim();
        html.push(`<pre><code class="language-${escapeHtml(state.codeLang)}">`);
      } else {
        state.inCode = false;
        html.push("</code></pre>");
      }
      continue;
    }

    if (state.inCode) {
      html.push(escapeHtml(line));
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      closeList(state, html);
      continue;
    }

    if (trimmed.startsWith("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushParagraph();
      closeList(state, html);
      const header = splitTableRow(trimmed);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      i -= 1;
      html.push("<table><thead><tr>");
      header.forEach((cell) => html.push(`<th>${inline(cell)}</th>`));
      html.push("</tr></thead><tbody>");
      rows.forEach((row) => {
        html.push("<tr>");
        row.forEach((cell) => html.push(`<td>${inline(cell)}</td>`));
        html.push("</tr>");
      });
      html.push("</tbody></table>");
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      closeList(state, html);
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    const unordered = /^[-*]\s+(.+)$/.exec(trimmed);
    if (unordered) {
      flushParagraph();
      if (state.listType !== "ul") {
        closeList(state, html);
        state.listType = "ul";
        html.push("<ul>");
      }
      html.push(`<li>${inline(unordered[1])}</li>`);
      continue;
    }

    const ordered = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (ordered) {
      flushParagraph();
      if (state.listType !== "ol") {
        closeList(state, html);
        state.listType = "ol";
        html.push("<ol>");
      }
      html.push(`<li>${inline(ordered[1])}</li>`);
      continue;
    }

    closeList(state, html);
    paragraph.push(trimmed);
  }

  flushParagraph();
  closeList(state, html);
  return html.join("\n");
}

const body = render(markdown);
const documentHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body {
      color: #1f2933;
      font-family: "Microsoft YaHei", "SimSun", "Noto Sans CJK SC", Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.65;
      margin: 0;
      background: #fff;
    }
    h1, h2, h3, h4 {
      color: #111827;
      font-weight: 700;
      line-height: 1.35;
      margin: 0 0 8px;
      page-break-after: avoid;
    }
    h1 {
      border-bottom: 2px solid #2563eb;
      font-size: 21pt;
      margin-bottom: 18px;
      padding-bottom: 10px;
    }
    h2 {
      border-bottom: 1px solid #d8dee9;
      font-size: 16pt;
      margin-top: 22px;
      padding-bottom: 5px;
    }
    h3 { font-size: 13pt; margin-top: 16px; }
    h4 { font-size: 11.5pt; margin-top: 12px; }
    p { margin: 7px 0; }
    ul, ol { margin: 7px 0 10px 22px; padding: 0; }
    li { margin: 3px 0; }
    table {
      border-collapse: collapse;
      font-size: 9.5pt;
      margin: 10px 0 14px;
      page-break-inside: avoid;
      width: 100%;
    }
    th, td {
      border: 1px solid #cfd8e3;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
      word-break: break-word;
    }
    th { background: #eef4ff; color: #0f172a; font-weight: 700; }
    code {
      background: #f4f7fb;
      border: 1px solid #dbe3ef;
      border-radius: 3px;
      color: #0f172a;
      font-family: Consolas, "Courier New", monospace;
      font-size: 9.5pt;
      padding: 1px 4px;
    }
    pre {
      background: #f7f9fc;
      border: 1px solid #dbe3ef;
      border-radius: 5px;
      font-family: Consolas, "Courier New", monospace;
      font-size: 9pt;
      line-height: 1.45;
      margin: 10px 0 14px;
      overflow-wrap: anywhere;
      padding: 9px 11px;
      white-space: pre-wrap;
    }
    pre code {
      background: transparent;
      border: 0;
      padding: 0;
    }
  </style>
</head>
<body>
${body}
</body>
</html>`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, documentHtml, "utf8");
