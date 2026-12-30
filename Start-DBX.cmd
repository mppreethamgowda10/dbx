@echo off
cd /d "%~dp0"
echo DBX requires Ubuntu in WSL with Node.js and GCC.
echo Once the server starts open http://127.0.0.1:3000 in your browser.
wsl.exe --cd "%cd%" sh -c "sh hosted.sh && node server.js"
pause
