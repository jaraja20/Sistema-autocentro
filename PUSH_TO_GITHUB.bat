@echo off
echo ========================================
echo Sistema de Autocentro Nasser
echo Subiendo a GitHub...
echo ========================================
echo.

REM Navegar a la carpeta del proyecto
cd /d "C:\Users\TI\Desktop\Proyecto sistema de espera autocentro"

REM Configurar git si no está configurado
git config user.name "jaraja20"
git config user.email "jhonivillalba20@gmail.com"

REM Agregar todos los cambios
echo Agregando archivos...
git add .

REM Hacer commit
echo Creando commit...
git commit -m "Sistema de Autocentro Nasser - Gestión de espera completo"

REM Agregar remoto si no existe
git remote add origin https://github.com/jaraja20/Sistema-autocentro.git 2>nul

REM Establecer branch a main
git branch -M main

REM Hacer push
echo.
echo Subiendo a GitHub...
git push -u origin main

echo.
echo ========================================
echo ✓ Subido exitosamente a GitHub!
echo ========================================
pause
