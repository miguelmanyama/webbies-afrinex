#!/bin/bash
# Tick planifié (US-240, US-241) toutes les 5 min par cron sur l'hôte : remplace EventBridge (aucun coût).
docker exec afrinex-web node -e "fetch('http://127.0.0.1:3000/api/cron/tick',{method:'POST',headers:{'x-cron-secret':process.env.CRON_SECRET}}).then(async r=>{const t=await r.text();console.log(r.status,t);process.exit(r.ok?0:1)}).catch(e=>{console.error(e);process.exit(1)})" 2>&1 | logger -t afrinex-tick
