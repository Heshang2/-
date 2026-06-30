# 游戏内测流失分析数据库系统提交说明

## 目录说明

本提交包包含课程项目文档、安装使用说明和系统源代码。

核心代码位于 `game-churn-system` 目录中：

```text
server.js
scripts/db.js
scripts/seed.js
sql/schema.sql
sql/create_database_and_user.sql
public/styles.css
public/charts.js
```

主要文档位于 `game-churn-system/docs` 目录中：

```text
final-project-document.md
install-use-test-guide.md
submission-file-list.md
```

提交包中另有 `提交文档PDF` 目录，存放由上述两份主要 Markdown 文档转换得到的 PDF 文件。

## 运行环境

运行系统需要本机安装：

- MySQL Server 8.x
- Node.js
- 浏览器，例如 Edge 或 Chrome

本项目开发环境为 MySQL Server 8.4.9、Node.js 24.14.0、MySQL Workbench 8.0 CE。

## 快速运行

1. 启动 MySQL Server。
2. 使用 root 用户执行 `game-churn-system/sql/create_database_and_user.sql`，创建数据库和项目用户。
3. 进入项目目录：

```powershell
cd game-churn-system
```

4. 如本机 MySQL 路径、密码或端口不同，可复制 `.env.example` 为 `.env` 后修改。
5. 初始化数据库表和示例数据：

```powershell
node scripts/seed.js
```

6. 启动 Web 系统：

```powershell
node server.js
```

7. 浏览器打开：

```text
http://localhost:3000
```

## 可检查功能

系统目前实现了期中 PPT 中确定的五类功能模块：

- 基础数据管理：通过 MySQL 表和初始化脚本管理玩家、版本、关卡、系统模块、事件类型等基础数据。
- 行为数据导入：支持脚本生成模拟数据，也支持在网页上传行为事件 CSV。
- 玩家路径查询：可查看单个玩家按时间排序的行为序列。
- 流失统计分析：支持按关卡、系统模块、测试版本统计流失情况，并查看流失状态快照。
- 报表展示：提供表格和图表化展示。

## 注意事项

本提交包不包含 MySQL Server 和 Node.js 安装包。检查者需要在本机安装运行环境后，按上述步骤启动系统。
