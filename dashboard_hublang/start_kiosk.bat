@echo off
title Launcher Dashboard Hublang Kiosk
color 0b

echo ========================================================
echo        DASHBOARD HUBLANG - KIOSK & MOBILE ENGINE
echo              Perumda Air Minum (SIMPADU)
echo ========================================================
echo.
echo Menjalankan local web server PHP di port 8000...
echo.

cd /d "%~dp0"

:: Jalankan browser setelah 2 detik
start "" "http://localhost:8000"

:: Jalankan PHP built-in server
php -S localhost:8000

pause

