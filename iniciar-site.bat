@echo off
chcp 65001 >nul
title Site - Velas (servidor local)
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao foi encontrado. Instale em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Instalando dependencias pela primeira vez, aguarde...
  call npm install
  if errorlevel 1 (
    echo Falha ao instalar as dependencias.
    pause
    exit /b 1
  )
)

echo.
echo Iniciando o site... o navegador vai abrir sozinho.
echo Para desligar o site, feche esta janela.
echo.
call npm run dev -- --open

pause
