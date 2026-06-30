function readData(id) {
  const el = document.getElementById(id);
  if (!el) return [];
  try {
    return JSON.parse(el.textContent);
  } catch {
    return [];
  }
}

function drawBarChart(canvasId, rows, options) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !rows.length) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = "100%";
  canvas.style.height = "320px";
  canvas.width = Math.floor(canvas.clientWidth * dpr);
  canvas.height = Math.floor(320 * dpr);
  ctx.scale(dpr, dpr);
  const w = canvas.clientWidth;
  const h = 320;
  const pad = { left: 48, right: 22, top: 22, bottom: 72 };
  const chartW = w - pad.left - pad.right;
  const chartH = h - pad.top - pad.bottom;
  const values = rows.map((r) => Number(r[options.valueKey] || 0));
  const max = Math.max(options.max || 0, 1, ...values) * 1.15;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#172033";
  ctx.font = "12px Microsoft YaHei, Arial";
  ctx.strokeStyle = "#d8dee8";
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + chartH - (chartH * i / 4);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
    ctx.fillStyle = "#5b6475";
    ctx.fillText(String(Math.round(max * i / 4)), 8, y + 4);
  }

  const gap = 16;
  const barW = Math.max(22, (chartW - gap * (rows.length - 1)) / rows.length);
  rows.forEach((row, i) => {
    const value = Number(row[options.valueKey] || 0);
    const x = pad.left + i * (barW + gap);
    const barH = value / max * chartH;
    const y = pad.top + chartH - barH;
    const gradient = ctx.createLinearGradient(0, y, 0, pad.top + chartH);
    gradient.addColorStop(0, options.color || "#2f6fa3");
    gradient.addColorStop(1, "#9fc7e3");
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, barW, barH);
    ctx.fillStyle = "#172033";
    ctx.textAlign = "center";
    ctx.fillText(options.format ? options.format(value) : String(value), x + barW / 2, y - 6);
    ctx.save();
    ctx.translate(x + barW / 2, pad.top + chartH + 14);
    ctx.rotate(-Math.PI / 5);
    ctx.fillStyle = "#5b6475";
    ctx.fillText(String(row[options.labelKey] || ""), 0, 0);
    ctx.restore();
  });
}

window.addEventListener("load", () => {
  drawBarChart("levelChart", readData("levelData"), {
    labelKey: "label",
    valueKey: "churn_rate",
    max: 100,
    color: "#1f4e79",
    format: (v) => `${v.toFixed(1)}%`,
  });
  drawBarChart("systemChart", readData("systemData"), {
    labelKey: "label",
    valueKey: "churn_rate",
    max: 100,
    color: "#2e7d60",
    format: (v) => `${v.toFixed(1)}%`,
  });
  drawBarChart("versionChart", readData("versionData"), {
    labelKey: "label",
    valueKey: "churn_rate",
    max: 100,
    color: "#a86a00",
    format: (v) => `${v.toFixed(1)}%`,
  });
});
