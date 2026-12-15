#!/bin/bash
# usage: run_with_server.sh <script.py> [dev|prod]
cd /home/claude/proj/stadium
MODE=${2:-dev}
if [ "$MODE" = "prod" ]; then CMD="npx next start -p 3111"; else CMD="npx next dev -p 3111"; fi
setsid $CMD > /tmp/srv.log 2>&1 &
SRV=$!
START=$(date +%s)
code=000
for i in $(seq 1 100); do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 localhost:3111/api/stadium)
  [ "$code" = "200" ] && break; sleep 1
done
echo "server ready after $(( $(date +%s)-START ))s (http $code)"
curl -s -o /dev/null --max-time 60 localhost:3111/stadium
python3 "$1"; RC=$?
kill -TERM -- -$SRV 2>/dev/null; sleep 1; kill -KILL -- -$SRV 2>/dev/null
exit $RC
