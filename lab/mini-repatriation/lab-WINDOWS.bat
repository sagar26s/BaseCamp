@echo off
REM One-command runner for the mini-repatriation lab (Windows). Mac/Linux: ./lab.sh
REM   lab-WINDOWS.bat --dry-run           whole AWS sequence against a fake local S3 (no account, no .env)
REM   lab-WINDOWS.bat preflight           check .env: keys, region, bucket, permissions
REM   lab-WINDOWS.bat                     real AWS run -^> results\lab-aws.json
REM   lab-WINDOWS.bat --minio --cleanup   real run with MinIO in Docker, then delete the S3 test files
REM   lab-WINDOWS.bat cleanup             delete the lab objects from S3 (add --delete-bucket to remove the empty bucket)
REM   lab-WINDOWS.bat local               original local demo -^> results\lab-local.json
REM   lab-WINDOWS.bat help                all options
REM Step-by-step guide: DHARM-GUIDE.md. All the logic is in scripts\lab.mjs, which also checks the Node.js version.
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node.js 20 or newer ^(LTS^) from https://nodejs.org, then open a NEW terminal and run lab-WINDOWS.bat again.
  exit /b 1
)
if not exist "node_modules\@aws-sdk\client-s3" (
  where npm >nul 2>nul
  if errorlevel 1 (
    echo npm was not found. Reinstall Node.js from https://nodejs.org ^(npm comes with it^), then open a NEW terminal.
    exit /b 1
  )
)
node scripts\lab.mjs %*
exit /b %errorlevel%
