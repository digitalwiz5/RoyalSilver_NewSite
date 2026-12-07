@echo off
rem ============================================================
rem  Royal Silver - upload a new version to www.royalsilver.net
rem
rem  Usage (in the project folder):
rem    deploy                  upload the branch you are on now
rem    deploy feat/some-branch switch to that branch, then upload it
rem
rem  Steps: fetch from GitHub, switch branch, pull, install,
rem  production build, wrangler deploy to royalsilver-prod,
rem  check the site answers. Stops at the first error.
rem ============================================================
setlocal
cd /d "%~dp0"

set "BRANCH=%~1"
if "%BRANCH%"=="" for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD') do set "BRANCH=%%b"

echo.
echo === Royal Silver deploy: branch %BRANCH% ===
echo.

rem npm sometimes rewrites package-lock.json; that is not a real change.
git checkout -- package-lock.json >nul 2>&1

git diff --quiet
if errorlevel 1 goto dirty
git diff --cached --quiet
if errorlevel 1 goto dirty

echo [1/6] Fetching from GitHub...
git fetch origin
if errorlevel 1 goto fail

git rev-parse --verify --quiet "origin/%BRANCH%" >nul
if errorlevel 1 (
  echo.
  echo ERROR: branch "%BRANCH%" was not found on GitHub. Check the name and try again.
  goto fail
)

echo [2/6] Switching to %BRANCH%...
git checkout "%BRANCH%"
if errorlevel 1 goto fail

echo [3/6] Pulling the latest version...
git pull --ff-only origin "%BRANCH%"
if errorlevel 1 goto fail

rem Safety: warn if this branch is missing changes from the last version uploaded from this computer.
git rev-parse --verify --quiet live >nul
if not errorlevel 1 (
  git merge-base --is-ancestor live HEAD
  if errorlevel 1 (
    echo.
    echo WARNING: this branch does NOT include everything that is on the site now.
    echo Uploading it may remove recent fixes from the site.
    set "ANSWER="
    set /p "ANSWER=Type YES to upload anyway, or press Enter to stop: "
    call :checkyes
    if errorlevel 1 goto stopped
  )
)

echo.
git log -1 --format="Version to upload: %%h  %%s  (%%cr)"
set "ANSWER="
set /p "ANSWER=Upload this to www.royalsilver.net? Type YES to continue: "
call :checkyes
if errorlevel 1 goto stopped

echo [4/6] Installing packages...
call npm.cmd install --no-save --no-audit --no-fund
if errorlevel 1 goto fail

echo [5/6] Building the production version...
call npm.cmd run build
if errorlevel 1 goto fail

echo [6/6] Uploading to Cloudflare (royalsilver-prod)...
call npx.cmd wrangler deploy --name royalsilver-prod
if errorlevel 1 (
  echo.
  echo If wrangler asked you to log in, run:  npx.cmd wrangler login
  echo then run deploy again.
  goto fail
)

git tag -f live >nul

echo.
echo Checking the site...
for /f %%c in ('curl.exe -s -o nul -w "%%{http_code}" https://www.royalsilver.net/') do set "CODE=%%c"
if "%CODE%"=="200" (
  echo www.royalsilver.net answers OK.
) else (
  echo WARNING: www.royalsilver.net answered %CODE%. Open the site and check it.
)

echo.
echo === DONE - uploaded %BRANCH% ===
echo Now tell Claude that the upload is done, and Claude will check the site.
echo.
pause
exit /b 0

:checkyes
if /i "%ANSWER%"=="YES" exit /b 0
exit /b 1

:dirty
echo.
echo ERROR: there are unsaved code changes in this folder:
git status --short --untracked-files=no
echo Nothing was uploaded. Ask Claude what to do with these changes.
goto end_error

:stopped
echo.
echo Stopped. Nothing was uploaded.
goto end_error

:fail
echo.
echo ERROR: the deploy stopped. Nothing new was uploaded to the site.
echo Copy the text above and send it to Claude.

:end_error
echo.
pause
exit /b 1
