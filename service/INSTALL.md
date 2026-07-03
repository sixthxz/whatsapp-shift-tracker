# lurnelly - Instalacion

## Requisitos

- Windows 10/11 o Windows Server.
- Node.js LTS instalado.
- Una key entregada por el administrador.

## Instalacion con Setup

1. Ejecuta `LurnellySetup-<version>.exe`.

2. Escribe la key en la pagina del instalador.

3. La key no se imprime en consola ni se pasa por linea de comandos.

4. El instalador valida la key contra el dashboard y escribe `.env` usando los defaults de `.env.example`.

5. El instalador instala dependencias y comandos necesarios. No inicia el servicio.

6. Cuando quieras iniciar el servicio, usa el shortcut `Lurnelly > Start` o ejecuta `start.bat`.

7. Abre el panel local:

   http://localhost:3001

8. Escanea el QR desde el panel local.

9. La informacion tecnica esta en:

   http://localhost:3001/info

## Instalacion manual desde carpeta

1. Copia los archivos en una carpeta permanente, por ejemplo:

   C:\Lurnelly

2. Copia la key al portapapeles.

3. Ejecuta `install.bat`.

4. Cuando el instalador lo pida, presiona Enter para leer el token desde el portapapeles.

5. La key no se imprime. Cuando este cargada veras `Key [Ready]`.

6. El instalador valida la key contra el dashboard y escribe `.env` usando los defaults de `.env.example`.

7. El instalador instala dependencias, PM2 y deja `lurnelly` corriendo en background.

8. Escanea el QR de WhatsApp desde el panel local o desde `logs.bat`.

9. Abre el panel local:

   http://localhost:3001

## Comandos

- `logs.bat`: ver logs.
- `restart.bat`: reiniciar el bot.
- `stop.bat`: detener el bot.
- `start.bat`: iniciar el bot.
- `uninstall.bat`: quitar `lurnelly` de PM2.

## Actualizar configuracion

El bot carga la configuracion del dashboard una sola vez al iniciar; no hay
polling periodico. Para aplicar cambios hechos en el dashboard:

- Usa el boton `Actualizar config` en el panel local (http://localhost:3001), o
- Reinicia el bot con `restart.bat`.

## Build del instalador

1. Instala Inno Setup 6 en la maquina de build.
2. Actualiza `package.json` y `.env.example` con la version nueva.
3. Ejecuta:

   npm run package:installer

4. El instalador queda en `dist\LurnellySetup-<version>.exe`.

## Notas

- No compartas la key.
- Si el portapapeles no funciona, escribe `M` en el instalador para usar input manual oculto.
- Puedes copiar solo la key o una linea como `BOT_INSTANCE_TOKEN=...`; el instalador extrae el valor.
- No copies `.bot_device_id` entre maquinas.
- Si otro equipo usa el mismo token al mismo tiempo, el dashboard bloqueara el segundo por lease.
- Cambiar `BOT_CLIENT_ID` despues de escanear QR puede pedir un nuevo escaneo.
- El panel local y `/health` escuchan en `BOT_HOST=127.0.0.1` por defecto, asi que solo responden desde la misma maquina.
- Para exponerlos en red hay que cambiarlo explicitamente a `BOT_HOST=0.0.0.0`.
- `/status` y `/groups` requieren `x-api-key` y no funcionan si `BOT_ADMIN_KEY` esta vacio.
- El bot no se actualiza automaticamente. El administrador indicara cuando haya una nueva version.
