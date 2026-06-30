# 游戏内测流失分析数据库系统

这是《数据库及其实现》课程项目的可演示 MVP。系统使用 MySQL 存储游戏内测玩家行为数据，支持 CSV 行为数据导入、玩家路径查询、关卡/系统流失统计、版本对比、状态快照分析、图表报表和样本说明。

## 技术栈

- MySQL 8.4
- Node.js 标准库 HTTP 服务
- 无需安装 npm 第三方依赖

## 数据库连接

默认连接信息：

```text
database: game_churn_db
user: game_churn
password: GameChurn@2026
host: localhost
port: 3306
```

如果需要修改，复制 `.env.example` 为 `.env` 后调整配置。

## 启动 MySQL

如果 MySQL 尚未注册为 Windows 服务，先在一个终端中运行：

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe' --defaults-file='C:\ProgramData\MySQL\MySQL Server 8.4\my.ini' --console
```

保持该窗口打开。

## 初始化数据

在项目目录运行：

```powershell
node scripts\seed.js
```

脚本会执行：

- 重建数据库表
- 生成模拟内测数据
- 写入行为事件、状态快照和流失记录
- 输出 `sql/seed.generated.sql` 作为可检查的 SQL 数据文件

## 启动 Web 系统

```powershell
node server.js
```

浏览器打开：

```text
http://localhost:3000
```

## 主要页面

- 总览：有效样本、行为事件、状态快照、流失记录
- 玩家路径：查看单个玩家的行为时间线
- 关卡流失：按关卡统计到达人数、流失人数和流失率
- 系统流失：按系统模块统计流失
- 版本对比：比较 v0.1 和 v0.2 的流失情况
- 状态快照：分析流失时玩家等级、时长、资源等状态
- 样本说明：展示取样规则、排除规则和观察条件
- 图表报表：使用原生 Canvas 展示关卡、系统和版本流失率
- CSV 导入：上传行为事件 CSV，写入 `player_events` 和可选的 `state_snapshots`

## CSV 导入格式

页面入口：

```text
http://localhost:3000/import
```

必填列：

```text
player_id,version_id,event_code,event_time
```

可选列：

```text
level_id,system_id,event_detail,
player_level,play_duration_minutes,coin_count,stamina_count,
fail_count,combat_power,device_fps,network_ms
```

示例文件：

```text
public/events_import_sample.csv
```

如果 CSV 中填写完整状态快照字段，系统会同步写入 `state_snapshots` 表。

## 流失定义

系统采用基于时间窗口的规则定义：

- 关卡流失：关卡失败后 30 分钟内未重新进入或通过该关卡
- 系统流失：进入系统后 10 分钟内未产生核心操作
- 引导流失：新手引导中断后 30 分钟内未继续引导
- 登录流失：退出游戏后 24 小时内未再次登录

## 项目边界

本系统不实现真实游戏服务器、实时埋点采集或复杂预测模型。它聚焦数据库课程要求中的关系建模、完整性约束、数据导入、查询统计和可演示应用闭环。
