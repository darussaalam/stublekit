@echo off
title Stublekit - Push ke GitHub Pages
cd /d "%~dp0"

echo ========================================================
echo   STUBLEKIT - DEPLOY KE GITHUB PAGES
echo ========================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Git belum terinstall di Windows ini.
  pause
  exit /b 1
)

if not exist ".git" (
  git init
  git branch -M main
)

git config user.name >nul 2>&1
if errorlevel 1 goto :set_git_name
goto :check_git_email

:set_git_name
set "GIT_NAME="
set /p GIT_NAME=Masukkan Nama Git Anda (contoh: darussaalam): 
if "%GIT_NAME%"=="" (
  echo Nama Git tidak boleh kosong.
  pause
  exit /b 1
)
git config --global user.name "%GIT_NAME%"

:check_git_email
git config user.email >nul 2>&1
if errorlevel 1 goto :set_git_email
goto :check_remote

:set_git_email
set "GIT_EMAIL="
set /p GIT_EMAIL=Masukkan Email GitHub Anda (contoh: darussaalam@users.noreply.github.com): 
if "%GIT_EMAIL%"=="" (
  echo Email Git tidak boleh kosong.
  pause
  exit /b 1
)
set "GIT_EMAIL=%GIT_EMAIL: =%"
git config --global user.email "%GIT_EMAIL%"

:check_remote
git remote -v | findstr /i "origin" >nul 2>&1
if errorlevel 1 goto :add_remote
goto :do_push

:add_remote
set "REPO_URL="
set /p REPO_URL=Masukkan URL repo GitHub Anda (mis. https://github.com/darussaalam/stublekit.git): 
if "%REPO_URL%"=="" (
  echo URL tidak boleh kosong.
  pause
  exit /b 1
)
set "REPO_URL=%REPO_URL:"=%"
set "REPO_URL=%REPO_URL: =%"
git remote add origin "%REPO_URL%"
if errorlevel 1 (
  echo [ERROR] Gagal menambahkan remote origin.
  pause
  exit /b 1
)

:do_push
git add -A
git diff --cached --quiet
if errorlevel 1 goto :do_commit
git rev-parse --verify HEAD >nul 2>&1
if errorlevel 1 goto :do_commit
echo Tidak ada perubahan baru untuk di-commit, langsung push...
goto :push_now

:do_commit
git commit -m "Deploy Stublekit ke GitHub Pages"
if errorlevel 1 (
  echo.
  echo [ERROR] Gagal melakukan git commit. Periksa identitas user.name dan user.email Git Anda.
  pause
  exit /b 1
)

:push_now
git push -u origin main
if errorlevel 1 (
  echo.
  echo [ERROR] Push gagal. Pastikan repo GitHub sudah dibuat dan akun Git Anda sudah login.
  pause
  exit /b 1
)

echo.
echo [SELESAI] Buka Settings - Pages di repo GitHub Anda, lalu pilih Source: GitHub Actions.
pause
