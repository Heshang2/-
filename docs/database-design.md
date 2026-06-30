# 数据库设计说明

## 1. 数据库基本信息

- 数据库名称：`game_churn_db`
- 字符集：`utf8mb4`
- 排序规则：`utf8mb4_0900_ai_ci`
- 存储引擎：InnoDB

选择 `utf8mb4` 是为了支持中文、英文和常见符号，避免玩家昵称、关卡名称、系统名称等内容出现乱码。

## 2. 表结构说明

### 2.1 game_versions

测试版本表，用于区分不同内测版本。

主要字段：

- `version_id`：版本 ID，主键。
- `version_name`：版本号，唯一。
- `release_time`：发布时间。
- `description`：版本说明。

### 2.2 sample_cohorts

样本组表，用于记录取样范围和观察条件。

主要字段：

- `cohort_id`：样本组 ID，主键。
- `cohort_name`：样本组名称。
- `version_id`：关联测试版本。
- `start_time` / `end_time`：样本观察时间范围。
- `sample_rule`：取样规则。
- `observation_note`：观察条件说明。

### 2.3 players

玩家表，用于记录玩家基础信息和样本属性。

主要字段：

- `player_id`：玩家 ID，主键。
- `nickname`：玩家昵称。
- `register_time`：注册时间。
- `channel`：渠道。
- `device_tier`：设备档位，取值为 `low`、`mid`、`high`。
- `is_internal`：是否内部测试账号。
- `is_valid_sample`：是否有效样本。
- `cohort_id`：所属样本组。
- `status`：玩家状态，取值为 `active`、`churned`、`excluded`。

### 2.4 levels

关卡表，用于记录关卡基础信息。

主要字段：

- `level_id`：关卡 ID，主键。
- `level_name`：关卡名称。
- `chapter_no`：章节编号。
- `difficulty`：难度，取值为 `easy`、`normal`、`hard`。
- `expected_duration_minutes`：预期通关时长。

### 2.5 game_systems

系统模块表，用于记录游戏中的功能系统。

主要字段：

- `system_id`：系统 ID，主键。
- `system_name`：系统名称，唯一。
- `unlock_level`：开启等级。
- `core_action_event`：系统核心操作事件。

### 2.6 event_types

事件类型表，用于统一行为事件的名称和分类。

主要字段：

- `event_type_id`：事件类型 ID，主键。
- `event_code`：事件编码，唯一。
- `event_name`：事件中文名称。
- `event_category`：事件类别。
- `is_key_event`：是否关键事件。

### 2.7 player_events

玩家行为事件表，是系统核心事实表。每一行表示玩家发生的一次行为。

主要字段：

- `event_id`：事件 ID，主键。
- `player_id`：玩家 ID，外键。
- `version_id`：版本 ID，外键。
- `level_id`：关卡 ID，可为空。
- `system_id`：系统模块 ID，可为空。
- `event_type_id`：事件类型 ID，外键。
- `event_time`：事件发生时间。
- `event_detail`：事件补充说明。

### 2.8 state_snapshots

状态快照表，用于记录关键事件发生时玩家的状态。

主要字段：

- `snapshot_id`：快照 ID，主键。
- `event_id`：关联行为事件，唯一外键。
- `player_level`：玩家等级。
- `play_duration_minutes`：累计游戏时长。
- `coin_count`：金币数量。
- `stamina_count`：体力数量。
- `fail_count`：失败次数。
- `combat_power`：战力。
- `device_fps`：设备帧率。
- `network_ms`：网络延迟。

### 2.9 churn_records

流失记录表，用于保存系统根据规则生成的流失判断结果。

主要字段：

- `churn_id`：流失记录 ID，主键。
- `player_id`：玩家 ID，外键。
- `event_id`：导致流失的关键事件 ID，外键。
- `version_id`：版本 ID，外键。
- `level_id`：关卡 ID，可为空。
- `system_id`：系统模块 ID，可为空。
- `churn_type`：流失类型。
- `churn_time`：流失判断时间。
- `churn_reason`：流失原因。
- `rule_window_minutes`：规则时间窗口。
- `confidence`：判断方式。

## 3. 视图说明

### 3.1 v_valid_players

有效玩家视图，筛选非内部账号且有效样本玩家。

### 3.2 v_event_detail

行为事件明细视图，关联玩家、版本、关卡、系统模块和事件类型，用于页面展示玩家路径。

### 3.3 v_churn_detail

流失记录明细视图，关联玩家、版本、关卡和系统模块，用于流失统计展示。

## 4. 完整性约束

实体完整性：

- 每张表均设置主键。
- 关键字段设置 `NOT NULL`。
- 版本号、系统名称、事件编码等字段设置唯一约束。

参照完整性：

- 行为事件必须引用真实玩家、版本和事件类型。
- 关卡事件引用真实关卡。
- 系统事件引用真实系统模块。
- 状态快照必须引用真实行为事件。
- 流失记录必须引用真实玩家和真实关键事件。

检查完整性：

- 玩家等级不能小于 1。
- 游戏时长、金币、体力、失败次数不能为负。
- 章节编号和预期时长必须大于 0。
- 枚举字段限制取值范围。

## 5. 范式说明

系统将玩家、版本、样本组、关卡、系统模块、事件类型等基础信息拆分为独立表，行为事件表只保存外键引用，避免重复存储玩家昵称、版本号、关卡名和事件名称。

这种设计减少了数据冗余，也避免了更新异常。例如修改关卡名称时，只需要修改 `levels` 表中的一行，而不需要修改所有行为事件记录。

