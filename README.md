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
