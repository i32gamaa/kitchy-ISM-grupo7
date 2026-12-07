# Publicar una versión nueva de Kitchy

Un solo comando compila el APK, lo sube a GitHub Releases y deja el backend listo para avisar a los usuarios.

## Configuración (una sola vez)
1. Crea en GitHub un repo **público** vacío para los APKs (ej. `kitchy-releases`). Público porque tus compañeros
   descargan sin iniciar sesión; el APK no contiene secretos (la clave JWT vive solo en el servidor).
2. Instala el GitHub CLI: `winget install GitHub.cli`, cierra y abre la terminal, y haz `gh auth login`.
3. Edita `scripts/release.config.json` y pon `"releasesRepo": "tu_usuario/kitchy-releases"`.
4. Para esta primera vez, los compañeros que ya tienen la v3 de Drive recibirán el aviso apuntando a la URL nueva
   (la guarda el backend; no hace falta tocar nada en la app).

## Cada versión
```
npm run release -- --notes "Qué hay de nuevo"
```
- `--soft`: aviso no bloqueante para quien ya tenga una versión soportada (por defecto es obligatoria).
- `--dry-run`: muestra qué haría sin cambiar nada.
- `--skip-tests`: salta tsc y jest (no recomendado).

Después: `git add -A && git commit && git push`, espera a que Render esté «Live» y comprueba `/api/app/version`.
Si falla algo antes de publicar, el script restaura los ficheros de versión.
