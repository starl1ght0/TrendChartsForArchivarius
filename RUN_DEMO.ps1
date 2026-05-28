$ErrorActionPreference = "Stop"

Write-Host "TrendChartsForArchivarius demo runner"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js not found. Install Node.js LTS first."
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw "npm not found. Reinstall Node.js LTS."
}

if (-not (Test-Path ".\.env")) {
  throw ".env not found. Create it (DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD/PORT)."
}

Write-Host "Installing dependencies..."
npm install

Write-Host "Initializing database and seeding demo data..."
npm run init-db

Write-Host "Starting server..."
npm start

