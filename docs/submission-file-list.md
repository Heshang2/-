# 提交文件清单与代码位置说明

## 1. 推荐提交目录

推荐提交整个目录：

```text
D:\Learning\Sql\game-churn-system
```

该目录包含代码文件、SQL 文件、示例数据和项目文档。

## 2. 代码文件在哪里？

核心代码文件位于：

```text
D:\Learning\Sql\game-churn-system
```

主要代码文件：

| 文件 | 作用 |
|---|---|
| `server.js` | Web 系统入口，包含页面路由、查询、CSV 上传导入 |
| `scripts/db.js` | MySQL 命令行访问封装 |
| `scripts/seed.js` | 模拟数据生成、建表和导入脚本 |
| `public/styles.css` | 页面样式 |
| `public/charts.js` | 图表报表 Canvas 绘制逻辑 |
| `sql/schema.sql` | 数据库建表、约束和视图 |
| `sql/create_database_and_user.sql` | 创建数据库和项目用户 |
| `public/events_import_sample.csv` | CSV 导入示例 |
| `public/events_import_sample_excel.csv` | Excel 友好版 CSV 导入示例 |

## 3. 项目文档在哪里？

文档位于：

```text
D:\Learning\Sql\game-churn-system\docs
```

建议提交以下文档：

| 文件 | 内容 |
|---|---|
| `final-project-document.md` | 项目文档主体，覆盖需求分析、概念模型、数据库设计、功能设计、模块划分和系统实现 |
| `install-use-test-guide.md` | 系统安装、使用和测试说明 |
| `database-design.md` | 数据库设计补充说明 |
| `implemented-features.md` | 已实现功能对照 |
| `demo-script.md` | 演示流程 |
| `user-manual.md` | 用户使用说明 |

## 4. 其他人如何使用这个系统？

其他人拿到项目后，按以下步骤运行：

1. 安装 MySQL Server 8.x 和 Node.js。
2. 启动 MySQL。
3. 用 root 执行 `sql/create_database_and_user.sql`，创建 `game_churn_db` 和用户 `game_churn`。
4. 进入项目目录：

```powershell
cd D:\Learning\Sql\game-churn-system
```

5. 初始化数据：

```powershell
node scripts\seed.js
```

6. 启动系统：

```powershell
node server.js
```

7. 浏览器访问：

```text
http://localhost:3000
```

如果本机没有全局 `node` 命令，需要使用自己的 Node.js 安装路径运行上述脚本。

## 5. 提交建议

建议提交：

```text
game-churn-system/
```

不建议只提交单个 `server.js`，因为系统还依赖 SQL 脚本、样式文件、图表脚本、示例 CSV 和文档。

