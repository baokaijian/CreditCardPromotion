# 银行信用卡活动统计看板（Credit Card Promo Dashboard）

覆盖全国性银行（T1 18 家）、浙江省法人银行（T2 12 家，不含宁波）及重点城商/外资行（T3）的纯静态信用卡活动统计看板，支持 **全国 / 浙江省（不含宁波）/ 浙江全省** 地区口径切换、多维筛选、横向对比、热力矩阵、趋势图表、数据健康体检与 CSV 导出。

## 核心能力

- **地区统计口径（`src/lib/scope.ts`）**
  - `national`（全国）：展示全部已收录活动
  - `zj_excl_nb`（浙江 · 不含宁波）：包含全国通用活动（`area_scope=national` 且 `area_codes=[]`）、浙江省（`330000`）及 10 个非宁波设区市活动；显式排除宁波市（`330200`）、宁波本地法人行专属活动、大行宁波分行专属活动及显式排除宁波条款，并在界面提示已排除条数
  - `zj_all`（浙江全省）：包含宁波相关活动用于对照
  - 判定优先级：`exclude_area_codes` > `area_codes` > `area_scope`
- **多维筛选与 URL 分享**：银行（T1/T2/T3 分组 + 一键全选 T1/T2）、26 类活动类型（8 大类分组）、状态、时间交集（本日/本周/本月/本季/自定义）、权益分阈值与拼音首字母模糊搜索；全部筛选状态双向同步至 URL Query，刷新与分享可完整还原
- **四种业务视图**：列表视图（TanStack Table + 列配置 + 移动端卡片流 + UTF-8 BOM CSV 导出）、银行 × 类型热力矩阵（支持数量 / 权益分均值着色切换与点击下钻）、ECharts 统计图表（主类型环形、银行 TOP10、12 个月新增/到期趋势）、即将到期与新上线时间轴
- **详情追溯与横向对比**：右侧详情抽屉按需加载银行数据分片，展示权益参数、权重估算说明、参与步骤、限制条款、官方来源外链与原文摘录快照；支持勾选 2–3 条活动进行 8 维横向对比并高亮最优项
- **数据健康页（`#/health`）**：展示 T1/T2/T3 覆盖率、必填字段完整率、A 级已核实占比、各银行新鲜度与待关注异常清单
- **纯静态零后端**：所有数据存于 `public/data/*.json`，内置 `localStorage` 离线兜底缓存与深色模式支持

## 目录结构

```text
.
├─ data/                       # 人工维护源数据（banks.json、dict.json、activities/*.csv）
├─ scripts/
│  ├─ build_data.py            # CSV 校验（Pydantic）→ 去重 → 派生状态/权益分 → 分片 JSON
│  └─ validate.py              # 构建产物契约与完整性校验
├─ public/data/                # 前端静态数据产物（manifest.json、index.json、activities/*.json）
├─ src/
│  ├─ types/activity.ts        # TypeScript 契约、词典与 Zod 运行时校验 Schema
│  ├─ lib/                     # scope / status / score / query / search / export 纯函数
│  ├─ hooks/                   # useData / useFilters / useActivities / useTheme
│  ├─ components/              # Header / KpiRow / FilterBar / ActivityTable / MatrixView / Charts / DetailDrawer / CompareBar / DataHealth
│  └─ pages/Dashboard.tsx
├─ tests/                      # Vitest 单元测试（口径 / 状态 / 评分 / 筛选 / 导出）
└─ .github/workflows/deploy.yml
```

## 本地启动

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器
npm run dev

# 3. 运行单元测试、Lint 与生产构建
npm run test
npm run lint
npm run build
```

## 数据更新流程

1. 按 `data/activities/seed_mock.csv` 的列结构新增或维护 CSV 活动表（删除 mock 标识文件名即可切换为正式数据模式）。
2. 执行数据构建与校验脚本（需 Python 3.11+ 与 `pydantic`）：

```bash
python3 scripts/build_data.py
python3 scripts/validate.py
```

3. 产物自动输出至 `public/data/`（含 `manifest.json`、`index.json`、`banks.json`、`dict.json` 及按银行代码分片的 `activities/*.json`）。
4. 提交并推送至 `main` 分支，GitHub Actions 将自动测试、构建并部署至 GitHub Pages。

## 合规与免责声明

- 仅收录银行公开可访问页面与公开公告，不采集任何个人账户或需登录展示的数据。
- 界面不使用银行 Logo 图片，仅采用文字与色块标识。
- 当前仓库内置 56 条结构示例数据（`manifest.json` 中 `mock: true`），用于演示口径与交互；所有金额、返现比例、费率及权益规则均以银行官方公告为准。
