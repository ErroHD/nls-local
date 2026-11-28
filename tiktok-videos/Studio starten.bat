@echo off
cd /d "%~dp0studio"
if not exist node_modules call npm install || goto :fail
call npm run build || goto :fail
rem The server opens the browser itself once it is listening.
call npm start -- --open
goto :eof
:fail
echo Start fehlgeschlagen. Fenster offen lassen und Meldung oben lesen.
pause
