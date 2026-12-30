# YieldTrail

**Find the yield drops that retesting can hide.** Open a single HTML file, load a CSV or paste spreadsheet rows, and trace a change from a daily trend to the underlying attempts. All analysis runs locally.

[**Download the offline app**](https://github.com/wolsoug-ai/YieldTrail/releases/latest/download/YieldTrail.html) · [Read a sample report](example-report.md) · [中文使用说明](#中文说明) · [Tests](https://github.com/wolsoug-ai/YieldTrail/actions/workflows/test.yml) · [MIT](LICENSE)

![First-pass yield drops to 68% on day four in a synthetic seven-day example. Final yield after retests is 93.7% for the week.](preview.svg)

[**Night shift case study · 夜班交接案例**](NIGHT-SHIFT.md) — Both shifts cleared 99% final yield. Why did extra attempts rise from 24 to 50? Reconcile duplicate exports, cross-midnight retries, four shared references and a fixture-level concentration using [reproducible synthetic data](night-shift.js).

**Explore the numbers on GitHub.** Open the [sample report](example-report.md) and compare days 3 and 4. Both days have 50 pairs. First passes fell from 46 to 34, a 24 percentage point drop. Days 4 and 5 warrant review at the demonstration threshold. The data cannot tell us why.

**v0.5.0** · Browser interface in Simplified Chinese · Reports in English and Chinese · Node.js CLI · Zero runtime packages

## Compare first-test fixtures

Select **夜班对比** to load two synthetic shifts with the overlap rule enabled. The first row shows 23 pressure drift failures out of 191 first tests on Rig-3. Select **23 / 191** to inspect those histories. Include the four shared reference units and the denominator becomes 192 per fixture. This does not establish a cause.

For your own authorized offline data, add an optional `fixture` column. Rows are split by station and attributed to the earliest valid fixture, even if a later retest moves. A failure filter changes the numerator only. Each row uses all eligible first attempts for that fixture as its denominator. The fixture table follows B's overlap rule when comparing batches. Other dashboard cards and trends still use the full current scope.

Blank first fixtures and conflicting fixture labels on otherwise identical first attempts go to UNKNOWN. Review the conflict count before comparing. Fixture changes count pairs with a known first fixture and at least one different known fixture later. The CSV always uses per-import codes. It omits raw labels even in reveal mode. The CLI exports all first failures for one file without baseline exclusions. A file with no fixture header returns exit status 1 in this mode.

## Generate a review offline

Open **生成离线报告**, select English or Chinese, and check the preview. Download a static HTML report for printing or Markdown for a review. Only aggregate numbers and fixed text enter the report, even if the dashboard shows original identifiers. The selected station limits the scope. Trace searches and individual trend row selections do not. If a baseline is present, the comparison states how overlapping pairs were handled.

The trend table displays up to eight recent periods. Review counts cover every observed period. Use the trend CSV for the complete series. Check for partial data, sensitive metrics and print headers before sharing.

## Find a change in one minute

[Download the offline dashboard](https://github.com/wolsoug-ai/YieldTrail/releases/latest/download/YieldTrail.html) and open it in a browser. Choose **七日示例** for 350 synthetic station-unit pairs. Day 4 drops to 34 first passes out of 50. Click the row to see the attempts, then use **取消轨迹分组** to restore the full list. The cards keep their original scope.

**v0.3.0** adds hourly and daily cohorts, assigned by the first valid attempt in the source time zone. Later retries stay with that cohort. Empty periods are omitted. Exported trends use sequential indices, without timestamps or labels. The dashboard starts on the latest page of up to 30 observed periods.

Each point has a two-sided 95% Wilson interval for first-pass yield. Illustrative defaults are 90% and at least 30 pairs. Below the minimum, the status is small. An upper bound strictly below the target triggers an alert. A lower point estimate alone gives watch. Other periods meet the point target. The model assumes independent trials with a common pass probability within each period. Repeated screening, correlated samples and changing station mix limit interpretation. Check the underlying records before drawing conclusions.

## Compare batches without sharing identifiers

1. Open the standalone file and import batch A. For unusual headers, choose the matching column for each field. Duplicate headers are distinguished by position.
2. Pin the whole batch as A and load B. Select a station to filter both sides. The four summary cards always show the current batch, before comparison exclusions.
3. Review overlap. The comparison excludes a station and unit pair from **both** batches if the same pair occurs in each. Enable the overlap switch for repeat measurements. Each side has its own denominator. Rates with no eligible groups show a dash. Changes are in percentage points.
4. Use the aggregate or comparison CSV for a numerical review. Check for small groups and confidential metrics before sharing.

## Privacy boundaries

The standalone app uses no external scripts, telemetry, client storage or uploads. Imported IDs, station names, failure labels and times are masked on the dashboard. Codes such as U001 are assigned per import and can change between files. Matching uses the original keys in memory. The optional mapping view displays original headers, and the paste box displays the input while editing. The built-in synthetic example starts unmasked.

The clear button drops page references to data and clears displayed entries. It cannot erase the system clipboard, browser history, existing files or screenshots. Do not rely on display masking for anonymization. Use only authorized local data and synthetic examples for contributions. The dashboard asks for confirmation before saving raw traces.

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

Use Node.js 22 or 24. Run commands in the repository root.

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
node cli.js batch-a.csv --compare batch-b.csv > comparison.csv
node cli.js examples/demo.csv --csv > details.csv
node --test
node build.js
node showcase.js
~~~

Use a dash for stdin. Exit codes are 0 for clean data, 1 for a fatal error and 2 for a partial report with rejected rows or groups. The JSON output includes file-wide diagnostics and per-station counts. Rates are fractions or null for an empty denominator. CSV export includes identifiers, first and last events and the sequence of outcomes.

The CLI writes reports in English. The browser also supports Chinese and includes the active comparison when available. Run `node showcase.js` to regenerate the example report and chart exclusively from the built-in synthetic week.

Edit src/core.js for parsing and metrics, src/report.js for the aggregate report model, src/ui.js for interactions and src/shell.html for layout. Build regenerates the single HTML file from source and the synthetic CSV. No package install is needed. Browser smoke tests run when google-chrome is available, or set YIELDTRAIL_CHROME to a Chrome executable. They are required on GitHub Actions.

## 中文说明

点击「夜班对比」载入两班虚构记录。在「首测治具对比」中点 23 / 191 查看压力漂移轨迹。导入自己的授权文件时可加「治具号」列。按工站分开，归属首测治具。换治具复测不改变分母。首测治具为空或有冲突时归入未归属组。对比中的治具表跟随 B 批重叠组开关。导出使用本次导入代号，跨文件不要直接比较代号。

[下载离线版](https://github.com/wolsoug-ai/YieldTrail/releases/latest/download/YieldTrail.html)，用浏览器打开。展开「生成离线报告」可预览和下载中英文打印版或 Markdown。报告只含汇总统计，不包含工站名称、原始标识或日期。包含基准时，报告会写明重叠组处理方式。

点击「七日示例」，查看第 4 天的 34 / 50 和后续恢复。按首测时间分组，跨日复测仍归入首测日。目标值和最少组数可修改。趋势导出仅含时段序号和统计量。调整工站、时间粒度或阈值会取消轨迹分组。

1. 下载并打开 YieldTrail.html，先看虚构样例。切换到 Audio，首测和末测都是 7 台通过，但有 1 台恢复、1 台由通过转为失败。
2. 点击「导入 CSV / TSV」，或展开「从 Excel 粘贴数据」，连同表头复制。推荐列名为机器号、工站、测试时间、结果、失败项。前四列必填。时间示例为 2026-04-01 08:03:00。结果支持通过、失败、合格、不合格及上表英文值。
3. 列名无法识别时，按位置匹配机器号、工站、测试时间、结果。失败项可以忽略。若导出格式特殊，可在导入前勾选手动匹配。
4. 先看异常行号，再检查首测与末测。异常清单仅包含行号、关联行号和原因代号。导出汇总只统计所选工站。轨迹搜索只影响明细。
5. 选择「将本批设为基准 A」，再导入 B。比较表默认从两批同时剔除重复出现的机器和工站组合。勾选「两侧都计入重叠组」可以比较复测群体。差值为 B 减 A，单位是百分点。对比上方的四个指标始终属于当前批次。
6. 导入后默认使用代号，时间隐藏。需要核对时再打开「显示原始标识和时间」。导出原始明细前会再次确认。操作完成点「清空数据」，并自行处理系统剪贴板和下载文件。
7. 全站数字以机器号和工站的组合为分母。跨批次、返修、多版本数据请先拆分。多行测试子项需要先聚合成每次测试一行。

页面文件导入上限为 12 MiB。原始数据只保留在页面内存中。明细导出保留机器号，公式样式的文本会加单引号。导出汇总和批次对比不含原始标识，分享统计结果前仍请确认内容符合要求。电子表格仍可能自动改变长数字和前导零，导入时请将标识列设为文本。请勿将真实生产数据上传到公开仓库或问题区。

## Possible next contributions

- Improve keyboard navigation for the trend chart.
- Add more synthetic examples for multilingual spreadsheet exports.
- Add an English dashboard translation with matching browser tests.

If YieldTrail helped you spot a problem, a star helps others find the project. For bugs, share a minimal **synthetic** example and expected counts in [Issues](https://github.com/wolsoug-ai/YieldTrail/issues).

See [CONTRIBUTING.md](CONTRIBUTING.md) for test and release guidance.
