@echo off
chcp 65001 >nul 2>&1

REM Check Admin
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Please run as Administrator
    pause
    exit /b 1
)

setlocal enabledelayedexpansion
set LOGFILE=%~dp0setup.log

cls
echo ==========================================
echo   TempVoice Bot Setup
echo ==========================================
echo.

REM Check Node.js
echo Checking Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo Node.js not found
    echo Please install manually: https://nodejs.org/
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
    echo Node.js !NODE_VERSION! found
)

REM Check Docker
echo Checking Docker...
docker --version >nul 2>&1
if errorlevel 1 (
    echo Docker not found
    echo Please install manually: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
) else (
    echo Docker found
)

REM Check Docker running
echo Checking Docker Desktop...
docker ps >nul 2>&1
if errorlevel 1 (
    echo Docker Desktop is not running
    echo Please start Docker Desktop manually
    pause
    exit /b 1
) else (
    echo Docker Desktop is running
)

echo.
echo ==========================================
echo   1/4 Installing dependencies
echo ==========================================
echo.

call npm install
if errorlevel 1 (
    echo npm install failed
    pause
    exit /b 1
)
echo Dependencies installed

echo.
echo ==========================================
echo   2/4 Creating .env file
echo ==========================================
echo.

if not exist .env (
    copy .env.sample .env >nul
    del .env.sample
    echo .env file created
    echo.
    echo Please edit .env file:
    echo   - DISCORD_TOKEN=your_bot_token
    echo   - APPLICATION_ID=your_application_id
    echo.
    timeout /t 2 /nobreak >nul
    notepad .env
) else (
    echo .env file already exists
)

echo.
echo ==========================================
echo   3/4 Starting PostgreSQL
echo ==========================================
echo.

docker-compose up -d postgres
if errorlevel 1 (
    echo PostgreSQL start failed
    pause
    exit /b 1
)
echo PostgreSQL started

echo Waiting for database...
timeout /t 5 /nobreak >nul

echo.
echo ==========================================
echo   4/4 Initializing database
echo ==========================================
echo.

call npm run db:push
if errorlevel 1 (
    echo Database initialization failed
    pause
    exit /b 1
)
echo Database initialized

cls
echo.
echo ==========================================
echo   Setup Complete
echo ==========================================
echo.
echo Start the bot:
echo   npm run dev  (development)
echo   npm start    (production)
echo.
echo See README.md for details
echo.
echo ==========================================
pause
exit /b 0
