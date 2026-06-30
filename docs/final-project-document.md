# 游戏内测流失分析数据库系统项目文档

## 1. 项目概述

### 1.1 项目名称

游戏内测流失分析数据库系统。

### 1.2 项目类型

本项目属于《数据库及其实现》课程项目中的第一类：数据库应用系统，自拟题目。

### 1.3 项目背景

游戏产品在内测阶段需要通过玩家行为数据发现设计问题。例如玩家可能在某个关卡失败后退出，也可能在新手引导、强化系统、商店系统等功能入口处停止继续体验。实际业务中，策划、测试和数据分析人员不仅关心“有多少玩家流失”，还关心“玩家在哪个节点流失”“流失时玩家处于什么状态”“不同版本之间的流失情况是否发生变化”。

如果只使用 Excel 表格人工查看数据，多表关联、统计口径、样本排除、完整性约束和重复分析都比较困难。因此，本项目设计并实现一个基于 MySQL 的游戏内测流失分析数据库系统，用于管理玩家、版本、关卡、系统模块、行为事件、状态快照和流失记录等结构化数据，并提供查询和统计展示功能。

本项目不实现游戏客户端、实时游戏服务器或自动埋点采集，而是面向内测阶段已经产生或模拟产生的玩家行为数据，完成关系数据库建模、数据导入、查询统计和 Web 展示。

## 2. 系统需求分析

### 2.1 用户角色

系统面向以下用户：

| 用户角色 | 主要关注点 | 典型操作 |
|---|---|---|
| 游戏策划 | 关卡或系统设计是否导致玩家流失 | 查看关卡流失、系统流失、状态快照 |
| 测试人员 | 是否存在异常流失节点或异常行为路径 | 查看玩家路径、检查异常事件 |
| 数据分析人员 | 不同版本、渠道、设备下的流失差异 | 查看版本对比、样本说明、图表报表 |
| 管理员 | 数据是否可导入、基础数据是否完整 | 初始化数据、上传 CSV、检查数据库表 |

### 2.2 功能需求

根据期中 PPT 中确定的功能模块，系统功能划分为五类：

1. 基础数据管理  
   管理玩家、测试版本、样本组、关卡、系统模块和事件类型等基础数据。当前版本通过数据库表和初始化脚本实现基础数据维护，暂未提供网页端增删改查表单。

2. 行为数据导入  
   支持通过脚本生成模拟内测数据，也支持在 Web 页面上传行为事件 CSV。导入时系统会校验玩家、版本、事件类型、关卡和系统模块是否存在。

3. 玩家路径查询  
   支持选择单个玩家，按时间顺序查看其行为事件序列，例如登录、进入关卡、关卡失败、进入系统、退出游戏等。

4. 流失统计分析  
   支持按关卡、系统模块、测试版本统计流失情况，并支持分析玩家流失时的状态快照。

5. 报表展示  
   支持以表格和图表方式展示高流失节点、状态分布和版本对比结果。

### 2.3 主要业务流程

系统主要业务流程如下：

```text
生成或导入内测行为数据
→ 校验玩家、版本、关卡、系统模块和事件类型
→ 写入玩家行为事件表
→ 对关键行为事件记录状态快照
→ 根据规则生成流失记录
→ 执行统计查询
→ 在 Web 页面中展示结果
```

### 2.4 取样规则

本系统以某次内测期间的首次登录有效玩家作为基础样本。系统中设置了两个样本组：

| 样本组 | 对应版本 | 说明 |
|---|---|---|
| v0.1 首登有效玩家 | v0.1.0 | 首轮内测有效玩家 |
| v0.2 首登有效玩家 | v0.2.0 | 调整关卡和系统引导后的第二轮内测有效玩家 |

为了降低样本偏差，系统通过 `players.is_internal` 和 `players.is_valid_sample` 排除内部测试账号、异常样本和不属于统计范围的账号。不同分析使用不同分母：

- 版本整体流失率：以该版本有效样本玩家为分母。
- 关卡流失率：以到达该关卡的有效玩家为分母。
- 系统模块流失率：以进入该系统模块的有效玩家为分母。

这样设计可以避免把没有到达某一关卡的玩家错误计入该关卡流失率分母。

### 2.5 流失定义

系统采用基于时间窗口的规则型流失定义：

