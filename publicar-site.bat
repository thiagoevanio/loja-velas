@echo off
chcp 65001 >nul
title Publicar site na internet
cd /d "%~dp0"

echo Preparando o site...
call npm run build
if errorlevel 1 (
  echo Falha ao preparar o site.
  pause
  exit /b 1
)

echo.
echo Enviando para a internet...
call npx firebase deploy --only hosting --project loja-velas-3929
echo.
echo Pronto! O site esta em https://loja-velas-3929.web.app
pause
