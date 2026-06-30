# 系统安装、使用与测试说明

## 1. 环境要求

运行本系统需要：

- Windows 系统
- MySQL Server 8.x
- Node.js
- 浏览器，例如 Edge、Chrome

本项目开发环境中使用：

- MySQL Server 8.4.9
- Node.js 24.14.0
- MySQL Workbench 8.0 CE

## 2. 代码文件位置

项目代码目录：

```text
提交包解压后的 game-churn-system 目录
```

本项目开发机上的路径为：

```text
D:\Learning\Sql\game-churn-system
```

核心代码文件：

```text
server.js
scripts\db.js
scripts\seed.js
sql\schema.sql
sql\create_database_and_user.sql
public\styles.css
public\charts.js
```

## 3. 数据库安装与准备

### 3.1 安装 MySQL

如果电脑没有安装 MySQL，可以安装 MySQL Community Server。Windows 下可以使用 MySQL Installer 或 winget。

### 3.2 启动 MySQL

如果 MySQL 已注册为 Windows 服务，可以直接启动服务。

如果没有注册服务，可以使用控制台方式启动：

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe' --defaults-file='C:\ProgramData\MySQL\MySQL Server 8.4\my.ini' --console
```

保持这个窗口打开。

### 3.3 创建数据库和项目用户

使用 root 用户登录 MySQL 后，执行：

```sql
CREATE DATABASE IF NOT EXISTS game_churn_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'game_churn'@'localhost'
  IDENTIFIED BY 'GameChurn@2026';

GRANT ALL PRIVILEGES ON game_churn_db.* TO 'game_churn'@'localhost';
FLUSH PRIVILEGES;
```

项目中也提供了脚本：

```text
sql/create_database_and_user.sql
```

## 4. 配置数据库连接

默认连接信息：

```text
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=game_churn
MYSQL_PASSWORD=GameChurn@2026
MYSQL_DATABASE=game_churn_db
```

如果本机路径或密码不同，可以复制 `.env.example` 为 `.env` 后修改。

## 5. 初始化数据库表和模拟数据

进入项目目录：

```powershell
cd <提交包解压目录>\game-churn-system
```

运行：

```powershell
node scripts\seed.js
```

如果当前环境没有全局 `node` 命令，也可以使用本机 Codex 运行时 Node：

```powershell
& 'C:\Users\15211\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\seed.js
```

该命令会执行以下操作：

- 重建数据库表结构。
- 写入基础数据。
- 生成模拟玩家、行为事件、状态快照和流失记录。
- 生成 `sql/seed.generated.sql`。

## 6. 启动 Web 系统

进入项目目录后运行：

```powershell
node server.js
```

或：

```powershell
& 'C:\Users\15211\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' server.js
```

浏览器访问：

```text
http://localhost:3000
```

## 7. 使用说明

### 7.1 总览

访问：

```text
http://localhost:3000/
```

查看有效样本玩家、行为事件、状态快照、流失记录等核心指标。

### 7.2 玩家路径

访问：

```text
http://localhost:3000/players
```

选择左侧玩家，查看右侧行为时间线。

### 7.3 关卡流失

访问：

```text
http://localhost:3000/levels
```

查看各关卡到达人数、流失人数和流失率。

### 7.4 系统流失

访问：

```text
http://localhost:3000/systems
```

查看新手引导、强化系统、商店系统等模块的流失情况。

### 7.5 版本对比

访问：

```text
http://localhost:3000/versions
```

比较 `v0.1.0` 和 `v0.2.0` 的整体流失率和第 3 关专项表现。

### 7.6 状态快照

访问：

```text
http://localhost:3000/snapshots
```

查看流失时玩家平均等级、游戏时长、金币、体力、失败次数等状态。

### 7.7 样本说明

访问：

```text
http://localhost:3000/sampling
```

查看样本组、取样规则、有效样本和观察条件。

### 7.8 图表报表

访问：

```text
http://localhost:3000/charts
```

查看关卡、系统模块和版本流失率图表。

### 7.9 CSV 导入

访问：

```text
http://localhost:3000/import
```

上传行为事件 CSV。系统会校验玩家、版本、事件类型、关卡和系统模块是否存在，校验通过后写入 `player_events`。如果 CSV 包含完整状态字段，也会写入 `state_snapshots`。

示例文件：

```text
public/events_import_sample.csv
public/events_import_sample_excel.csv
```

CSV 必填字段：

```text
player_id,version_id,event_code,event_time
```

可选字段：

```text
level_id,system_id,event_detail,
player_level,play_duration_minutes,coin_count,stamina_count,
fail_count,combat_power,device_fps,network_ms
```

## 8. 测试方法

### 8.1 检查数据库连接

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' -ugame_churn -pGameChurn@2026 -D game_churn_db -e "SELECT VERSION(), DATABASE();"
```

### 8.2 检查数据量

```sql
SELECT COUNT(*) FROM players;
SELECT COUNT(*) FROM player_events;
SELECT COUNT(*) FROM state_snapshots;
SELECT COUNT(*) FROM churn_records;
```

### 8.3 检查页面

启动 `server.js` 后访问：

```text
/
/players
/levels
/systems
/versions
/snapshots
/sampling
/charts
/import
```

若页面正常返回并显示数据，说明系统运行成功。

## 9. 常见问题

### 9.1 Workbench 出现版本警告

如果 MySQL Workbench 提示 MySQL Server 8.4.9 不是完全兼容版本，可以点击 `Continue Anyway`。该警告不是连接失败，查看表结构和执行 SQL 通常不受影响。

### 9.2 Excel 打开 CSV 中文乱码

优先使用 `events_import_sample_excel.csv`，该文件为 Excel 友好的 UTF-8 with BOM 格式。也可以在 Excel 中通过“数据 → 自文本/CSV → 文件原点选择 UTF-8”导入。

### 9.3 修改取样规则

取样规则保存在：

```text
sample_cohorts
players.is_internal
players.is_valid_sample
players.cohort_id
```

可以在 MySQL Workbench 中修改这些字段。

### 9.4 修改流失规则

当前课程演示版本中，流失规则写在：

```text
scripts/seed.js
```

修改规则后重新运行 `scripts\seed.js`，即可重新生成流失记录。