> 玩家在关键行为事件后，在设定时间窗口内没有产生后续有效行为，则判定其在该节点流失。

当前实现的流失规则包括：

| 流失类型 | 判断规则 |
|---|---|
| 关卡流失 | 关卡失败后 30 分钟内未重新进入或通过该关卡 |
| 系统流失 | 进入系统后 10 分钟内未产生核心操作 |
| 引导流失 | 新手引导中断后 30 分钟内未继续引导 |
| 登录流失 | 退出游戏后 24 小时内未再次登录 |

当前课程演示版本中，流失记录由数据生成脚本根据规则写入 `churn_records` 表。若后续产品化，可设计 `churn_rules` 表，将流失类型、关键事件、后续有效事件和时间窗口配置化。

## 3. 数据库概念模型设计

### 3.1 主要实体

系统主要实体包括：

| 实体 | 说明 | 主要属性 |
|---|---|---|
| GameVersion 测试版本 | 区分不同内测版本 | 版本 ID、版本号、发布时间、说明 |
| SampleCohort 样本组 | 记录取样范围和观察条件 | 样本组 ID、样本名称、时间范围、取样规则 |
| Player 玩家 | 行为数据主体 | 玩家 ID、昵称、注册时间、渠道、设备档位、样本状态 |
| Level 关卡 | 支持关卡维度分析 | 关卡 ID、关卡名称、章节、难度 |
| GameSystem 系统模块 | 支持功能模块流失分析 | 系统 ID、系统名称、开启等级、核心操作 |
| EventType 事件类型 | 规范行为事件类型 | 类型 ID、事件编码、事件名称、事件类别 |
| PlayerEvent 玩家行为事件 | 记录玩家一次行为 | 事件 ID、玩家 ID、版本 ID、事件类型、事件时间 |
| StateSnapshot 状态快照 | 记录关键事件发生时玩家状态 | 快照 ID、事件 ID、等级、时长、资源、失败次数 |
| ChurnRecord 流失记录 | 保存流失判断结果 | 流失 ID、玩家 ID、关键事件 ID、流失类型、流失原因 |

### 3.2 实体联系

核心联系包括：

- 一个测试版本可以对应多个样本组：`GameVersion 1:n SampleCohort`
- 一个样本组包含多个玩家：`SampleCohort 1:n Player`
- 一个玩家可以产生多条行为事件：`Player 1:n PlayerEvent`
- 一个版本可以对应多条行为事件：`GameVersion 1:n PlayerEvent`
- 一个关卡可以关联多条行为事件：`Level 1:n PlayerEvent`
- 一个系统模块可以关联多条行为事件：`GameSystem 1:n PlayerEvent`
- 一个事件类型可以对应多条行为事件：`EventType 1:n PlayerEvent`
- 一条关键行为事件可以对应一条状态快照：`PlayerEvent 1:1 StateSnapshot`
- 一个玩家可以产生多条流失记录：`Player 1:n ChurnRecord`
- 一条流失记录关联一条关键行为事件：`PlayerEvent 1:n ChurnRecord`

### 3.3 ER 模型说明

系统 ER 模型以 `PlayerEvent` 为中心。玩家、版本、关卡、系统模块和事件类型都通过行为事件连接起来；状态快照用于补充关键行为发生时的玩家状态；流失记录用于保存系统根据行为序列和时间窗口规则生成的分析结果。

简化 ER 关系如下：

```text
GameVersion 1 ---- n SampleCohort 1 ---- n Player
Player 1 ---- n PlayerEvent n ---- 1 EventType
PlayerEvent n ---- 1 GameVersion
PlayerEvent n ---- 1 Level
PlayerEvent n ---- 1 GameSystem
PlayerEvent 1 ---- 1 StateSnapshot
Player 1 ---- n ChurnRecord n ---- 1 PlayerEvent
```

## 4. 数据库设计

### 4.1 数据库基本信息

- 数据库名称：`game_churn_db`
- 字符集：`utf8mb4`
- 排序规则：`utf8mb4_0900_ai_ci`
- 存储引擎：InnoDB

选择 `utf8mb4` 是为了支持中文昵称、关卡名、系统名、事件描述等内容。

### 4.2 关系模式

主要关系模式如下：

