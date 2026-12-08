@echo off
title Configurar Melhor Envio
cd /d "%~dp0"
echo Abrindo a janela do token do Melhor Envio...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\configurar-melhorenvio.ps1"
echo.
pause
