# Night shift handover · Pump seal check

**Synthetic exercise.** All identifiers, equipment, times and measurements are invented. The data illustrates an investigation. It does not describe a deployment or a measured improvement.

Two night shifts tested the same recipe on four fixtures. Both finished above 99% final yield. Why did the second shift need 50 extra attempts beyond its initial attempts, compared with 24 on the first shift?

## Reproduce the handover

For a quick check, open [YieldTrail.html](YieldTrail.html) from your local checkout, select **夜班对比** and click **23 / 191**. Or run `node examples/run.js` for a text summary. The [example index](examples/README.md) explains how the dashboard and CLI scopes differ.

Run these commands from the repository root with Node.js 22 or 24. Pick unused output names. The generator reads no external data.

~~~sh
node night-shift.js a > shift-a.csv
node night-shift.js raw > shift-b-raw.csv
node night-shift.js b > shift-b-verified.csv
node cli.js shift-a.csv --compare shift-b-verified.csv
node night-shift.js
~~~

Inspect the damaged export separately. This command exits with **2** by design.

~~~sh
node cli.js shift-b-raw.csv --audit
~~~

The revised export comes from the synthetic source of truth. YieldTrail does not guess missing values or choose the more favorable outcome.

### 1. Reconcile the export before comparing yields

The raw B file contains 827 rows, excluding its header. It has seven duplicate attempts, one missing identifier, one aborted attempt and a pair with conflicting outcomes at one timestamp. The parser merges the duplicates, skips unusable rows and excludes the conflicting pair. That leaves 766 eligible pairs.

For the verified export, the synthetic source restores the missing identifier and confirms the correct result of the tied pair. It drops the extra outcome, seven duplicates and the abort. The resulting 818 attempts belong to 768 pairs. For real data, obtain that evidence from the original event log. If unavailable, keep exclusions visible and report the result as partial.

### 2. Establish the denominator

Load A, pin the baseline, then load verified B. The main cards still show all 768 pairs from B. The comparison excludes four shared reference units on each side. Use those comparison counts below. Confirm why a unit appears twice before applying this rule to other batches.

| Metric | A | B | B minus A |
|---|---:|---:|---:|
| Eligible station-unit pairs | 812 | 764 | −48 |
| First pass | 794 / 812 · 97.78% | 723 / 764 · 94.63% | −3.15 pp |
| Final pass | 808 / 812 · 99.51% | 759 / 764 · 99.35% | −0.16 pp |
| Retested at least once | 20 / 812 · 2.46% | 43 / 764 · 5.63% | +3.17 pp |
| Additional attempts | 24 | 50 | +26 |
| Failure to pass | 15 | 37 | +22 |
| Pass to failure | 1 | 1 | 0 |

Differences use full precision. In B, 41 pairs failed first pass. Of those, 37 recovered and four ended in failure. One initial pass later failed. This reconciles 723 + 37 − 1 = 759 final passes. The count of extra attempts exceeds 43 because some pairs ran more than twice.

### 3. Check the concentration and challenge the hypothesis

Of the 41 first failures, 29 carried the pressure drift label. Rig-3 had 23 / 191 such first failures (12.04%). The other fixtures combined had 6 / 573 (1.05%). This is a reason to investigate fixture assignment. It does not establish equipment failure. The dashboard groups by station and unit, then uses the first fixture for the breakdown. Choose **夜班对比** to reproduce this in v0.5.0 or later.

Six B pairs crossed midnight. For instance, SIM-B0243 failed at 23:39:58 and passed at 00:00:58. Splitting this history at midnight creates a false new first pass. Use the complete shift export, not a single calendar day.

Before assigning a cause, compare the time distribution and material mix across fixtures. Check event completeness and the reference-unit history. Under an approved trial plan, compare the same samples on different fixtures with balanced order. Keep those repeated observations out of the independent batch comparison. Track the next independent cohort with the same definitions. No intervention result is claimed here.

## 中文交接记录

**模拟案例，全部为虚构数据。** 两个夜班使用同一测试配方。B 班末测良率仍有 99.35%，但首测良率下降 3.15 个百分点。复测涉及 43 组，实际多跑了 50 次。没有单次耗时和停机记录，不能据此估算损失工时。

1. 先导入 B 班原始文件查看异常。重复行可按规则合并，缺失编号和同一时刻的冲突结果要回查来源。核对版由虚构数据源重新生成。正式分析中如无法核实，应明确保留剔除说明。
2. 导入 A 班并设为基准，再导入核对后的 B 班。卡片显示 B 班 768 组。对比表从两边各剔除 4 个共同参考件，实际分母为 812 和 764。跨零点的 6 组复测仍归入原首测时段。
3. B 班 41 组首测失败，37 组复测恢复，4 组末测仍失败。另有 1 组由通过转为失败，末测失败共 5 组。
4. 先查 3 号治具。压力漂移首测失败率为 23/191，其他治具合计为 6/573。需核对时段、样品分配和参考件历史，再用受控交叉复测区分样品与治具影响。当前结论仅能定位异常集中位置。

[Return to YieldTrail](README.md)
