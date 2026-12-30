# YieldTrail

**Offline first-pass yield and retest analysis for manufacturing test logs.**

Download [YieldTrail.html](YieldTrail.html) and open it locally. No installation, server, external scripts or runtime packages. The interface is in Simplified Chinese. A Node.js CLI emits JSON summaries or CSV traces.

[中文说明](#中文说明) · [Synthetic sample](examples/demo.csv) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

## Why look beyond final yield?

In the example, 14 of 19 station-unit pairs pass on their first attempt. Three recover and one goes from pass to fail. The final count of 16 passes hides both movements. Select a station, filter for regressions and inspect the sequence before acting on a headline percentage.

| Sample | Pairs | First pass | Last pass | Retested | Fail → pass | Pass → fail |
|---|---:|---:|---:|---:|---:|---:|
| Optics | 10 | 7 | 9 | 3 | 2 | 0 |
| Audio | 9 | 7 | 7 | 2 | 1 | 1 |
| Combined | 19 | 14 | 16 | 5 | 3 | 1 |

## Input contract

Provide one row per completed attempt in a single production batch and time zone. Use a UTF-8 CSV, semicolon-separated file or a tab-separated paste from a spreadsheet. Include a header. Keep IDs as text. Whitespace at the ends of fields is trimmed.

~~~csv
sn,station,time,result,failure
0007,Optics,2026-04-01 08:03:00,FAIL,Alignment
0007,Optics,2026-04-01 08:16:00,PASS,
~~~

| Column | Examples and rules |
|---|---|
| sn | Text, case sensitive. Also accepts serial, serial number, unit, unit_id. |
| station | Text, case sensitive. Also accepts test station. |
| time | YYYY-MM-DD HH:mm, optional seconds and 1–3 fraction digits. Slash dates and T separators accepted. No offsets or serial dates. |
| result | PASS, P, OK, FAIL, F, NG, case insensitive. Unknown values generate warnings. |
| failure | Optional. A single first-failure label for each failed attempt. Empty labels are grouped. |

## Counting rules

- Group by station and unit. An identifier at two stations contributes twice in the combined view. This metric cannot tell you how many physical units cleared every station.
- Sort by time, take the earliest and latest valid outcome, and divide each pass count by the number of included groups. Count a group with two or more distinct attempts once for the retest rate.
- A recovery starts with a failure and ends with a pass. The reverse counts as a regression. A pass → fail → pass still counts as a retested group. Intermediate outcomes remain visible.
- The Pareto counts the first failure label of first-attempt failures only. Each share uses all first-attempt failures as its denominator.
- Same station, unit, time and normalized outcome with the same failure label count once. Failure labels on passes are ignored. A conflicting outcome or failure label at a tied timestamp excludes that entire group.
- Malformed rows are skipped with line numbers. Invalid headers and broken quoting stop the import. Fix warnings before relying on the numbers. A missing early attempt can change FPY.

## CLI and development

Use Node.js 22 or 24. Run commands in the repository root.

~~~sh
node cli.js examples/demo.csv
node cli.js examples/demo.csv --csv > details.csv
node --test
node build.js
~~~

Use a dash for stdin. Exit codes are 0 for clean data, 1 for a fatal error and 2 for a partial report with rejected rows or groups. The JSON output includes file-wide diagnostics and per-station counts. Rates are fractions or null for an empty denominator. CSV export includes identifiers, first and last events and the sequence of outcomes.

Edit src/core.js for parsing and metrics, src/ui.js for interactions and src/shell.html for layout. Build regenerates the single HTML file from source and the synthetic CSV. No package install is needed.

## 中文说明

1. 下载并打开 YieldTrail.html，先看虚构样例。切换到 Audio，首测和末测都是 7 台通过，但有 1 台恢复、1 台由通过转为失败。
2. 点击「导入 CSV / TSV」，或展开「从 Excel 粘贴数据」，连同表头复制。推荐列名为机器号、工站、测试时间、结果、失败项。前四列必填。时间示例为 2026-04-01 08:03:00。结果支持通过、失败、合格、不合格及上表英文值。
3. 核对异常行，修正后重新导入。选择单个工站查看良率。在测试轨迹中筛选复测恢复、末测失败或通过转失败，导出当前筛选范围内所有页的明细。
4. 全站数字以机器号和工站的组合为分母。跨批次、返修、多版本数据请先拆分。多行测试子项需要先聚合成每次测试一行。

页面文件导入上限为 12 MiB。原始数据只保留在页面内存中。明细导出保留机器号，公式样式的文本会加单引号。电子表格仍可能自动改变长数字和前导零，导入时请将标识列设为文本。请勿将真实生产数据上传到公开仓库或问题区。

## Roadmap

1. Add a column mapping preview for nonstandard exports, with an explicit conflict check.
2. Compare two revisions using separate denominators and flag units crossing the cutover.
3. Export an audit file listing rejected row numbers and reasons without identifiers.

Maintained as a small, dependency-free project. Proposed features are tracked separately from shipped behavior.
