@echo off
title Sleep Probe receiver
node.exe "%~dp0tools\receive.mjs"
if errorlevel 1 pause
