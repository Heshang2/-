# 用户使用说明

## 1. 启动数据库

如果 MySQL 没有注册为 Windows 服务，先打开一个 PowerShell 窗口运行：

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe' --defaults-file='C:\ProgramData\MySQL\MySQL Server 8.4\my.ini' --console
```

保持该窗口打开。

## 2. 初始化项目数据

进入项目目录：

```powershell
cd D:\Learning\Sql\game-churn-system
```

运行初始化脚本：

```powershell
& 'C:\Users\15211\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\seed.js
```

该脚本会重建表结构并导入模拟数据。

## 3. 启动 Web 系统

在项目目录运行：

```powershell
& 'C:\Users\15211\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' server.js
```

浏览器访问：

```text
http://localhost:3000
```

## 4. 页面操作

### 4.1 总览

查看系统当前数据规模，包括有效样本玩家、行为事件、状态快照和流失记录。

### 4.2 玩家路径

左侧选择玩家，右侧查看玩家行为时间线。该页面用于展示某个玩家从登录、进入关卡、失败、进入系统到退出的完整过程。

### 4.3 关卡流失

查看每个关卡的到达玩家数、流失玩家数和流失率。该页面的统计分母是到达该关卡的玩家，而不是所有注册玩家。

### 4.4 系统流失

查看各系统模块的进入玩家数、流失玩家数和流失率。适合分析强化系统、商店系统、新手引导等功能点。

### 4.5 版本对比

比较不同内测版本的整体流失率和第 3 关专项表现，用于说明版本调整后的数据变化。

### 4.6 状态快照

查看玩家流失时的平均等级、平均游戏时长、平均金币、平均体力、平均失败次数等状态指标。

### 4.7 样本说明

查看样本组定义、取样规则、观察窗口和样本排除情况。该页面用于说明数据分析中的样本边界。

### 4.8 图表报表

查看关卡流失率、系统模块流失率和版本整体流失率的图表化展示。该页面使用原生 Canvas 绘制图表，不依赖外部网络资源。

### 4.9 CSV 导入

进入：

```text
http://localhost:3000/import
```

上传行为事件 CSV。系统会校验玩家、版本、事件类型、关卡和系统模块是否存在，校验通过后写入行为事件表。

CSV 必填列：

```text
player_id,version_id,event_code,event_time
```

如果同时提供以下状态字段，系统会为该行为事件写入状态快照：

```text
player_level,play_duration_minutes,coin_count,stamina_count,
fail_count,combat_power,device_fps,network_ms
```

示例文件位于：

```text
public/events_import_sample.csv
```

## 5. 常见问题

### 页面打不开怎么办？

确认 MySQL 已启动，且 `server.js` 正在运行。

### 中文乱码怎么办？

数据库和页面都使用 `utf8mb4` / UTF-8。若仅在 PowerShell 终端中看到乱码，通常是终端编码显示问题，不代表数据库数据损坏。

### 如何重新生成数据？

重新运行：

```powershell
& 'C:\Users\15211\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\seed.js
```

该操作会重建数据库表并覆盖当前模拟数据。

### 上传 CSV 后想恢复初始数据怎么办？

重新运行 `scripts\seed.js` 即可恢复到初始模拟数据集。
