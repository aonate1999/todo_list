# Prueba Técnica - Todo List

Esta carpeta contiene una pequeña app de tareas y un servidor para persistencia en una base SQLite llamada `todo_list_db.sqlite`.

Estructura relevante:
- `Frontend.HTML` - Página principal (usa `css/Style.css` y `js/main.js`).
- `css/Style.css` - Estilos.
- `js/main.js` - Lógica del frontend. Por defecto intenta usar `window.API_BASE` si está definido.
- `server/` - Servidor Express + SQLite.

Cómo ejecutar el servidor (desde la carpeta `server`):

```bash
cd server
npm install
npm start
```

El servidor arranca en `http://localhost:3000` por defecto y crea `todo_list_db.sqlite` en la carpeta `server`.

Cómo probar la app en modo API:
1. Arrancar el servidor (ver pasos anteriores).
2. Abrir `Frontend.HTML` en el navegador (doble clic o desde un servidor estático).
   - El frontend define `window.API_BASE = 'http://localhost:3000'` y sincronizará tareas con la BD.

Notas:
- Si no quieres usar el servidor, borra o comenta la línea que define `window.API_BASE` en `Frontend.HTML`; la app usará `localStorage`.
- Endpoints disponibles:
  - `GET /tasks` - obtener todas las tareas
  - `POST /tasks/bulk` - reemplazar todas las tareas (acepta array JSON)
  - `POST /tasks` - crear/insertar tarea
  - `PUT /tasks/:id` - actualizar tarea
  - `DELETE /tasks/:id` - eliminar tarea
  - `POST /tasks/clear_completed` - borrar completadas

Conexión a una base MySQL/MariaDB existente
------------------------------------------------
El servidor puede usar MySQL si configuras variables de entorno. Por ejemplo crea un archivo `.env` dentro de `server/` con:

```
DB_TYPE=mysql
MYSQL_HOST=localhost
MYSQL_USER=tu_usuario
MYSQL_PASSWORD=tu_contraseña
MYSQL_DATABASE=todo_list_db
MYSQL_PORT=3306
```

Al iniciar, el servidor crea (si no existe) la tabla `Tareas` y una columna `ExternalID` para asociar los IDs del frontend. La definición utilizada es equivalente a:

```sql
CREATE TABLE IF NOT EXISTS Tareas (
   ID_Tarea INT AUTO_INCREMENT PRIMARY KEY,
   Titulo VARCHAR(255) NOT NULL,
   Descripcion TEXT,
   Fecha_Vencimiento DATE,
   Estado VARCHAR(50) DEFAULT 'Pendiente',
   ExternalID VARCHAR(255)
);
```

Si ya tienes una tabla `Tareas` con la estructura que has mostrado, el servidor añadirá `ExternalID` si falta.

Mapeo de campos entre frontend y la tabla `Tareas`:
- `Titulo` <- texto de la tarea (frontend `text`)
- `Estado` <- `'Pendiente'` o `'Completada'` (frontend `completed` boolean)
- `ExternalID` <- ID del frontend (cadena) para mantener consistencia entre cliente y servidor

Prueba rápida con MySQL:
1. Crear `.env` con tus credenciales
2. `cd server && npm install && npm start`
3. Iniciar la app y abrir `Frontend.HTML` (el `window.API_BASE` ya apunta a `http://localhost:3000`)

Notas:
- Si prefieres mantener la tabla exactamente como la definiste y no añadir columnas, puedo actualizar el servidor para no crear `ExternalID` y, en su lugar, usar `ID_Tarea` como fuente de verdad (pero tu frontend tendría que aceptar IDs numéricos). Indícame tu preferencia.
