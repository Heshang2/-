const fs = require("node:fs");
const path = require("node:path");
const { runSqlText, projectRoot } = require("./db");

let seed = 20260622;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}
function dt(base, minutes) {
  const d = new Date(base.getTime() + minutes * 60000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function q(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}
function insert(table, columns, rows) {
  if (!rows.length) return "";
  const chunks = [];
  for (let i = 0; i < rows.length; i += 500) {
    const part = rows.slice(i, i + 500);
    chunks.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES\n${part.map((r) => `(${r.map(q).join(", ")})`).join(",\n")};`);
  }
  return chunks.join("\n\n");
}
function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

const versions = [
  [1, "v0.1.0", "2026-05-01 10:00:00", "首轮内测版本，关卡3难度偏高"],
  [2, "v0.2.0", "2026-05-08 10:00:00", "调整关卡3难度，优化强化系统引导"],
];
const cohorts = [
  [1, "v0.1 首登有效玩家", 1, "2026-05-01 10:00:00", "2026-05-03 23:59:59", "首次登录且非内部账号，排除闪退和重复设备样本", "玩家知道处于内测环境，结论用于定位风险，不直接等同正式服流失原因"],
  [2, "v0.2 首登有效玩家", 2, "2026-05-08 10:00:00", "2026-05-10 23:59:59", "首次登录且非内部账号，排除闪退和重复设备样本", "保持埋点口径一致，用于和 v0.1 做版本对比"],
];
const levels = [
  [1, "训练平原", 1, "easy", 4],
  [2, "林地遭遇", 1, "normal", 6],
  [3, "废弃矿洞", 1, "hard", 8],
  [4, "城门突袭", 2, "normal", 7],
  [5, "遗迹守卫", 2, "hard", 10],
];
const systems = [
  [1, "新手引导", 1, "tutorial_step_done"],
  [2, "强化系统", 3, "enhance_attempt"],
  [3, "商店系统", 4, "purchase_item"],
];
const eventTypes = [
  [1, "login", "登录游戏", "session", false],
  [2, "logout", "正常登出", "session", false],
  [3, "enter_level", "进入关卡", "level", false],
  [4, "pass_level", "通过关卡", "level", false],
  [5, "fail_level", "关卡失败", "level", true],
  [6, "retry_level", "重试关卡", "level", false],
  [7, "quit_game", "退出游戏", "session", true],
  [8, "enter_system", "进入系统", "system", true],
  [9, "exit_system", "离开系统", "system", false],
  [10, "enhance_attempt", "尝试强化", "system", false],
  [11, "enhance_success", "强化成功", "system", false],
  [12, "purchase_item", "购买道具", "system", false],
  [13, "tutorial_step_done", "完成引导步骤", "tutorial", false],
  [14, "tutorial_abort", "引导中断", "tutorial", true],
];
const eventTypeId = Object.fromEntries(eventTypes.map(([id, code]) => [code, id]));

const channels = ["TapTap", "Bilibili", "Official", "QQGroup"];
const tiers = ["low", "mid", "high"];
const players = [];
const events = [];
const snapshots = [];
const churns = [];
let eventId = 50000;
let snapshotId = 90000;
let churnId = 30000;

function addEvent(player, code, time, levelId, systemId, detail) {
  eventId += 1;
  events.push([eventId, player.player_id, player.version_id, levelId, systemId, eventTypeId[code], dt(time, 0), detail || null]);
  return eventId;
}
function addSnapshot(eventIdValue, state) {
  snapshotId += 1;
  snapshots.push([
    snapshotId,
    eventIdValue,
    state.playerLevel,
    state.duration,
    state.coin,
    state.stamina,
    state.failCount,
    state.power,
    state.fps,
    state.network,
  ]);
}
function addChurn(player, eventIdValue, time, type, levelId, systemId, reason, windowMinutes) {
  churnId += 1;
  churns.push([churnId, player.player_id, eventIdValue, player.version_id, levelId, systemId, type, dt(time, 0), reason, windowMinutes, "rule_based"]);
  player.churned = true;
}

for (let i = 1; i <= 160; i++) {
  const versionId = i <= 80 ? 1 : 2;
  const cohortId = versionId;
  const internal = i % 37 === 0;
  const invalid = i % 41 === 0;
  const start = versionId === 1 ? new Date("2026-05-01T10:00:00") : new Date("2026-05-08T10:00:00");
  const register = addMinutes(start, Math.floor(rand() * 60 * 48));
  const player = {
    player_id: 1000 + i,
    nickname: `测试玩家${String(i).padStart(3, "0")}`,
    register,
    channel: pick(channels),
    tier: pick(tiers),
    internal,
    valid: !internal && !invalid,
    cohort_id: cohortId,
    version_id: versionId,
    churned: false,
  };
  players.push(player);
}

for (const player of players) {
  if (!player.valid) continue;
  let t = addMinutes(player.register, Math.floor(rand() * 10));
  const state = {
    playerLevel: 1,
    duration: 0,
    coin: 300 + Math.floor(rand() * 250),
    stamina: 60,
    failCount: 0,
    power: 800,
    fps: player.tier === "low" ? 32 : player.tier === "mid" ? 48 : 60,
    network: player.tier === "low" ? 95 + Math.floor(rand() * 60) : 35 + Math.floor(rand() * 70),
  };

  addEvent(player, "login", t, null, null, "首次登录内测包");

  const tutorialAbortChance = player.version_id === 1 ? 0.09 : 0.05;
  for (let step = 1; step <= 3; step++) {
    t = addMinutes(t, 2 + Math.floor(rand() * 2));
    state.duration += 2;
    if (step === 2 && rand() < tutorialAbortChance) {
      const abortId = addEvent(player, "tutorial_abort", t, null, 1, `新手引导第${step}步中断`);
      addSnapshot(abortId, state);
      addChurn(player, abortId, addMinutes(t, 30), "tutorial_churn", null, 1, "新手引导中断后30分钟内未继续引导", 30);
      break;
    }
    addEvent(player, "tutorial_step_done", t, null, 1, `完成新手引导第${step}步`);
  }
  if (player.churned) continue;

  for (const [levelId, , , difficulty, expectedMinutes] of levels) {
    t = addMinutes(t, 2 + Math.floor(rand() * 3));
    state.duration += 2;
    state.stamina = Math.max(0, state.stamina - 6);
    addEvent(player, "enter_level", t, levelId, null, `进入第${levelId}关`);

    t = addMinutes(t, expectedMinutes + Math.floor(rand() * 3));
    state.duration += expectedMinutes;
    const baseFail = difficulty === "hard" ? 0.38 : difficulty === "normal" ? 0.2 : 0.08;
    const vPenalty = player.version_id === 1 && levelId === 3 ? 0.22 : 0;
    const failChance = Math.min(0.78, baseFail + vPenalty + (player.tier === "low" ? 0.05 : 0));

    if (rand() < failChance) {
      state.failCount += 1;
      state.coin = Math.max(0, state.coin - 15);
      const failEventId = addEvent(player, "fail_level", t, levelId, null, `第${levelId}关失败`);
      addSnapshot(failEventId, state);
      const churnChance = (player.version_id === 1 && levelId === 3) ? 0.55 : difficulty === "hard" ? 0.32 : 0.18;
      if (rand() < churnChance) {
        t = addMinutes(t, 2 + Math.floor(rand() * 5));
        const quitEventId = addEvent(player, "quit_game", t, levelId, null, "失败后退出游戏");
        addSnapshot(quitEventId, state);
        addChurn(player, failEventId, addMinutes(t, 30), "level_churn", levelId, null, `关卡失败后30分钟内未重新进入第${levelId}关`, 30);
        break;
      }
      t = addMinutes(t, 4);
      state.duration += 4;
      addEvent(player, "retry_level", t, levelId, null, `重试第${levelId}关`);
      t = addMinutes(t, expectedMinutes);
      state.duration += expectedMinutes;
    }

    state.playerLevel += 1;
    state.power += 180 + Math.floor(rand() * 60);
    state.coin += 80;
    addEvent(player, "pass_level", t, levelId, null, `通过第${levelId}关`);

    if (levelId === 3) {
      t = addMinutes(t, 3);
      const enterSystemId = addEvent(player, "enter_system", t, null, 2, "进入强化系统");
      addSnapshot(enterSystemId, state);
      const systemChurnChance = player.version_id === 1 ? 0.22 : 0.11;
      if (rand() < systemChurnChance) {
        t = addMinutes(t, 3);
        addEvent(player, "exit_system", t, null, 2, "未进行强化即离开");
        const quitId = addEvent(player, "quit_game", addMinutes(t, 2), null, 2, "系统入口后退出");
        addSnapshot(quitId, state);
        addChurn(player, enterSystemId, addMinutes(t, 10), "system_churn", null, 2, "进入强化系统后10分钟内未产生核心操作", 10);
        break;
      }
      t = addMinutes(t, 3);
      state.coin = Math.max(0, state.coin - 120);
      addEvent(player, "enhance_attempt", t, null, 2, "尝试强化武器");
      t = addMinutes(t, 1);
      state.power += 120;
      addEvent(player, "enhance_success", t, null, 2, "强化成功");
    }
  }

  if (!player.churned && rand() < 0.18) {
    t = addMinutes(t, 3);
    const quitEventId = addEvent(player, "quit_game", t, null, null, "完成体验后退出");
    addSnapshot(quitEventId, state);
    addChurn(player, quitEventId, addMinutes(t, 24 * 60), "login_churn", null, null, "退出游戏后24小时内未再次登录", 1440);
  }
}

const playerRows = players.map((p) => [
  p.player_id,
  p.nickname,
  dt(p.register, 0),
  p.channel,
  p.tier,
  p.internal,
  p.valid,
  p.cohort_id,
  !p.valid ? "excluded" : p.churned ? "churned" : "active",
]);

const sqlParts = [
  fs.readFileSync(path.join(projectRoot, "sql", "schema.sql"), "utf8"),
  insert("game_versions", ["version_id", "version_name", "release_time", "description"], versions),
  insert("sample_cohorts", ["cohort_id", "cohort_name", "version_id", "start_time", "end_time", "sample_rule", "observation_note"], cohorts),
  insert("players", ["player_id", "nickname", "register_time", "channel", "device_tier", "is_internal", "is_valid_sample", "cohort_id", "status"], playerRows),
  insert("levels", ["level_id", "level_name", "chapter_no", "difficulty", "expected_duration_minutes"], levels),
  insert("game_systems", ["system_id", "system_name", "unlock_level", "core_action_event"], systems),
  insert("event_types", ["event_type_id", "event_code", "event_name", "event_category", "is_key_event"], eventTypes),
  insert("player_events", ["event_id", "player_id", "version_id", "level_id", "system_id", "event_type_id", "event_time", "event_detail"], events),
  insert("state_snapshots", ["snapshot_id", "event_id", "player_level", "play_duration_minutes", "coin_count", "stamina_count", "fail_count", "combat_power", "device_fps", "network_ms"], snapshots),
  insert("churn_records", ["churn_id", "player_id", "event_id", "version_id", "level_id", "system_id", "churn_type", "churn_time", "churn_reason", "rule_window_minutes", "confidence"], churns),
];

const outPath = path.join(projectRoot, "sql", "seed.generated.sql");
fs.writeFileSync(outPath, sqlParts.join("\n\n"), "utf8");
runSqlText(sqlParts.join("\n\n"));

console.log(JSON.stringify({
  players: playerRows.length,
  validPlayers: playerRows.filter((p) => p[6]).length,
  events: events.length,
  snapshots: snapshots.length,
  churnRecords: churns.length,
  seedSql: outPath,
}, null, 2));
