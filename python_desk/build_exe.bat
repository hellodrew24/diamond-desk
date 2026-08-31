@echo off
cd /d "%~dp0"
py -m pip install --upgrade pyinstaller
py -m PyInstaller --noconfirm diamond_desk.spec
echo.
echo Built: dist\DiamondDesk.exe
echo Copy that file anywhere and double-click it.
pause
