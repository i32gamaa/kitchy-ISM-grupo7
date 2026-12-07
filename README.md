# Kitchy

Kitchy es una aplicación móvil para organizar la cocina de un hogar compartido. Reúne en un solo sitio la despensa, la lista de la compra, las recetas y la comunicación entre las personas que viven juntas, y se sincroniza entre todos los miembros del hogar.

Es un proyecto académico del Grupo 7 de ISM (Universidad de Córdoba). El cliente es una app Android escrita en React Native y el servidor es una API en ASP.NET Core con base de datos PostgreSQL alojada en Supabase.

## Descarga de la aplicación

El APK de Android se descarga desde [la última versión publicada](https://github.com/i32gamaa/kitchy-releases/releases/latest/download/Kitchy.apk) (todas las versiones, en [Releases](https://github.com/i32gamaa/kitchy-releases/releases)). La app se conecta a un servidor publicado en Internet, por lo que no hace falta instalar nada más. Las actualizaciones posteriores las avisa la propia app al abrirla.

**Requisitos:** un móvil o tablet Android de 64 bits (prácticamente todos los modelos recientes). No es compatible con el emulador de PC.

**Instalación:**
1. Descargar `Kitchy.apk` y abrirlo desde el dispositivo.
2. Si Android lo pide, permitir la instalación de aplicaciones de origen desconocido para la app desde la que se abre el archivo (navegador o gestor de archivos).
3. Si Google Play Protect muestra un aviso, elegir «Instalar de todos modos». El APK está firmado con una clave de desarrollo y no se distribuye por Google Play.
4. Abrir Kitchy y crear una cuenta con el botón «Regístrate gratis».

El servidor se aloja en un plan gratuito que se suspende tras un rato sin uso, así que la primera conexión después de una pausa puede tardar hasta un minuto.

## Qué permite hacer

**Despensa**
- Inventario por hogar con ubicación (nevera, despensa, congelador), cantidad, precio y fecha de caducidad.
- Semáforo de caducidad y sección de productos urgentes, con acceso directo a su ficha para editarlos.
- Alta de productos escaneando el código de barras (consulta a Open Food Facts) o fotografiando el ticket de compra, cuyo texto se reconoce en el propio dispositivo con ML Kit.

**Lista de la compra**
- Lista compartida que se actualiza en tiempo real y funciona sin conexión; los cambios se sincronizan al recuperarla.
- Cálculo de lo que falta respecto a una receta y envío de esos productos a la lista.
- Radar de supermercados: avisa cuando el usuario pasa a menos de 150 m de un supermercado y hay productos pendientes en el hogar activo. Se pueden guardar supermercados propios a partir de la ubicación actual.
- Lectura de etiquetas NFC que abren directamente la lista del hogar.

**Recetas y cocina**
- Recetas del hogar y sugerencias a partir de lo que hay en la despensa.
- Modo cocina manos libres: pasos guiados con lectura en voz alta y control por comandos de voz, con botones táctiles de respaldo.

**Hogares y chat**
- Varios hogares por usuario, con código de invitación para unirse.
- Chat del hogar con texto, fotos, vídeos y recetas compartidas, y avisos de actividad (por ejemplo, una compra escaneada).
- Campana de notificaciones con los mensajes pendientes de todos los hogares.

## Arquitectura

```
┌────────────────────────┐        HTTPS / SignalR        ┌──────────────────────────┐
│  App Android           │ ────────────────────────────► │  API ASP.NET Core (.NET 8)│
│  React Native 0.88     │ ◄──────────────────────────── │  JWT Bearer, Swagger      │
│  Redux Toolkit         │                               └────────────┬─────────────┘
│  AsyncStorage (offline)│                                            │ EF Core
└────────────────────────┘                               ┌────────────▼─────────────┐
                                                         │ PostgreSQL (Supabase)     │
                                                         │ SQLite local en desarrollo│
                                                         └──────────────────────────┘
```

### Aplicación móvil (`src/`)

| Carpeta | Contenido |
| --- | --- |
| `screens/` | Pantallas y sus componentes (inicio, lista, cocina, hogares, chat, escáneres, perfil) |
| `services/` | Acceso a la API, SignalR, voz, NFC, geolocalización, permisos y notificaciones |
| `store/` | Estado global con Redux Toolkit (`auth`, `inventory`, `shoppingList`, `recipes`, `hardware`, `houseSocial`) |
| `components/`, `theme/`, `hooks/`, `utils/` | Elementos reutilizables, tema oscuro, hooks y utilidades |

El estado se guarda en AsyncStorage y las acciones del usuario se aplican de forma optimista, con marcha atrás si el servidor las rechaza. La interfaz se adapta a móvil y tablet, en vertical y en horizontal.

### Servidor (`backend/`)

Arquitectura en capas, con la lógica de negocio en los servicios y no en los controladores:

| Proyecto | Responsabilidad |
| --- | --- |
| `Kitchy.API` | Controladores REST, hubs de SignalR, autenticación y configuración |
| `Kitchy.Services` | Reglas de negocio (inventario, lista, recetas, chat, OCR, autenticación) |
| `Kitchy.Core` | Entidades, DTOs e interfaces |
| `Kitchy.Infrastructure` | Contexto de EF Core, repositorios y datos iniciales |
| `Kitchy.Tests` | Pruebas unitarias y de integración (xUnit) |

La autenticación usa JWT Bearer y cada petición se valida contra la pertenencia del usuario al hogar, de modo que los datos de un hogar nunca son visibles para otro. El esquema SQL de referencia está en `backend/schema.sql`.

## Tecnologías

- **Cliente:** React Native 0.88 (Nueva Arquitectura, Hermes), React 19, TypeScript, Redux Toolkit, SignalR, Vision Camera, ML Kit (OCR y códigos de barras), NFC Manager, Notifee.
- **Servidor:** .NET 8, ASP.NET Core, Entity Framework Core, SignalR, Swagger, BCrypt.
- **Datos:** PostgreSQL en Supabase; SQLite como alternativa local.
- **Pruebas:** Jest y React Native Testing Library en el cliente; xUnit en el servidor.

## Puesta en marcha

### Requisitos

- Node.js 22.11 o superior y JDK 17.
- Android SDK con `adb` en el `PATH`, y un dispositivo Android con la depuración USB activada.
- SDK de .NET 8.
- En Windows, clonar el repositorio en una ruta corta (por ejemplo `C:\kitchy-ISM-grupo7`) para no superar el límite de longitud de rutas al compilar el código nativo.

### 1. Servidor

Desde `backend/Kitchy.API`, guardar fuera del repositorio la clave de firma de los tokens y, opcionalmente, la conexión a PostgreSQL:

```bash
dotnet user-secrets set "Jwt:Key" "<clave aleatoria de al menos 32 bytes>"
dotnet user-secrets set "ConnectionStrings:PostgreSQL" "<cadena de conexión de Supabase>"
```

Si no se define la conexión a PostgreSQL, la API usa una base SQLite local (`kitchy_local.db`). En el primer arranque se crean las tablas y unos datos de demostración.

Desde la raíz del proyecto:

```bash
npm run api
```

La API queda escuchando en `http://localhost:5066`, con la documentación de Swagger en `/swagger`. El script `npm run api` equivale a `dotnet run` y además limpia las variables que la extensión C# Dev Kit de VS Code añade a sus terminales y que rompen la compilación.

### 2. Aplicación

```bash
npm install
npm start                      # servidor Metro, en una terminal
npm run adb:reverse            # puentes USB hacia Metro y la API
npm run android                # compila e instala en el dispositivo
```

Con varios dispositivos conectados: `npm run android -- --device <id>`. Hay que repetir `npm run adb:reverse` cada vez que se reconecte el cable.

## Pruebas

```bash
npx jest --runInBand --forceExit        # cliente
dotnet test backend/Kitchy.sln          # servidor
npm run ui:audit                        # auditoría visual con el dispositivo conectado
```

`ui:audit` rota el dispositivo, recorre las pestañas y analiza la jerarquía de vistas para detectar texto cortado, elementos fuera de pantalla y controles solapados. Los informes se guardan en `ui-audit/`, que no se versiona.

## Notas sobre el hardware

- Las funciones que dependen de sensores (cámara, micrófono, ubicación, NFC) piden permiso en el momento de usarse y ofrecen una alternativa manual si se deniega o el dispositivo no lo tiene. Algunas tablets, como la Xiaomi Pad 5, no incluyen NFC.
- El radar de supermercados necesita el permiso de ubicación «Permitir todo el tiempo» y se detiene por completo al cerrar sesión.