```text
game_versions(version_id, version_name, release_time, description)

sample_cohorts(cohort_id, cohort_name, version_id, start_time, end_time,
               sample_rule, observation_note)

players(player_id, nickname, register_time, channel, device_tier,
        is_internal, is_valid_sample, cohort_id, status)

levels(level_id, level_name, chapter_no, difficulty, expected_duration_minutes)

game_systems(system_id, system_name, unlock_level, core_action_event)

event_types(event_type_id, event_code, event_name, event_category, is_key_event)

player_events(event_id, player_id, version_id, level_id, system_id,
              event_type_id, event_time, event_detail)

state_snapshots(snapshot_id, event_id, player_level, play_duration_minutes,
                coin_count, stamina_count, fail_count, combat_power,
                device_fps, network_ms)

churn_records(churn_id, player_id, event_id, version_id, level_id, system_id,
              churn_type, churn_time, churn_reason, rule_window_minutes,
              confidence)
```

### 4.3 主键与外键

主要主键：

- `game_versions.version_id`
- `sample_cohorts.cohort_id`
- `players.player_id`
- `levels.level_id`
- `game_systems.system_id`
- `event_types.event_type_id`
- `player_events.event_id`
- `state_snapshots.snapshot_id`
- `churn_records.churn_id`

主要外键：

- `sample_cohorts.version_id` 引用 `game_versions.version_id`
- `players.cohort_id` 引用 `sample_cohorts.cohort_id`
- `player_events.player_id` 引用 `players.player_id`
- `player_events.version_id` 引用 `game_versions.version_id`
- `player_events.level_id` 引用 `levels.level_id`
- `player_events.system_id` 引用 `game_systems.system_id`
- `player_events.event_type_id` 引用 `event_types.event_type_id`
- `state_snapshots.event_id` 引用 `player_events.event_id`
- `churn_records.player_id` 引用 `players.player_id`
- `churn_records.event_id` 引用 `player_events.event_id`

### 4.4 完整性约束

实体完整性：

- 每张表设置主键。
- 关键字段设置 `NOT NULL`。
- 版本号、系统名称、事件编码设置唯一约束。

参照完整性：

- 行为事件必须引用真实玩家、版本和事件类型。
- 关卡事件引用真实关卡。
- 系统事件引用真实系统模块。
- 状态快照必须引用真实行为事件。
- 流失记录必须引用真实玩家和真实关键事件。

检查完整性：

- 玩家等级不能小于 1。
- 游戏时长、金币、体力、失败次数不能为负。
- 章节编号、预期时长、系统开启等级必须大于 0。
- 枚举字段限制取值范围，例如设备档位、玩家状态、流失类型。

### 4.5 视图设计

系统设计了三个视图：

| 视图 | 作用 |
|---|---|
| `v_valid_players` | 筛选非内部账号且有效样本玩家 |
| `v_event_detail` | 关联行为事件、玩家、版本、关卡、系统和事件类型，便于展示玩家路径 |
| `v_churn_detail` | 关联流失记录、玩家、版本、关卡和系统，便于展示流失统计 |

### 4.6 范式说明

系统将玩家、版本、样本组、关卡、系统模块、事件类型等基础信息拆分为独立表，行为事件表只保存外键引用，避免重复存储玩家昵称、版本号、关卡名和事件名称。这种设计减少了数据冗余，也避免了更新异常。例如修改关卡名称时，只需要修改 `levels` 表中的一行，而不需要修改所有行为事件记录。

## 5. 功能设计与模块划分

系统按照 PPT 中确定的五个模块实现。

### 5.1 基础数据管理模块

该模块对应玩家、版本、样本组、关卡、系统模块和事件类型等基础表。当前版本通过 SQL 脚本和模拟数据生成脚本维护基础数据，支持通过 MySQL Workbench 或 SQL 文件查看和修改。

### 5.2 行为数据导入模块

该模块支持两种导入方式：

- 运行 `scripts/seed.js` 生成模拟内测数据并导入 MySQL。
- 在 `/import` 页面上传行为事件 CSV，系统校验基础数据后写入 `player_events`，如果包含完整状态字段，也写入 `state_snapshots`。

### 5.3 玩家路径查询模块

该模块对应 `/players` 页面。用户可以选择玩家，系统按事件时间展示该玩家行为序列，用于分析单个玩家的体验路径。

### 5.4 流失统计分析模块

该模块包括：

