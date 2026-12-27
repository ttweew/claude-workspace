#!/bin/bash
# Chrome 核心（CPU）：觸發過的 23 段、休息的 40 次，重找開和關各跑一次。bash chrun.sh <第幾份> <共幾份>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/live_exp; export NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium
FRAMES=frames node refind.mjs trig_list.txt eng/ch_on $1 $2; FRAMES=frames node refind.mjs trig_list.txt eng/ch_off $1 $2 off
FRAMES=frames_rest node refind.mjs rest_jobs.txt eng/rest_on $1 $2; FRAMES=frames_rest node refind.mjs rest_jobs.txt eng/rest_off $1 $2 off; echo "第 $1 份完成 $(date +%H:%M:%S)"
