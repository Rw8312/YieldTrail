# YieldTrail version notes

[Stable releases and downloads](https://github.com/Rw8312/YieldTrail/releases) · [Example index](examples/README.md)

## 1.0.0-rc.3

[Try the candidate](YieldTrail.html) using **Download raw file** or [read the generated A/B report](night-shift-report.md). The [stable download](https://github.com/Rw8312/YieldTrail/releases/latest/download/YieldTrail.html) tracks published releases.

- Check first-pass yield, final yield and retest rates against their exact counts in the dashboard and both report formats. The comparison shows how overlap changes the denominator. The summary and trends still cover all valid B pairs in scope.
- Export a comparison even when a station appears only in A. Empty samples retain count differences and show a dash for unavailable rate changes. A change that rounds to zero has no sign.
- 对比表和中英文报告可逐项复算。只有基准批有数据的工站也能导出报告。空样本保留计数差值，缺失的比率差值显示为「—」。

- The CLI now rejects invalid UTF-8 in files and stdin, matching browser file imports. Previously, invalid bytes in different identifiers could decode to the same text and create a false retest. The CLI names the affected input (A or B), exits with code 1 and emits no report. Valid UTF-8 and existing output formats remain supported. [Reproduction tests](cli.test.js) · [Input guide](GUIDE.md#input-contract)
- 命令行遇到无效 UTF-8 时停止统计，提示需重新导出的批次，避免机器号误合并。

## 1.0.0-rc.2

Candidate build. [Download the current checkout](YieldTrail.html) using GitHub’s **Download raw file** button or see [stable releases](https://github.com/Rw8312/YieldTrail/releases).

- Select a unit in the trace table to inspect attempts in chronological order. Each event shows the retained source line, outcome and available fixture or failure information. Escape or the return button restores keyboard focus.
- Filter for cross-date retries or a change from the first known fixture. Unknown or conflicting first fixtures are excluded from the change filter.
- Switching between original labels and codes keeps the active cohort, fixture failure selection and trace filter. The timeline closes and search text clears to avoid exposing previously entered identifiers.
- CSV formats, CLI options and yield calculations are unchanged.

**中文**　点机器号可查逐次测试、治具、失败项和原始行号。新增跨日复测与换治具复测筛选。切换标识显示时保留当前分组与筛选，并清除搜索词和已展开的明细。

## 1.0.0-rc.1

Candidate build from this checkout. Use the releases page above to identify the latest published version.

- Compare extra attempts alongside retest rates on the dashboard and in bilingual comparison reports. Each additional attempt counts once, even if a pair was already retested.
- Review the [night-shift case](NIGHT-SHIFT.md) from the dashboard or run `node examples/run.js`. The chart and command use the same generated shifts.
- Switching to any built-in example asks before discarding imported records or a paste draft.
- Existing CSV inputs, grouping rules, CLI flags, exit codes and exported CSV columns remain compatible with 0.5.0. Comparison reports gain one row. Consumers should select metrics by name.

**中文**　批次对比和双语报告新增「额外测试次数」。每组首次以后的测试逐次计数。原有 CSV 格式和分组规则保持不变。所有案例均为虚构数据。

## [0.5.0](https://github.com/Rw8312/YieldTrail/releases/tag/v0.5.0)

First-test fixture attribution, coded fixture exports and the night-shift investigation. [Download the original offline kit](https://github.com/Rw8312/YieldTrail/releases/download/v0.5.0/YieldTrail-0.5.0-offline.zip).

## [0.4.0](https://github.com/Rw8312/YieldTrail/releases/tag/v0.4.0)

Printable HTML, Markdown reviews and the reproducible seven-day example.

## [0.3.0](https://github.com/Rw8312/YieldTrail/releases/tag/v0.3.0)

Hourly and daily first-attempt cohorts, Wilson intervals and trend drill-down.

## [0.2.0](https://github.com/Rw8312/YieldTrail/releases/tag/v0.2.0)

Masked imports, column mapping and comparisons with shared-pair exclusions.
