#!/bin/bash
# Chrome 核心（CPU）、原始大小的 23 段：重找開和關各跑一次。bash chbig.sh <第幾份> <共幾份>
S=/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad; cd $S/live_exp; export NODE_PATH=/opt/node22/lib/node_modules PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium
FRAMES=frames_big node refind.mjs trig_list.txt eng/big_on2 $1 $2; FRAMES=frames_big node refind.mjs trig_list.txt eng/big_off2 $1 $2 off; echo "第 $1 份完成 $(date +%H:%M:%S)"
