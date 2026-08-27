@echo off
cd /d C:\Users\Admin\Desktop\leadfinder
start "leadfinder-backend" /min cmd /k "npm run dev"
cd /d C:\Users\Admin\Desktop\leadfinder\frontend
start "leadfinder-frontend" /min cmd /k "npm run dev"
