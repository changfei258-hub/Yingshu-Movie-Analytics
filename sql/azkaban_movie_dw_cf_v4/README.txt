映数 · Azkaban 调度包（flow 2.0）
=====================================
来源：课程 Azkaban 资料的 basic.flow 写法（dependsOn 串 DAG，节点里跑 hive -f）

上传前先把 sql 放进集群（每个节点从固定路径读）：
  /home/hadoop/ying_shu_sql/flow_v4/*.sql

把本 zip（含 basic.flow / flow20.project）上传到 Azkaban，建项目 movie_dw_cf_v4，
flow 名 basic，执行即可。

参数：dt=2026-12-09（DWD 分区，重跑结果与现有数据一致）
