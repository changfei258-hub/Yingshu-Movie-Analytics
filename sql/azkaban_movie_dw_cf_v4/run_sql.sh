#!/bin/bash
# 映数 · Azkaban 单节点执行器：跑一个 .sql，dt 由参数传入（默认 2026-12-09）
# Azkaban 的 command 类型不走 shell，所以环境变量统一在这里 export
set -e
SQL=$1
DT=${2:-2026-12-09}
export HADOOP_USER_NAME=hadoop
export HADOOP_HOME=/usr/local/hadoop
export HADOOP_CONF_DIR=/usr/local/hadoop/etc/hadoop
export HADOOP_CLIENT_OPTS=-Xmx768m
export PATH=$PATH:/usr/local/hadoop/bin:/usr/local/hadoop/sbin
exec /opt/module/hive/bin/hive -f /home/hadoop/ying_shu_sql/flow_v4/$SQL --hivevar dt=$DT
