# Sistema de Autocentro Nasser - Setup GitHub

## ✅ Opción 1: Ejecutar Script (Recomendado)

1. **Haz doble clic** en el archivo `PUSH_TO_GITHUB.bat`
2. Será más rápido y automatizado
3. Se subirá todo el proyecto a GitHub automáticamente

---

## ✅ Opción 2: Hacerlo Manualmente desde PowerShell

Abre **PowerShell** y ejecuta estos comandos:

```powershell
# Ir a la carpeta del proyecto
cd "C:\Users\TI\Desktop\Proyecto sistema de espera autocentro"

# Configurar git (si es la primera vez)
git config user.name "jaraja20"
git config user.email "jhonivillalba20@gmail.com"

# Agregar todos los archivos
git add .

# Crear commit
git commit -m "Sistema de Autocentro Nasser - Gestión de espera completo"

# Agregar repositorio remoto
git remote add origin https://github.com/jaraja20/Sistema-autocentro.git

# Cambiar rama a main
git branch -M main

# Subir a GitHub
git push -u origin main
```

---

## 📌 Notas Importantes

- **Primera vez:** Git te pedirá que hagas login en GitHub si no lo has hecho
- **Si da error `remote already exists`:** Ejecuta primero:
  ```powershell
  git remote remove origin
  ```
  Luego vuelve a agregar con `git remote add origin ...`

- **Si necesitas cambiar la URL remota:**
  ```powershell
  git remote set-url origin https://github.com/jaraja20/Sistema-autocentro.git
  ```

---

## ✨ Lo que está listo para subir:

✅ Sistema completo de React con Vite  
✅ Integración con Firebase  
✅ Panel de Operador (gestión de servicios)  
✅ Panel de Admin (servicios, operadores, estadísticas)  
✅ Pantalla de espera con anuncios de voz  
✅ Sistema de tickets imprimibles  
✅ Diseño moderno y profesional  
✅ Responsivo en todos los dispositivos  

---

## 🎯 Después de subir

Puedes ver tu código en:
```
https://github.com/jaraja20/Sistema-autocentro
```

¡Éxito! 🚀
