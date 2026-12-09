
@echo off
cd /d "%~dp0"

set "PORT=9000"
set "HOST=127.0.0.1"

node --disable-warning=ExperimentalWarning server.js

pause

