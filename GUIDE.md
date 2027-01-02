# YieldTrail user guide

[Project home](README.md) · [Examples](examples/README.md) · [中文说明](#中文说明)

## Compare first-test fixtures

Select **夜班对比** to load two synthetic shifts with shared pairs excluded from both batches. The first row shows 23 pressure drift failures out of 191 first tests on Rig-3. Select **23 / 191** to inspect those histories. Include the four shared reference units and the denominator becomes 192 per fixture. This does not establish a cause.

For your own authorized offline data, add an optional `fixture` column. Rows are split by station and attributed to the earliest valid fixture, even if a later retest moves. A failure filter changes the numerator only. Each row uses all eligible first attempts for that fixture as its denominator. The fixture table follows B's overlap rule when comparing batches. Other dashboard cards and trends still use the full current scope.

Blank first fixtures and conflicting fixture labels on otherwise identical first attempts go to UNKNOWN. Review the conflict count before comparing. Fixture changes count pairs with a known first fixture and at least one different known fixture later. The CSV always uses per-import codes. It omits raw labels even in reveal mode. The CLI exports all first failures for one file without baseline exclusions. A file with no fixture header returns exit status 1 in this mode.

## Generate a review offline

Open **生成离线报告**, select English or Chinese, and check the preview. Download a static HTML report for printing or Markdown for a review. Only aggregate numbers and fixed text enter the report, even if the dashboard shows original identifiers. The selected station limits the scope. Trace searches and individual trend row selections do not. With a baseline, the summary and trends always cover all valid B pairs in scope. The comparison shows counts before and after overlap filtering. [Check both denominators in the night-shift report](night-shift-report.md).

Rate changes use the original fractions before rounding. When either side has no eligible pairs, count differences remain available and rate changes show a dash. Selecting a station found only in A still allows a comparison report. B has no yield or trend for that station.

The trend table displays up to eight recent periods. Review counts cover every observed period. Use the trend CSV for the complete series. Check for partial data, sensitive metrics and print headers before sharing.

## Find a change in one minute

[Download the offline dashboard](https://github.com/Rw8312/YieldTrail/releases/latest/download/YieldTrail.html) and open it in a browser. Choose **七日示例** for 350 synthetic station-unit pairs. Day 4 drops to 34 first passes out of 50. Click the row to see the attempts, then use **取消轨迹分组** to restore the full list. The cards keep their original scope.

The dashboard supports hourly and daily cohorts, assigned by the first valid attempt in the source time zone. Later retries stay with that cohort. Empty periods are omitted. Exported trends use sequential indices, without timestamps or labels. The dashboard starts on the latest page of up to 30 observed periods.

Each point has a two-sided 95% Wilson interval for first-pass yield. Illustrative defaults are 90% and at least 30 pairs. Below the minimum, the status is small. An upper bound strictly below the target triggers an alert. A lower point estimate alone gives watch. Other periods meet the point target. The model assumes independent trials with a common pass probability within each period. Repeated screening, correlated samples and changing station mix limit interpretation. Check the underlying records before drawing conclusions.

## Compare batches without sharing identifiers

1. Open the standalone file and import batch A. For unusual headers, choose the matching column for each field. Duplicate headers are distinguished by position.
2. Pin the whole batch as A and load B. Select a station to filter both sides. The four summary cards always show the current batch, before comparison exclusions.
3. Review overlap. The comparison excludes a station and unit pair from **both** batches if the same pair occurs in each. Enable the overlap switch for repeat measurements. Each side has its own denominator. Rates with no eligible groups show a dash. Rate changes are in percentage points. Extra attempts equal attempts minus eligible pairs for each side. The comparison CSV contains both inputs as `attempts` and `total`.
4. Use the aggregate or comparison CSV for a numerical review. Check for small groups and confidential metrics before sharing.

## Trace timeline

Select a unit code or identifier in the trace table. Use **返回轨迹** or Escape inside the timeline to return to the same row. The timeline follows the sorted attempts, including the original line number of each retained record. Repeated copies of an attempt are listed separately in the audit export. A conflicting fixture on a duplicate is flagged.

- **跨日复测** matches a last attempt on a different calendar date from the first, using the source wall clock. The interval may span more than one day.
- **换治具复测** requires a known first fixture and a later known fixture that differs from it. A missing or conflicting first fixture never counts as a change.
- Both filters operate on the current trace group. Summary cards and aggregate reports keep their own scope. Switching display modes retains the group and filter, closes details and clears the search field. Codes for fixtures seen only on retries follow the first-test codes.

## Privacy boundaries

The standalone app uses no external scripts, telemetry, client storage or uploads. Imported IDs, station names, failure labels and times are masked on the dashboard. Codes such as U001 are assigned per import and can change between files. Matching uses the original keys in memory. The optional mapping view displays original headers, and the paste box displays the input while editing. The built-in synthetic example starts unmasked.

The clear button drops page references to data and clears displayed entries. It cannot erase the system clipboard, browser history, existing files or screenshots. Do not rely on display masking for anonymization. Use only authorized local data and synthetic examples for contributions. The dashboard asks for confirmation before saving raw traces.

## Why look beyond final yield?

In the [small example](examples/demo.csv), 14 of 19 station-unit pairs pass on their first attempt. Three recover and one goes from pass to fail. The final count of 16 passes hides both movements. Select a station, filter for regressions and inspect the sequence before acting on a headline percentage.

| Sample | Pairs | First pass | Last pass | Retested | Fail → pass | Pass → fail |
|---|---:|---:|---:|---:|---:|---:|
| Optics | 10 | 7 | 9 | 3 | 2 | 0 |
| Audio | 9 | 7 | 7 | 2 | 1 | 1 |
| Combined | 19 | 14 | 16 | 5 | 3 | 1 |

## Input contract

Provide one row per completed attempt in a single production batch and time zone. Use a UTF-8 CSV, semicolon-separated file or a tab-separated paste from a spreadsheet. Include a header. Keep IDs as text. Whitespace at the ends of fields is trimmed.

File imports and CLI input accept UTF-8 with or without a byte order mark. The CLI rejects malformed byte sequences before grouping, writes no report and exits with code 1. In a comparison, A is the first input and B follows `--compare`. Re-export the affected file from the original source. Copying already corrupted text into a new file cannot restore a lost identifier.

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
| fixture | Optional. Also accepts fixture_id, jig, jig_id, 治具号, 治具编号, 夹具号. |
| failure | Optional. A single first-failure label for each failed attempt. Empty labels are grouped. |

## Counting rules

- Group by station and unit. An identifier at two stations contributes twice in the combined view. This metric cannot tell you how many physical units cleared every station.
- Sort by time, take the earliest and latest valid outcome, and divide each pass count by the number of included groups. Count a group with two or more distinct attempts once for the retest rate.
- A recovery starts with a failure and ends with a pass. The reverse counts as a regression. A pass → fail → pass still counts as a retested group. Intermediate outcomes remain visible.
- The Pareto counts the first failure label of first-attempt failures only. Each share uses all first-attempt failures as its denominator.
- Same station, unit, time and normalized outcome with the same failure label count once. Failure labels on passes are ignored. A conflicting outcome or failure label at a tied timestamp excludes that entire group.
- Malformed rows are skipped with line numbers. Invalid headers and broken quoting stop the import. Fix warnings before relying on the numbers. A missing early attempt can change FPY.

## CLI and development

Use Node.js 22 or 24. Run commands in the repository root. Redirection replaces existing files. Pick unused names.

~~~sh
node cli.js examples/demo.csv
node night-shift.js b > shift-b.csv
node cli.js shift-b.csv --fixtures > fixtures.csv
node cli.js examples/demo.csv --html > review.html
node cli.js examples/demo.csv --markdown > review.md
node cli.js examples/demo.csv --trend > daily.csv
node cli.js examples/demo.csv --hourly > hourly.csv
node cli.js examples/demo.csv --summary > summary.csv
node cli.js examples/demo.csv --audit > audit.csv
node night-shift.js a > shift-a.csv
node cli.js shift-a.csv --compare shift-b.csv > comparison.csv
node cli.js examples/demo.csv --csv > details.csv
node --test
node build.js
node showcase.js
~~~

Use a dash for stdin. Exit codes are 0 for clean data, 1 for a fatal error and 2 for a partial report with rejected rows or groups. The JSON output includes file-wide diagnostics and per-station counts. Rates are fractions or null for an empty denominator. The raw `--csv` export includes identifiers, first and last events and the sequence of outcomes.

The CLI writes reports in English. The browser also supports Chinese and includes the active comparison when available. Run `node showcase.js` to regenerate the weekly report, trend chart and night-shift chart from the built-in synthetic data.

Edit src/core.js for parsing and metrics, src/report.js for the aggregate report model, src/ui.js for interactions and src/shell.html for layout. Build regenerates the single HTML file from source and the synthetic CSV. No package install is needed. Browser smoke tests run when google-chrome is available, or set YIELDTRAIL_CHROME to a Chrome executable. They are required on GitHub Actions.

## 中文说明

点击「夜班对比」载入两班虚构记录。在「首测治具对比」中点 23 / 191 查看压力漂移轨迹。导入自己的授权文件时可加「治具号」列。按工站分开，归属首测治具。换治具复测不改变分母。首测治具为空或有冲突时归入未归属组。对比中的治具表跟随 B 批重叠组开关。导出使用本次导入代号，跨文件不要直接比较代号。

[下载离线版](https://github.com/Rw8312/YieldTrail/releases/latest/download/YieldTrail.html)，用浏览器打开。展开「生成离线报告」可预览和下载中英文打印版或 Markdown。报告只含汇总统计，不包含工站名称、原始标识或日期。包含基准时，报告会写明重叠组处理方式。

点击「七日示例」，查看第 4 天的 34 / 50 和后续恢复。按首测时间分组，跨日复测仍归入首测日。目标值和最少组数可修改。趋势导出仅含时段序号和统计量。调整工站、时间粒度或阈值会取消轨迹分组。

1. 下载并打开 YieldTrail.html，先看虚构样例。切换到 Audio，首测和末测都是 7 台通过，但有 1 台恢复、1 台由通过转为失败。
2. 点击「导入 CSV / TSV」，或展开「从 Excel 粘贴数据」，连同表头复制。推荐列名为机器号、工站、测试时间、结果、失败项。前四列必填。时间示例为 2026-04-01 08:03:00。结果支持通过、失败、合格、不合格及上表英文值。
3. 列名无法识别时，按位置匹配机器号、工站、测试时间、结果。失败项可以忽略。若导出格式特殊，可在导入前勾选手动匹配。
4. 先看异常行号，再检查首测与末测。异常清单仅包含行号、关联行号和原因代号。导出汇总只统计所选工站。轨迹搜索只影响明细。
5. 选择「将本批设为基准 A」，再导入 B。比较表默认从两批同时剔除重复出现的机器和工站组合。勾选「两侧都计入重叠组」可以比较复测群体。差值为 B 减 A。比率变化用百分点表示，额外测试次数按次计算。对比上方的四个指标和趋势始终统计 B 批全部有效组。百分比差值按未舍入的比率计算。若一侧没有纳入组，仍保留计数差值，比率差值显示为「—」。仅 A 批有记录的工站也能导出对比报告，B 批无良率与趋势。
6. 导入后默认使用代号，时间隐藏。需要核对时再打开「显示原始标识和时间」。导出原始明细前会再次确认。操作完成点「清空数据」，并自行处理系统剪贴板和下载文件。
7. 全站数字以机器号和工站的组合为分母。跨批次、返修、多版本数据请先拆分。多行测试子项需要先聚合成每次测试一行。

页面文件导入上限为 12 MiB。若文件编码无效，命令行会指出 A 或 B 批，退出码为 1，不输出统计。请从原始记录重新导出 UTF-8，避免不同机器号被误合并。原始数据只保留在页面内存中。明细导出保留机器号，公式样式的文本会加单引号。导出汇总和批次对比不含原始标识，分享统计结果前仍请确认内容符合要求。电子表格仍可能自动改变长数字和前导零，导入时请将标识列设为文本。请勿将真实生产数据上传到公开仓库或问题区。
