# Three ways to try YieldTrail · 三组虚构示例

Choose a button in the [offline app](https://github.com/Rw8312/YieldTrail/releases/latest/download/YieldTrail.html) or run the matching command from the repository root. All data here is synthetic. Node.js 22 or 24 is only needed for the commands.

| Dashboard | Question | Check |
|---|---|---|
| 夜班对比 · Night shifts | Did retesting hide a change? | [Inspect 23 / 191](../NIGHT-SHIFT.md) on Rig-3. The other rigs have 6 / 573 combined. |
| 七日示例 · Seven days | When did FPY fall? | [Read the report](../example-report.md). Day 3 has 46 / 50 first passes and day 4 has 34 / 50. |
| 恢复示例 · Small batch | Can the same final count hide a regression? | Filter [demo.csv](demo.csv) to Audio. One recovery and one regression leave 7 / 9 passes. |

~~~sh
node examples/run.js
node cli.js examples/demo.csv --summary
node night-shift.js b | node cli.js - --fixtures
~~~

The last command covers **all** 768 B pairs and all first-failure labels. Each fixture has 192 pairs. The night-shift button excludes four shared references and selects pressure drift. This leaves 191 per fixture. Use the [audit exercise](../NIGHT-SHIFT.md) to review rejected rows.

![Seven synthetic days with 95% Wilson intervals. Day 4 has 68% FPY.](../preview.svg)

**中文演示顺序**　先点「夜班对比」，查看 3 号治具的 23 组首测压力漂移。勾选「两侧都计入重叠组」，核对分母从 191 变为 192。再点「七日示例」，确认切换后点第 4 天，查看 50 组轨迹。点「恢复示例」可回到 19 组的小样本。

[Back to YieldTrail](../README.md) · [Input rules and CSV exports](../GUIDE.md)
