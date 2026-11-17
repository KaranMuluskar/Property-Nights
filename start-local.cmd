@echo off
cd /d "%~dp0"
if not exist .env (
  echo Copy .env.example to .env and configure it first.
  pause
  exit /b 1
)
pnpm install
if errorlevel 1 exit /b 1
pnpm build
if errorlevel 1 exit /b 1
pnpm start
