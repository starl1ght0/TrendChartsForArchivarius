@echo off
setlocal

echo TrendChartsForArchivarius demo runner

node -v >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Install Node.js LTS first.
  exit /b 1
)

npm -v >nul 2>nul
if errorlevel 1 (
  echo npm not found. Reinstall Node.js LTS.
  exit /b 1
)

if not exist ".env" (
  echo .env not found. Create it (DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD/PORT).
  exit /b 1
)

echo Installing dependencies...
call npm install
if errorlevel 1 exit /b 1

echo Initializing database and seeding demo data...
call npm run init-db
if errorlevel 1 exit /b 1

echo Starting server...
call npm start

endlocal

