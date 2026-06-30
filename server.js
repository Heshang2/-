const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");
const { query, runSqlText, scalar, config } = require("./scripts/db");

const PORT = Number(process.env.PORT || 3000);

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function num(value) {
  return Number(value || 0).toLocaleString("zh-CN");
}
function pct(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}
function sqlValue(value) {
  if (value === null || value === undefined || value === "") return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}
function sqlNumber(value) {
  if (value === null || value === undefined || value === "") return "NULL";
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : "NULL";
}
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const next = src[i + 1];
    if (quoted) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((c) => c !== ""));
  if (!nonEmpty.length) return [];
  const headers = nonEmpty.shift().map((h) => h.trim());
  return nonEmpty.map((r, idx) => {
    const obj = { __row: idx + 2 };
    headers.forEach((h, i) => { obj[h] = r[i] ?? ""; });
    return obj;
  });
}
function collectBody(req, limit = 1024 * 1024 * 3) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("上传文件过大，当前限制为 3MB"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
function parseMultipart(req, body) {
  const type = req.headers["content-type"] || "";
  const match = type.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) throw new Error("上传格式错误：缺少 multipart boundary");
  const boundary = `--${match[1] || match[2]}`;
  const raw = body.toString("binary");
  const parts = raw.split(boundary).slice(1, -1);
  const fields = {};
  const files = {};
  for (const part of parts) {
    const clean = part.replace(/^\r\n/, "").replace(/\r\n$/, "");
    const splitAt = clean.indexOf("\r\n\r\n");
    if (splitAt === -1) continue;
    const headerText = clean.slice(0, splitAt);
    let content = clean.slice(splitAt + 4);
    if (content.endsWith("\r\n")) content = content.slice(0, -2);
    const name = /name="([^"]+)"/.exec(headerText)?.[1];
    const filename = /filename="([^"]*)"/.exec(headerText)?.[1];
    if (!name) continue;
    const buffer = Buffer.from(content, "binary");
    if (filename !== undefined && filename !== "") {
      files[name] = { filename, content: buffer.toString("utf8") };
    } else {
      fields[name] = buffer.toString("utf8");
    }
  }
  return { fields, files };
}
function table(rows, columns) {
  if (!rows.length) return `<p class="empty">暂无数据</p>`;
  return `<div class="table-wrap"><table><thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${columns.map((c) => `<td>${esc(r[c.key])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function bars(rows, labelKey, valueKey, maxValue) {
  const max = Number(maxValue || Math.max(1, ...rows.map((r) => Number(r[valueKey] || 0))));
  return `<div class="bars">${rows.map((r) => {
    const v = Number(r[valueKey] || 0);
    const w = Math.max(3, Math.round((v / max) * 100));
    return `<div class="bar-row"><span>${esc(r[labelKey] || "未归类")}</span><div><b style="width:${w}%"></b></div><em>${num(v)}</em></div>`;
  }).join("")}</div>`;
}
function layout(title, active, body) {
  const nav = [
    ["/", "总览"],
    ["/players", "玩家路径"],
    ["/levels", "关卡流失"],
    ["/systems", "系统流失"],
    ["/versions", "版本对比"],
    ["/snapshots", "状态快照"],
    ["/sampling", "样本说明"],
    ["/charts", "图表报表"],
    ["/import", "CSV 导入"],
  ];
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} - 游戏内测流失分析数据库系统</title>
  <link rel="stylesheet" href="/public/styles.css" />
</head>
<body>
  <aside>
    <h1>游戏内测流失分析数据库系统</h1>
    <p>MySQL 数据库课程项目 MVP</p>
    <nav>${nav.map(([href, label]) => `<a class="${active === href ? "active" : ""}" href="${href}">${label}</a>`).join("")}</nav>
  </aside>
  <main>
    <header>
      <div>
        <span class="eyebrow">Game Churn Analytics</span>
        <h2>${esc(title)}</h2>
      </div>
      <div class="db-pill">MySQL ${esc(config.database)}</div>
    </header>
    ${body}
  </main>
</body>
</html>`;
}

function jsonScript(id, data) {
  const json = JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<script type="application/json" id="${esc(id)}">${json}</script>`;
}

function dashboard() {
  const cards = query(`
    SELECT '有效样本玩家' AS label, COUNT(*) AS value FROM v_valid_players
    UNION ALL SELECT '行为事件', COUNT(*) FROM player_events
    UNION ALL SELECT '状态快照', COUNT(*) FROM state_snapshots
    UNION ALL SELECT '流失记录', COUNT(*) FROM churn_records
  `);
  const topLevels = query(`
    SELECT COALESCE(level_name, '非关卡节点') AS label, COUNT(*) AS churn_count
    FROM v_churn_detail
    GROUP BY COALESCE(level_name, '非关卡节点')
    ORDER BY churn_count DESC
    LIMIT 6
  `);
  const churnTypes = query(`
    SELECT churn_type, COUNT(*) AS churn_count
    FROM churn_records
    GROUP BY churn_type
    ORDER BY churn_count DESC
  `);
  const latest = query(`
    SELECT event_time, nickname, event_name, COALESCE(level_name, system_name, event_detail) AS scene
    FROM v_event_detail
    ORDER BY event_time DESC
    LIMIT 8
  `);
  return layout("项目总览", "/", `
    <section class="cards">${cards.map((c) => `<article><span>${esc(c.label)}</span><strong>${num(c.value)}</strong></article>`).join("")}</section>
    <section class="grid two">
      <article class="panel">
        <h3>高流失节点</h3>
        ${bars(topLevels, "label", "churn_count")}
      </article>
      <article class="panel">
        <h3>流失类型分布</h3>
        ${table(churnTypes, [
          { key: "churn_type", label: "流失类型" },
          { key: "churn_count", label: "记录数" },
        ])}
      </article>
    </section>
    <section class="panel">
      <h3>最近行为事件</h3>
      ${table(latest, [
        { key: "event_time", label: "时间" },
        { key: "nickname", label: "玩家" },
        { key: "event_name", label: "事件" },
        { key: "scene", label: "场景" },
      ])}
    </section>
  `);
}

function players(url) {
  const selected = Number(url.searchParams.get("id") || 1001);
  const list = query(`
    SELECT player_id, nickname, channel, device_tier, status
    FROM players
    WHERE is_valid_sample = TRUE AND is_internal = FALSE
    ORDER BY player_id
    LIMIT 80
  `);
  const timeline = query(`
    SELECT
      event_time,
      event_name,
      COALESCE(level_name, system_name, event_detail) AS scene,
      COALESCE(event_detail, '') AS detail
    FROM v_event_detail
    WHERE player_id = ${selected}
    ORDER BY event_time
  `);
  const playerName = scalar(`SELECT nickname AS value FROM players WHERE player_id = ${selected}`, "value") || selected;
  return layout("玩家路径查询", "/players", `
    <section class="split">
      <article class="panel side-list">
        <h3>玩家列表</h3>
        ${list.map((p) => `<a class="${Number(p.player_id) === selected ? "selected" : ""}" href="/players?id=${esc(p.player_id)}"><strong>${esc(p.nickname)}</strong><span>${esc(p.channel)} · ${esc(p.device_tier)} · ${esc(p.status)}</span></a>`).join("")}
      </article>
      <article class="panel">
        <h3>${esc(playerName)} 的行为时间线</h3>
        <div class="timeline">${timeline.map((e) => `<div><time>${esc(e.event_time)}</time><b>${esc(e.event_name)}</b><span>${esc(e.scene)}</span><p>${esc(e.detail)}</p></div>`).join("") || "<p class='empty'>该玩家暂无行为事件</p>"}</div>
      </article>
    </section>
  `);
}

function levels() {
  const rows = query(`
    SELECT
      l.level_id,
      l.level_name,
      l.difficulty,
      COUNT(DISTINCT CASE WHEN et.event_code='enter_level' THEN e.player_id END) AS reached_players,
      COUNT(DISTINCT cr.player_id) AS churn_players,
      ROUND(COUNT(DISTINCT cr.player_id) / NULLIF(COUNT(DISTINCT CASE WHEN et.event_code='enter_level' THEN e.player_id END), 0) * 100, 1) AS churn_rate
    FROM levels l
    LEFT JOIN player_events e ON e.level_id = l.level_id
    LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN churn_records cr ON cr.level_id = l.level_id AND cr.churn_type='level_churn'
    GROUP BY l.level_id, l.level_name, l.difficulty
    ORDER BY l.level_id
  `);
  return layout("关卡流失统计", "/levels", `
    <section class="panel">
      <h3>按关卡统计</h3>
      ${table(rows.map((r) => ({ ...r, churn_rate: pct(r.churn_rate) })), [
        { key: "level_id", label: "关卡ID" },
        { key: "level_name", label: "关卡名称" },
        { key: "difficulty", label: "难度" },
        { key: "reached_players", label: "到达玩家" },
        { key: "churn_players", label: "流失玩家" },
        { key: "churn_rate", label: "流失率" },
      ])}
    </section>
  `);
}

function systems() {
  const rows = query(`
    SELECT
      gs.system_name,
      gs.unlock_level,
      COUNT(DISTINCT CASE WHEN et.event_code='enter_system' THEN e.player_id END) AS entered_players,
      COUNT(DISTINCT cr.player_id) AS churn_players,
      ROUND(COUNT(DISTINCT cr.player_id) / NULLIF(COUNT(DISTINCT CASE WHEN et.event_code='enter_system' THEN e.player_id END), 0) * 100, 1) AS churn_rate
    FROM game_systems gs
    LEFT JOIN player_events e ON e.system_id = gs.system_id
    LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN churn_records cr ON cr.system_id = gs.system_id AND cr.churn_type IN ('system_churn','tutorial_churn')
    GROUP BY gs.system_id, gs.system_name, gs.unlock_level
    ORDER BY churn_rate DESC
  `);
  return layout("系统模块流失统计", "/systems", `
    <section class="panel">
      <h3>按系统模块统计</h3>
      ${table(rows.map((r) => ({ ...r, churn_rate: pct(r.churn_rate) })), [
        { key: "system_name", label: "系统模块" },
        { key: "unlock_level", label: "开启等级" },
        { key: "entered_players", label: "进入玩家" },
        { key: "churn_players", label: "流失玩家" },
        { key: "churn_rate", label: "流失率" },
      ])}
    </section>
  `);
}

function versions() {
  const rows = query(`
    SELECT
      gv.version_name,
      COUNT(DISTINCT vp.player_id) AS valid_players,
      COUNT(DISTINCT cr.player_id) AS churn_players,
      ROUND(COUNT(DISTINCT cr.player_id) / NULLIF(COUNT(DISTINCT vp.player_id), 0) * 100, 1) AS churn_rate
    FROM game_versions gv
    JOIN sample_cohorts c ON c.version_id = gv.version_id
    JOIN v_valid_players vp ON vp.cohort_id = c.cohort_id
    LEFT JOIN churn_records cr ON cr.player_id = vp.player_id AND cr.version_id = gv.version_id
    GROUP BY gv.version_id, gv.version_name
    ORDER BY gv.version_id
  `);
  const level3 = query(`
    SELECT
      gv.version_name,
      COUNT(DISTINCT CASE WHEN et.event_code='enter_level' THEN e.player_id END) AS reached_level3,
      COUNT(DISTINCT cr.player_id) AS level3_churn
    FROM game_versions gv
    LEFT JOIN player_events e ON e.version_id = gv.version_id AND e.level_id = 3
    LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN churn_records cr ON cr.version_id = gv.version_id AND cr.level_id = 3
    GROUP BY gv.version_id, gv.version_name
    ORDER BY gv.version_id
  `);
  return layout("版本对比", "/versions", `
    <section class="grid two">
      <article class="panel">
        <h3>整体流失率</h3>
        ${table(rows.map((r) => ({ ...r, churn_rate: pct(r.churn_rate) })), [
          { key: "version_name", label: "版本" },
          { key: "valid_players", label: "有效样本" },
          { key: "churn_players", label: "流失玩家" },
          { key: "churn_rate", label: "流失率" },
        ])}
      </article>
      <article class="panel">
        <h3>第 3 关专项对比</h3>
        ${table(level3, [
          { key: "version_name", label: "版本" },
          { key: "reached_level3", label: "到达第3关" },
          { key: "level3_churn", label: "第3关流失" },
        ])}
      </article>
    </section>
  `);
}

function snapshots() {
  const rows = query(`
    SELECT
      cd.churn_type,
      COALESCE(cd.level_name, cd.system_name, '登录/退出') AS scene,
      ROUND(AVG(ss.player_level), 1) AS avg_level,
      ROUND(AVG(ss.play_duration_minutes), 1) AS avg_duration,
      ROUND(AVG(ss.coin_count), 1) AS avg_coin,
      ROUND(AVG(ss.stamina_count), 1) AS avg_stamina,
      ROUND(AVG(ss.fail_count), 1) AS avg_fail_count,
      COUNT(*) AS samples
    FROM churn_records cr
    JOIN v_churn_detail cd ON cd.churn_id = cr.churn_id
    JOIN state_snapshots ss ON ss.event_id = cr.event_id
    GROUP BY cd.churn_type, scene
    ORDER BY samples DESC
    LIMIT 12
  `);
  return layout("流失状态快照分析", "/snapshots", `
    <section class="panel">
      <h3>流失时玩家状态均值</h3>
      ${table(rows, [
        { key: "churn_type", label: "流失类型" },
        { key: "scene", label: "场景" },
        { key: "avg_level", label: "平均等级" },
        { key: "avg_duration", label: "平均时长(分钟)" },
        { key: "avg_coin", label: "平均金币" },
        { key: "avg_stamina", label: "平均体力" },
        { key: "avg_fail_count", label: "平均失败次数" },
        { key: "samples", label: "样本数" },
      ])}
    </section>
  `);
}

function sampling() {
  const cohorts = query(`
    SELECT c.cohort_name, gv.version_name, c.start_time, c.end_time, c.sample_rule, c.observation_note,
      COUNT(p.player_id) AS all_players,
      SUM(CASE WHEN p.is_valid_sample AND NOT p.is_internal THEN 1 ELSE 0 END) AS valid_players
    FROM sample_cohorts c
    JOIN game_versions gv ON gv.version_id = c.version_id
    LEFT JOIN players p ON p.cohort_id = c.cohort_id
    GROUP BY c.cohort_id, c.cohort_name, gv.version_name, c.start_time, c.end_time, c.sample_rule, c.observation_note
    ORDER BY c.cohort_id
  `);
  const excluded = query(`
    SELECT
      CASE
        WHEN is_internal THEN '内部/QA账号'
        WHEN NOT is_valid_sample THEN '异常或重复样本'
        ELSE '有效样本'
      END AS sample_status,
      COUNT(*) AS player_count
    FROM players
    GROUP BY sample_status
    ORDER BY player_count DESC
  `);
  return layout("样本与观察条件", "/sampling", `
    <section class="panel">
      <h3>样本定义</h3>
      ${table(cohorts, [
        { key: "cohort_name", label: "样本组" },
        { key: "version_name", label: "版本" },
        { key: "start_time", label: "开始" },
        { key: "end_time", label: "结束" },
        { key: "all_players", label: "总玩家" },
        { key: "valid_players", label: "有效样本" },
        { key: "sample_rule", label: "取样规则" },
        { key: "observation_note", label: "观察条件说明" },
      ])}
    </section>
    <section class="panel">
      <h3>样本排除说明</h3>
      ${table(excluded, [
        { key: "sample_status", label: "样本状态" },
        { key: "player_count", label: "人数" },
      ])}
    </section>
  `);
}

function charts() {
  const levelRows = query(`
    SELECT
      l.level_name AS label,
      COUNT(DISTINCT CASE WHEN et.event_code='enter_level' THEN e.player_id END) AS reached_players,
      COUNT(DISTINCT cr.player_id) AS churn_players,
      ROUND(COUNT(DISTINCT cr.player_id) / NULLIF(COUNT(DISTINCT CASE WHEN et.event_code='enter_level' THEN e.player_id END), 0) * 100, 1) AS churn_rate
    FROM levels l
    LEFT JOIN player_events e ON e.level_id = l.level_id
    LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN churn_records cr ON cr.level_id = l.level_id AND cr.churn_type='level_churn'
    GROUP BY l.level_id, l.level_name
    ORDER BY l.level_id
  `);
  const systemRows = query(`
    SELECT
      gs.system_name AS label,
      COUNT(DISTINCT CASE WHEN et.event_code='enter_system' THEN e.player_id END) AS entered_players,
      COUNT(DISTINCT cr.player_id) AS churn_players,
      ROUND(COUNT(DISTINCT cr.player_id) / NULLIF(COUNT(DISTINCT CASE WHEN et.event_code='enter_system' THEN e.player_id END), 0) * 100, 1) AS churn_rate
    FROM game_systems gs
    LEFT JOIN player_events e ON e.system_id = gs.system_id
    LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN churn_records cr ON cr.system_id = gs.system_id AND cr.churn_type IN ('system_churn','tutorial_churn')
    GROUP BY gs.system_id, gs.system_name
    ORDER BY churn_rate DESC
  `);
  const versionRows = query(`
    SELECT
      gv.version_name AS label,
      COUNT(DISTINCT vp.player_id) AS valid_players,
      COUNT(DISTINCT cr.player_id) AS churn_players,
      ROUND(COUNT(DISTINCT cr.player_id) / NULLIF(COUNT(DISTINCT vp.player_id), 0) * 100, 1) AS churn_rate
    FROM game_versions gv
    JOIN sample_cohorts c ON c.version_id = gv.version_id
    JOIN v_valid_players vp ON vp.cohort_id = c.cohort_id
    LEFT JOIN churn_records cr ON cr.player_id = vp.player_id AND cr.version_id = gv.version_id
    GROUP BY gv.version_id, gv.version_name
    ORDER BY gv.version_id
  `);
  return layout("图表报表", "/charts", `
    <section class="grid two">
      <article class="panel chart-panel">
        <h3>关卡流失率</h3>
        <canvas id="levelChart" width="720" height="360"></canvas>
      </article>
      <article class="panel chart-panel">
        <h3>系统模块流失率</h3>
        <canvas id="systemChart" width="720" height="360"></canvas>
      </article>
    </section>
    <section class="panel chart-panel">
      <h3>版本整体流失率对比</h3>
      <canvas id="versionChart" width="1100" height="360"></canvas>
    </section>
    ${jsonScript("levelData", levelRows)}
    ${jsonScript("systemData", systemRows)}
    ${jsonScript("versionData", versionRows)}
    <script src="/public/charts.js"></script>
  `);
}

function importPage(result = null) {
  const recent = query(`
    SELECT event_time, nickname, event_name, COALESCE(level_name, system_name, event_detail) AS scene
    FROM v_event_detail
    ORDER BY event_id DESC
    LIMIT 8
  `);
  const message = result ? `
    <section class="panel ${result.errors.length ? "notice warn" : "notice ok"}">
      <h3>导入结果</h3>
      <p>成功写入行为事件 ${num(result.insertedEvents)} 条，状态快照 ${num(result.insertedSnapshots)} 条。</p>
      ${result.errors.length ? `<p>有 ${result.errors.length} 行未导入：</p><ul>${result.errors.slice(0, 12).map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
    </section>
  ` : "";
  return layout("CSV 行为数据导入", "/import", `
    ${message}
    <section class="panel">
      <h3>上传行为事件 CSV</h3>
      <p class="hint">用于导入内测埋点数据。必填列：player_id、version_id、event_code、event_time。可选列：level_id、system_id、event_detail，以及状态快照字段。</p>
      <form class="import-form" method="post" action="/import" enctype="multipart/form-data">
        <label>
          CSV 文件
          <input type="file" name="csv_file" accept=".csv,text/csv" required />
        </label>
        <button type="submit">导入 CSV</button>
        <a class="button-link" href="/public/events_import_sample.csv">下载示例 CSV</a>
      </form>
    </section>
    <section class="panel">
      <h3>CSV 字段说明</h3>
      ${table([
        { field: "player_id", required: "必填", note: "必须存在于 players 表" },
        { field: "version_id", required: "必填", note: "必须存在于 game_versions 表" },
        { field: "event_code", required: "必填", note: "例如 login、enter_level、fail_level、quit_game" },
        { field: "event_time", required: "必填", note: "格式建议 YYYY-MM-DD HH:mm:ss" },
        { field: "level_id / system_id", required: "可选", note: "关卡事件填 level_id，系统事件填 system_id" },
        { field: "player_level 等快照字段", required: "可选", note: "填写完整时自动写入 state_snapshots" },
      ], [
        { key: "field", label: "字段" },
        { key: "required", label: "要求" },
        { key: "note", label: "说明" },
      ])}
    </section>
    <section class="panel">
      <h3>最近导入/生成的行为事件</h3>
      ${table(recent, [
        { key: "event_time", label: "时间" },
        { key: "nickname", label: "玩家" },
        { key: "event_name", label: "事件" },
        { key: "scene", label: "场景" },
      ])}
    </section>
  `);
}

function importEventsFromCsv(csvText) {
  const rows = parseCsv(csvText);
  if (!rows.length) return { insertedEvents: 0, insertedSnapshots: 0, errors: ["CSV 内容为空"] };
  const required = ["player_id", "version_id", "event_code", "event_time"];
  const errors = [];
  const playerIds = new Set(query("SELECT player_id FROM players").map((r) => String(r.player_id)));
  const versionIds = new Set(query("SELECT version_id FROM game_versions").map((r) => String(r.version_id)));
  const levelIds = new Set(query("SELECT level_id FROM levels").map((r) => String(r.level_id)));
  const systemIds = new Set(query("SELECT system_id FROM game_systems").map((r) => String(r.system_id)));
  const eventTypes = Object.fromEntries(query("SELECT event_type_id, event_code FROM event_types").map((r) => [r.event_code, r.event_type_id]));
  let nextEventId = Number(scalar("SELECT COALESCE(MAX(event_id), 50000) + 1 AS value FROM player_events", "value"));
  let nextSnapshotId = Number(scalar("SELECT COALESCE(MAX(snapshot_id), 90000) + 1 AS value FROM state_snapshots", "value"));
  const eventValues = [];
  const snapshotValues = [];
  const snapshotFields = ["player_level", "play_duration_minutes", "coin_count", "stamina_count", "fail_count", "combat_power", "device_fps", "network_ms"];

  for (const row of rows) {
    const missing = required.filter((key) => !row[key]);
    if (missing.length) {
      errors.push(`第 ${row.__row} 行缺少必填字段：${missing.join(", ")}`);
      continue;
    }
    if (!playerIds.has(String(row.player_id))) {
      errors.push(`第 ${row.__row} 行 player_id 不存在：${row.player_id}`);
      continue;
    }
    if (!versionIds.has(String(row.version_id))) {
      errors.push(`第 ${row.__row} 行 version_id 不存在：${row.version_id}`);
      continue;
    }
    if (!eventTypes[row.event_code]) {
      errors.push(`第 ${row.__row} 行 event_code 不存在：${row.event_code}`);
      continue;
    }
    if (row.level_id && !levelIds.has(String(row.level_id))) {
      errors.push(`第 ${row.__row} 行 level_id 不存在：${row.level_id}`);
      continue;
    }
    if (row.system_id && !systemIds.has(String(row.system_id))) {
      errors.push(`第 ${row.__row} 行 system_id 不存在：${row.system_id}`);
      continue;
    }
    const eventId = nextEventId;
    nextEventId += 1;
    eventValues.push([
      eventId,
      Number(row.player_id),
      Number(row.version_id),
      row.level_id ? Number(row.level_id) : null,
      row.system_id ? Number(row.system_id) : null,
      Number(eventTypes[row.event_code]),
      row.event_time,
      row.event_detail || "CSV导入事件",
    ]);

    const hasSnapshot = snapshotFields.every((key) => row[key] !== undefined && row[key] !== "");
    if (hasSnapshot) {
      snapshotValues.push([
        nextSnapshotId,
        eventId,
        ...snapshotFields.map((key) => Number(row[key])),
      ]);
      nextSnapshotId += 1;
    }
  }

  if (eventValues.length) {
    const eventSql = `INSERT INTO player_events (event_id, player_id, version_id, level_id, system_id, event_type_id, event_time, event_detail) VALUES\n${eventValues.map((r) => `(${r.map((v, i) => i === 7 || i === 6 ? sqlValue(v) : sqlNumber(v)).join(", ")})`).join(",\n")};`;
    const snapshotSql = snapshotValues.length ? `\nINSERT INTO state_snapshots (snapshot_id, event_id, player_level, play_duration_minutes, coin_count, stamina_count, fail_count, combat_power, device_fps, network_ms) VALUES\n${snapshotValues.map((r) => `(${r.map(sqlNumber).join(", ")})`).join(",\n")};` : "";
    runSqlText(`${eventSql}${snapshotSql}`);
  }
  return { insertedEvents: eventValues.length, insertedSnapshots: snapshotValues.length, errors };
}

function serveStatic(req, res) {
  const file = path.join(__dirname, req.url.replace(/^\/+/, ""));
  if (!file.startsWith(path.join(__dirname, "public"))) return false;
  if (!fs.existsSync(file)) return false;
  const ext = path.extname(file).toLowerCase();
  const types = {
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
  };
  res.writeHead(200, { "Content-Type": types[ext] || "text/plain; charset=utf-8" });
  res.end(fs.readFileSync(file));
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.url.startsWith("/public/") && serveStatic(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === "POST" && url.pathname === "/import") {
      const body = await collectBody(req);
      const { files } = parseMultipart(req, body);
      const csv = files.csv_file?.content || "";
      const result = importEventsFromCsv(csv);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(importPage(result));
      return;
    }
    const routes = {
      "/": dashboard,
      "/players": () => players(url),
      "/levels": levels,
      "/systems": systems,
      "/versions": versions,
      "/snapshots": snapshots,
      "/sampling": sampling,
      "/charts": charts,
      "/import": importPage,
    };
    const handler = routes[url.pathname];
    if (!handler) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(handler());
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(String(err.stack || err));
  }
});

server.listen(PORT, () => {
  console.log(`Game churn system running at http://localhost:${PORT}`);
});
