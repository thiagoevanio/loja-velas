@echo off
title Configurar Mercado Pago
cd /d "%~dp0"
echo Abrindo a janela das chaves do Mercado Pago...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\configurar-mercadopago.ps1"
echo.
pause
