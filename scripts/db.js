const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");

function loadEnv() {
  const envPath = path.join(projectRoot, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv();

const config = {
  mysqlBin: process.env.MYSQL_BIN || "C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysql.exe",
  host: process.env.MYSQL_HOST || "localhost",
  port: process.env.MYSQL_PORT || "3306",
  user: process.env.MYSQL_USER || "game_churn",
  password: process.env.MYSQL_PASSWORD || "GameChurn@2026",
  database: process.env.MYSQL_DATABASE || "game_churn_db",
};

function mysqlArgs(database = config.database, extra = []) {
  const args = [
    "-h", config.host,
    "-P", String(config.port),
    `-u${config.user}`,
    "--default-character-set=utf8mb4",
  ];
  if (database) args.push("-D", database);
  return args.concat(extra);
}

function runSqlText(sql, options = {}) {
  const args = mysqlArgs(options.database, options.extra || []);
  return execFileSync(config.mysqlBin, args, {
    input: sql,
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 16,
    env: { ...process.env, MYSQL_PWD: config.password },
  });
}

function query(sql) {
  const out = execFileSync(config.mysqlBin, mysqlArgs(config.database, [
    "--batch",
    "--raw",
    "-e",
    sql,
  ]), {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 16,
    env: { ...process.env, MYSQL_PWD: config.password },
  }).trim();
  if (!out) return [];
  const lines = out.split(/\r?\n/);
  const headers = lines.shift().split("\t");
  return lines.filter(Boolean).map((line) => {
    const cells = line.split("\t");
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cells[i] === "NULL" ? "" : (cells[i] ?? "");
    });
    return row;
  });
}

function scalar(sql, key = "value") {
  const rows = query(sql);
  if (!rows.length) return "";
  return rows[0][key] ?? Object.values(rows[0])[0] ?? "";
}

module.exports = {
  config,
  projectRoot,
  query,
  runSqlText,
  scalar,
};
