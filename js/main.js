// Manejo de tareas: persistencia en localStorage o backend y renderizado inicial
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('todo-form');
  const input = document.getElementById('todo-input');
  const list = document.getElementById('todo-list');
  const clearBtn = document.getElementById('clear-completed');
  const STORAGE_KEY = 'todoTasks';

  // Optional API base URL. If set (e.g. window.API_BASE = 'http://localhost:3000'),
  // the app will sync with the backend. Otherwise falls back to localStorage.
  
  // API para guardar en la web ####
  const API_BASE = 'http://localhost:3000';  

  let tasks = [];

  // --- Persistence helpers (dual: API or localStorage) ---
  async function save() {
    console.log('Guardando', API_BASE);
    if (API_BASE) {
      try {
        await fetch(`${API_BASE}/tasks/bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tasks),
        });
      } catch (e) {
        //// ignore network errors (fallback to localStorage)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      }
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    }
  }

  async function load() {
    console.log('Cargando', API_BASE);
    if (API_BASE) {
      try {
        const res = await fetch(`${API_BASE}/tasks`);
        if (res.ok) {
          tasks = await res.json();
          return;
        }
      } catch (e) {
        // fallback to localStorage if API fails
      }
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      tasks = raw ? JSON.parse(raw) : [];
    } catch (e) {
      tasks = [];
    }
  }

  function createTaskElement(task) {
    const li = document.createElement('li');
    li.className = 'todo-item' + (task.completed ? ' completed' : '');
    li.setAttribute('data-id', task.id);

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!task.completed;
    checkbox.addEventListener('change', () => {
      toggleTask(task.id);
    });

    const content = document.createElement('div');
    content.className = 'content';
    content.textContent = task.text;

    const actions = document.createElement('div');
    actions.className = 'actions';

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'icon-btn delete';
    deleteBtn.textContent = 'Eliminar';
    deleteBtn.addEventListener('click', () => {
      deleteTask(task.id);
    });

    actions.appendChild(deleteBtn);
    li.appendChild(checkbox);
    li.appendChild(content);
    li.appendChild(actions);

    return li;
  }

  function render() {
    list.innerHTML = '';
    if (!Array.isArray(tasks) || tasks.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'No hay tareas. Añade una en el cuadro de arriba.';
      p.style.color = 'var(--muted)';
      list.appendChild(p);
      return;
    }

    tasks.forEach(task => {
      const el = createTaskElement(task);
      list.appendChild(el);
    });
  }

  function addTask(text) {
    const task = { id: Date.now().toString(), text: text.trim(), completed: false };
    tasks.unshift(task);
    let res = save().then(render);
    console.log(res);
    //save().then(render);
  }

  function toggleTask(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    t.completed = !t.completed;
    save().then(render);
  }

  function deleteTask(id) {
    tasks = tasks.filter(x => x.id !== id);
    save().then(render);
  }

  function clearCompleted() {
    tasks = tasks.filter(x => !x.completed);
    save().then(render);
  }

  // Event listeners
  form.addEventListener('submit', (e) => {
    console.log('Añadiendo tarea');
    e.preventDefault();
    const val = input.value;
    if (!val.trim()) return;
    addTask(val);
    input.value = '';
    input.focus();
  });

  clearBtn.addEventListener('click', () => {
    clearCompleted();
  });

  // Inicializar (cargar desde API o localStorage)
  load().then(render);
});
