# YieldTrail

**Why did two shifts finish above 99% yield while extra test attempts rose from 24 to 50?** YieldTrail turns manufacturing test logs into first-pass yield (FPY), retest histories and fixture comparisons. Run one HTML file offline or use the Node.js CLI.

[**Download the latest stable HTML**](https://github.com/Rw8312/YieldTrail/releases/latest/download/YieldTrail.html) · [View the A/B report](night-shift-report.md) · [Read the investigation](NIGHT-SHIFT.md) · [Try the examples](examples/README.md) · [中文说明](#中文说明)

[![Synthetic shifts A and B. Extra attempts rose from 24 to 50. First-test pressure drift affected 23 of 191 pairs on Rig-3 and 6 of 573 elsewhere.](examples/night-shift.svg)](NIGHT-SHIFT.md)

**Synthetic case.** Excluding four shared reference pairs per shift, FPY fell from 97.78% to 94.63%. On shift B, 43 pairs needed retesting. Several ran more than twice. Pressure drift affected **23 / 191** pairs on Rig-3 and **6 / 573** on the other fixtures combined. Timing and sample mix could also explain the concentration.

## Try it in a minute

1. Open the downloaded file in a browser. Select **夜班对比** (night shifts), then **23 / 191** to inspect 23 first-failure histories. No upload, sign-in or installation.
2. Include the shared references with **两侧都计入重叠组**. The denominator becomes 192 per fixture. The cards always cover all 768 pairs in B.
3. Prefer English? Read the [sample report](example-report.md) or run the following from a checkout with Node.js 22 or 24. The dashboard is in Simplified Chinese. Browser reports support both languages.

~~~sh
node examples/run.js
~~~

The command prints both shifts, the **-3.15 pp** FPY change and the fixture counts. It reads only generated records. See [all examples](examples/README.md) for a small CSV, a seven-day trend and the intentionally damaged export.

## Why do two FPY values describe the same shift?

Open the [night-shift report](night-shift-report.md). Shift B has **727 / 768** first passes in the summary. Four reference pairs also appear in A, and all four passed on their first test in B. Removing them from both shifts leaves **723 / 764** in the comparison. Toggle **两侧都计入重叠组** in the [candidate app](YieldTrail.html) to reproduce both counts. The summary stays fixed.

## Follow one retry across midnight

In [the current checkout](YieldTrail.html), use **Download raw file** to save the app. Choose **夜班对比 → 23 / 191 → 跨日复测**. Six simulated pairs remain. Select **SIM-B0243** to see a failure at 23:39:58 and a pass at 00:00:58 the next day. Both attempts belong to the first day. Counting the second row as a fresh unit would overstate first-pass yield.

[How the filters work](GUIDE.md#trace-timeline) · [Reconcile the raw export](NIGHT-SHIFT.md)

## How to review the engineering

| Decision | What to inspect | Reproduce it |
|---|---|---|
| Reconstruct attempts before counting | [Parser and grouping](src/core.js) sort by event time, merge duplicates and exclude conflicting histories. | [Audit the damaged shift](NIGHT-SHIFT.md) |
| Keep denominators explicit | [Fixture tests](tests/fixtures.test.js) cover first attribution, reassignment and shared pairs. | Toggle overlap and compare 23 / 191 with 23 / 192. |
| Keep identifiers out of reviews | [Report builder](src/report.js) selects aggregate fields. [Tests](tests/report.test.js) exercise sensitive labels and empty cohorts. | Generate a report after revealing identifiers. |
| Ship the same logic twice | The [CLI](cli.js) and [standalone build](build.js) use the same analysis core. | Run the [checks](CONTRIBUTING.md) and inspect [CI](https://github.com/Rw8312/YieldTrail/actions/workflows/test.yml). |

[User guide and CLI reference](GUIDE.md) · [Version notes](CHANGELOG.md) · [MIT license](LICENSE)

## 中文说明

下载上方离线 HTML，打开后点「夜班对比」→「23 / 191」，可逐组查看压力漂移的测试轨迹。两班均为虚构数据。B 班共 768 组，剔除 4 组共同参考件后纳入 764 组。43 组发生复测，共多跑 50 次。**复测组数按组计，额外测试次数按次计。**

打开[夜班对比报告](night-shift-report.md)，能看到同一班次的两个首测通过数。B 班全量是 727 / 768，扣除 4 组首测通过的共同参考件后是 723 / 764。切换重叠组开关时，总览保持不变。

在[当前分支的离线文件](YieldTrail.html)页面点「Download raw file」下载。点「夜班对比」→「23 / 191」→「跨日复测」，再点第一组 SIM-B0243，可对照源文件第 131 行与第 560 行。两个日期只算一次首测。

[夜班交接记录](NIGHT-SHIFT.md#中文交接记录) · [三组示例](examples/README.md) · [导入、对比和导出](GUIDE.md#中文说明)

## Feedback

If this helped you investigate a retest spike, **star YieldTrail** to find it again. To report a counting discrepancy, [open an issue](https://github.com/Rw8312/YieldTrail/issues/new?template=discrepancy.md) with a tiny synthetic input and your expected counts. Never attach production data. Display masking is reversible, and raw exports include identifiers.