- `/levels`：按关卡统计到达人数、流失人数和流失率。
- `/systems`：按系统模块统计进入人数、流失人数和流失率。
- `/versions`：对比不同测试版本的整体流失率和第 3 关专项表现。
- `/snapshots`：统计流失时玩家等级、游戏时长、金币、体力、失败次数等状态均值。
- `/sampling`：展示取样规则和观察条件。

### 5.5 报表展示模块

该模块包括表格展示和图表展示：

- 表格页面展示详细统计结果。
- `/charts` 页面使用原生 Canvas 展示关卡流失率、系统模块流失率和版本整体流失率。

## 6. 系统实现

### 6.1 技术栈

- 数据库：MySQL 8.4
- 后端：Node.js 标准库 HTTP 服务
- 前端：HTML、CSS、原生 JavaScript、Canvas
- 数据导入：Node.js 脚本生成 SQL，Web 页面解析 CSV

系统不依赖 npm 第三方包，便于在课程项目环境中快速运行。

### 6.2 文件结构

代码目录位于：

```text
提交包解压后的 game-churn-system 目录
```

主要文件如下：

```text
game-churn-system/
  server.js                         Web 服务入口
  README.md                         项目说明
  .env.example                      数据库连接配置示例
  sql/
    create_database_and_user.sql    创建数据库和项目用户
    schema.sql                      建表脚本、约束、视图
    seed.generated.sql              生成后的模拟数据 SQL
  scripts/
    db.js                           MySQL 命令行访问封装
    seed.js                         模拟数据生成和导入脚本
  public/
    styles.css                      页面样式
    charts.js                       Canvas 图表脚本
    events_import_sample.csv        CSV 导入示例
    events_import_sample_excel.csv  Excel 友好版 CSV 示例
  docs/
    final-project-document.md       本项目文档
    install-use-test-guide.md       安装、使用、测试说明
    submission-file-list.md         提交文件清单
```

### 6.3 数据规模

当前模拟数据规模如下：

| 数据项 | 数量 |
---|---:|
| 玩家 | 160 |
| 有效样本玩家 | 153 |
| 行为事件 | 2364 |
| 状态快照 | 357 |
| 流失记录 | 97 |

### 6.4 页面实现

系统提供以下页面：

| 页面 | 路径 | 功能 |
|---|---|---|
| 总览 | `/` | 展示核心数据规模和高流失节点 |
| 玩家路径 | `/players` | 查看单个玩家行为时间线 |
| 关卡流失 | `/levels` | 按关卡统计流失率 |
| 系统流失 | `/systems` | 按系统模块统计流失率 |
| 版本对比 | `/versions` | 对比不同版本整体流失情况 |
| 状态快照 | `/snapshots` | 分析流失时玩家状态 |
| 样本说明 | `/sampling` | 展示取样规则和观察条件 |
| 图表报表 | `/charts` | 展示图表化流失率 |
| CSV 导入 | `/import` | 上传行为事件 CSV |

## 7. 系统测试

### 7.1 数据库初始化测试

运行 `scripts/seed.js` 后，系统能够成功重建数据库表并导入模拟数据。导入结果包括玩家、行为事件、状态快照和流失记录。

### 7.2 页面访问测试

已测试以下页面均可访问：

```text
/
/players?id=1001
/levels
/systems
/versions
/snapshots
/sampling
/charts
/import
```

### 7.3 CSV 导入测试

使用 `public/events_import_sample.csv` 上传测试，系统能够校验并导入行为事件；如果 CSV 中包含完整状态字段，也能够同步写入状态快照。

### 7.4 中文支持测试

数据库使用 `utf8mb4` 字符集，系统页面使用 UTF-8 编码，可以正常显示中文玩家昵称、关卡名、系统名和事件描述。CSV 示例提供 UTF-8 文件和 Excel 友好版文件。

## 8. 项目边界与后续改进

当前版本已经完成课程项目可演示 MVP，覆盖数据库设计、建表、模拟数据导入、CSV 行为数据导入、查询统计和 Web 展示闭环。

后续可改进方向包括：

- 网页端基础数据增删改查表单。
- 用户登录和权限管理。
- 接入真实游戏服务器日志。
- 将流失规则配置化，设计 `churn_rules` 表。
- 面向大规模数据增加性能优化和索引策略。
