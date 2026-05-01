// --- State ---
let tasks = [];
let categories = ["Travail", "Personnel", "Urgent", "Projets"];
let currentFilter = "all"; // category
let currentTypeFilter = "all"; // all, completed, pending
let currentSearch = "";
let currentSort = "date";
let taskToDeleteId = null;
let currentView = "list"; // list or calendar
let calendarDate = new Date();
let notifiedTasks = new Set(); // Track tasks that already fired notifications in this session

// --- DOM Elements ---
const taskList = document.getElementById('taskList');
const calendarView = document.getElementById('calendarView');
const calendarGrid = document.getElementById('calendarGrid');
const calendarMonth = document.getElementById('calendarMonth');
const remainingCount = document.getElementById('remainingCount');
const searchInput = document.getElementById('searchInput');
const sortBy = document.getElementById('sortBy');
const taskModal = document.getElementById('taskModal');
const taskForm = document.getElementById('taskForm');
const modalTitle = document.getElementById('modalTitle');
const emptyState = document.getElementById('emptyState');
const themeToggle = document.getElementById('themeToggle');
const syncIndicator = document.getElementById('syncIndicator');
const sidebarCategories = document.getElementById('sidebarCategories');
const productivityCircle = document.getElementById('productivityCircle');
const currentDateEl = document.getElementById('currentDate');
const notificationToast = document.getElementById('notificationToast');
const notifTitle = document.getElementById('notifTitle');
const notifBody = document.getElementById('notifBody');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
    loadLocalData();
    updateCategorySelects();
    updateDate();
    renderTasks();
    renderCalendar();
    await syncWithServer();
    initTheme();
    initSidebarFilters();
    initSidebarViews();
    initCalendarNav();
    initNotificationSystem();
});

// --- Notifications ---
function initNotificationSystem() {
    setInterval(checkReminders, 10000); // Check every 10 seconds
    
    document.getElementById('closeNotif').onclick = () => {
        notificationToast.classList.add('hidden');
    };
}

function checkReminders() {
    const now = new Date();
    tasks.forEach(task => {
        if (!task.completed && task.dueDate && !notifiedTasks.has(task.id)) {
            const dueDate = new Date(task.dueDate);
            if (dueDate <= now) {
                showNotification(task);
                notifiedTasks.add(task.id);
            }
        }
    });
}

function showNotification(task) {
    notifTitle.textContent = `Rappel: ${task.title}`;
    notifBody.textContent = task.category + (task.description ? ` - ${task.description}` : '');
    notificationToast.classList.remove('hidden');
    
    // Play sound if possible (optional, maybe too intrusive)
    
    // Hide after 10 seconds
    setTimeout(() => {
        notificationToast.classList.add('hidden');
    }, 10000);
}

function updateDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = new Intl.DateTimeFormat('fr-FR', options).format(new Date());
}

// --- Theme Management ---
function initTheme() {
    if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
}

themeToggle.addEventListener('click', () => {
    if (document.documentElement.classList.contains('dark')) {
        document.documentElement.classList.remove('dark');
        localStorage.theme = 'light';
    } else {
        document.documentElement.classList.add('dark');
        localStorage.theme = 'dark';
    }
});

// --- Sidebar Filters ---
function initSidebarFilters() {
    document.querySelectorAll('#sidebarFilters .category-item').forEach(item => {
        item.addEventListener('click', () => {
            document.querySelectorAll('#sidebarFilters .category-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            currentTypeFilter = item.dataset.filter;
            renderAll();
        });
    });
}

function initSidebarViews() {
    document.querySelectorAll('#sidebarViews .category-item').forEach(item => {
        item.addEventListener('click', () => {
            document.querySelectorAll('#sidebarViews .category-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            currentView = item.dataset.view;
            
            if (currentView === 'list') {
                taskList.classList.remove('hidden');
                calendarView.classList.add('hidden');
            } else {
                taskList.classList.add('hidden');
                calendarView.classList.remove('hidden');
                renderCalendar();
            }
        });
    });
}

function initCalendarNav() {
    document.getElementById('prevMonth').onclick = () => {
        calendarDate.setMonth(calendarDate.getMonth() - 1);
        renderCalendar();
    };
    document.getElementById('nextMonth').onclick = () => {
        calendarDate.setMonth(calendarDate.getMonth() + 1);
        renderCalendar();
    };
}

function renderAll() {
    renderTasks();
    if (currentView === 'calendar') renderCalendar();
}

// --- Category Management ---
function updateCategorySelects() {
    // Modal Select
    const select = document.getElementById('taskCategory');
    if (select) {
        select.innerHTML = '';
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            select.appendChild(option);
        });
    }

    // Sidebar List
    if (sidebarCategories) {
        sidebarCategories.innerHTML = '';
        
        // Add "All" internal cat if needed? No, the filters handle it.
        categories.forEach(cat => {
            const div = document.createElement('div');
            div.className = `category-item ${currentFilter === cat ? 'active' : ''}`;
            
            const dot = document.createElement('span');
            dot.className = `dot ${getCategoryColorClass(cat)}`;
            
            div.appendChild(dot);
            div.append(cat);
            
            div.onclick = () => {
                document.querySelectorAll('.sidebar .category-item').forEach(i => i.classList.remove('active'));
                div.classList.add('active');
                currentFilter = (currentFilter === cat) ? 'all' : cat;
                if (currentFilter === 'all') div.classList.remove('active');
                renderTasks();
            };
            
            sidebarCategories.appendChild(div);
        });
    }
}

function getCategoryColorClass(cat) {
    const colors = {
        "Travail": "bg-blue-400",
        "Personnel": "bg-purple-400",
        "Urgent": "bg-red-400",
        "Projets": "bg-amber-400",
        "Loisirs": "bg-green-400"
    };
    return colors[cat] || "bg-slate-400";
}

document.getElementById('addCategoryBtnSidebar').addEventListener('click', () => {
    document.getElementById('categoryModal').classList.remove('hidden');
});

document.getElementById('closeCategoryModal').addEventListener('click', () => {
    document.getElementById('categoryModal').classList.add('hidden');
});

document.getElementById('saveCategory').addEventListener('click', () => {
    const input = document.getElementById('newCategoryName');
    const name = input.value.trim();
    if (name && !categories.includes(name)) {
        categories.push(name);
        saveLocalData();
        updateCategorySelects();
        input.value = '';
        document.getElementById('categoryModal').classList.add('hidden');
    }
});

// --- Task Rendering ---
function renderTasks() {
    let filtered = tasks.filter(t => {
        const matchesCat = currentFilter === 'all' || t.category === currentFilter;
        const matchesType = currentTypeFilter === 'all' || 
                           (currentTypeFilter === 'completed' && t.completed) ||
                           (currentTypeFilter === 'pending' && !t.completed);
        const matchesSearch = t.title.toLowerCase().includes(currentSearch.toLowerCase()) || 
                             (t.description && t.description.toLowerCase().includes(currentSearch.toLowerCase()));
        return matchesCat && matchesType && matchesSearch;
    });

    // Sorting
    filtered.sort((a, b) => {
        if (currentSort === 'priority') {
            const weights = { high: 0, medium: 1, low: 2 };
            return weights[a.priority] - weights[b.priority];
        } else if (currentSort === 'status') {
            return a.completed === b.completed ? 0 : a.completed ? 1 : -1;
        } else {
            return new Date(b.createdAt) - new Date(a.createdAt);
        }
    });

    taskList.innerHTML = '';
    
    if (filtered.length === 0) {
        taskList.appendChild(emptyState);
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        filtered.forEach(task => {
            const item = createTaskElement(task);
            taskList.appendChild(item);
        });
    }

    // Update Stats
    remainingCount.textContent = tasks.filter(t => !t.completed).length;
    
    // Productivity %
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    productivityCircle.textContent = percent + '%';
    
    // Mobile count
    const mobileCount = document.getElementById('totalCountMobile');
    if (mobileCount) mobileCount.textContent = total;
}

function renderCalendar() {
    calendarGrid.innerHTML = '';
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    const monthNames = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
    calendarMonth.textContent = `${monthNames[month]} ${year}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
        const day = daysInPrevMonth - i;
        calendarGrid.appendChild(createCalendarDay(day, true, year, month - 1));
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
        calendarGrid.appendChild(createCalendarDay(i, false, year, month));
    }

    // Next month days
    const totalCells = calendarGrid.children.length;
    const remaining = 42 - totalCells; // 6 rows
    for (let i = 1; i <= remaining; i++) {
        calendarGrid.appendChild(createCalendarDay(i, true, year, month + 1));
    }
}

function createCalendarDay(day, isInactive, year, month) {
    const date = new Date(year, month, day);
    const dateStr = date.toISOString().split('T')[0];
    const isToday = date.toDateString() === new Date().toDateString();

    const div = document.createElement('div');
    div.className = `calendar-day ${isInactive ? 'inactive' : ''} ${isToday ? 'today' : ''}`;

    const header = document.createElement('div');
    header.className = 'calendar-day-header';
    header.textContent = day;
    div.appendChild(header);

    const dayTasks = tasks.filter(t => {
        const tDate = new Date(t.createdAt).toISOString().split('T')[0];
        const matchesCat = currentFilter === 'all' || t.category === currentFilter;
        const matchesType = currentTypeFilter === 'all' || (currentTypeFilter === 'completed' && t.completed) || (currentTypeFilter === 'pending' && !t.completed);
        const matchesSearch = t.title.toLowerCase().includes(currentSearch.toLowerCase());
        return tDate === dateStr && matchesCat && matchesType && matchesSearch;
    });

    dayTasks.slice(0, 3).forEach(task => {
        const taskEl = document.createElement('div');
        const prioColors = { high: 'bg-red-100 text-red-600', medium: 'bg-amber-100 text-amber-600', low: 'bg-emerald-100 text-emerald-600' };
        taskEl.className = `calendar-task-dot ${prioColors[task.priority]} ${task.completed ? 'opacity-50 line-through' : ''}`;
        
        let timeLabel = '';
        if (task.dueDate) {
            const d = new Date(task.dueDate);
            timeLabel = `${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')} `;
        }
        taskEl.textContent = timeLabel + task.title;
        
        taskEl.onclick = (e) => {
            e.stopPropagation();
            openEditModal(task);
        }
        div.appendChild(taskEl);
    });

    if (dayTasks.length > 3) {
        const more = document.createElement('div');
        more.className = 'text-[8px] text-slate-400 font-bold mt-auto text-center';
        more.textContent = `+${dayTasks.length - 3} de plus`;
        div.appendChild(more);
    }

    div.onclick = () => {
        if (isInactive) return;
        taskForm.reset();
        document.getElementById('taskId').value = '';
        modalTitle.textContent = 'Nouvelle Tâche';
        // Set creation date to selected day if we want? For now just open
        taskModal.classList.remove('hidden');
    }

    return div;
}

function createTaskElement(task) {
    const card = document.createElement('div');
    card.className = `card priority-${task.priority} animate-fade-in ${task.completed ? 'opacity-60 grayscale-[0.5]' : ''}`;
    card.dataset.id = task.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'w-5 h-5 mr-4 rounded border-slate-300 cursor-pointer accent-blue-600';
    checkbox.checked = task.completed;
    checkbox.onchange = (e) => {
        e.stopPropagation();
        toggleTask(task.id);
    };

    const content = document.createElement('div');
    content.className = 'flex-1';
    
    const title = document.createElement('h3');
    title.className = `font-bold text-slate-800 dark:text-zinc-100 ${task.completed ? 'line-through opacity-50' : ''}`;
    title.textContent = task.title;

    const meta = document.createElement('div');
    meta.className = 'flex items-center mt-1 gap-3';
    
    const time = document.createElement('span');
    time.className = 'text-[10px] text-slate-400 font-medium flex items-center gap-1';
    
    let timeText = task.completed ? 'Terminé' : formatShortDate(task.createdAt);
    if (!task.completed && task.dueDate) {
        const due = new Date(task.dueDate);
        const now = new Date();
        const isOverdue = due < now;
        timeText = `Échéance: ${formatShortDate(task.dueDate)} ${due.getHours()}:${due.getMinutes().toString().padStart(2, '0')}`;
        if (isOverdue) time.classList.add('text-red-500', 'font-bold');
    }
    time.textContent = timeText;

    const badge = document.createElement('span');
    const priorityNames = { high: 'Urgent', medium: 'Moyenne', low: 'Basse' };
    const priorityColors = { high: 'bg-red-100 text-red-600', medium: 'bg-amber-100 text-amber-600', low: 'bg-emerald-100 text-emerald-600' };
    badge.className = `badge ${priorityColors[task.priority]}`;
    badge.textContent = priorityNames[task.priority];

    const catLabel = document.createElement('span');
    catLabel.className = 'text-[10px] font-bold text-blue-600';
    catLabel.textContent = '#' + task.category;

    meta.appendChild(time);
    meta.appendChild(badge);
    meta.appendChild(catLabel);

    content.appendChild(title);
    content.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-2';

    const editIcon = document.createElement('button');
    editIcon.className = 'text-slate-300 hover:text-slate-600 dark:hover:text-white cursor-pointer p-1';
    editIcon.innerHTML = '✎';
    editIcon.onclick = (e) => {
        e.stopPropagation();
        openEditModal(task);
    };

    const deleteIcon = document.createElement('button');
    deleteIcon.className = 'text-slate-300 hover:text-red-500 cursor-pointer p-1';
    deleteIcon.innerHTML = '×';
    deleteIcon.onclick = (e) => {
        e.stopPropagation();
        deleteTask(task.id);
    };

    actions.appendChild(editIcon);
    actions.appendChild(deleteIcon);

    card.appendChild(checkbox);
    card.appendChild(content);
    card.appendChild(actions);

    return card;
}

function formatShortDate(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Aujourd\'hui';
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// --- CRUD Operations ---
function deleteTask(id) {
    taskToDeleteId = id;
    const modal = document.getElementById('confirmModal');
    modal.classList.remove('hidden');
    setTimeout(() => modal.querySelector('div').classList.remove('scale-95'), 10);
}

document.getElementById('cancelDelete').onclick = () => {
    const modal = document.getElementById('confirmModal');
    modal.querySelector('div').classList.add('scale-95');
    setTimeout(() => modal.classList.add('hidden'), 200);
    taskToDeleteId = null;
};

document.getElementById('confirmDelete').onclick = () => {
    if (taskToDeleteId) {
        tasks = tasks.filter(t => t.id !== taskToDeleteId);
        saveAndSync();
        renderAll();
    }
    document.getElementById('cancelDelete').click();
};

function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        if (!task.completed && task.recurrence && task.recurrence !== 'none' && task.dueDate) {
            // It's a recurring task being completed: calculate next occurrence instead of just marking done
            const nextDate = calculateNextOccurrence(task.dueDate, task.recurrence);
            task.dueDate = nextDate.toISOString().substring(0, 16);
            task.updatedAt = new Date().toISOString();
            // We keep completed = false because it's a "new" instance of the task
        } else {
            task.completed = !task.completed;
            task.updatedAt = new Date().toISOString();
        }
        saveAndSync();
        renderAll();
    }
}

function calculateNextOccurrence(currentDateStr, type) {
    const date = new Date(currentDateStr);
    switch (type) {
        case 'daily':
            date.setDate(date.getDate() + 1);
            break;
        case 'weekly':
            date.setDate(date.getDate() + 7);
            break;
        case 'monthly':
            date.setMonth(date.getMonth() + 1);
            break;
    }
    return date;
}
function saveTask(e) {
    e.preventDefault();
    const id = document.getElementById('taskId').value;
    const title = document.getElementById('taskTitle').value;
    const priority = document.getElementById('taskPriority').value;
    const category = document.getElementById('taskCategory').value;
    const description = document.getElementById('taskDescription').value;
    const dueDate = document.getElementById('taskDueDate').value;
    const recurrence = document.getElementById('taskRecurrence').value;

    if (id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.title = title;
            task.priority = priority;
            task.category = category;
            task.description = description;
            task.dueDate = dueDate;
            task.recurrence = recurrence;
            task.updatedAt = new Date().toISOString();
        }
    } else {
        const newTask = {
            id: Date.now().toString(),
            title,
            priority,
            category,
            description,
            dueDate,
            recurrence,
            completed: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        tasks.unshift(newTask);
    }

    saveAndSync();
    renderAll();
    closeModalFunc();
}

// --- Modal Functions ---
document.getElementById('openAddModal').addEventListener('click', () => {
    taskForm.reset();
    document.getElementById('taskId').value = '';
    modalTitle.textContent = 'Nouvelle Tâche';
    taskModal.classList.remove('hidden');
    setTimeout(() => taskModal.querySelector('div').classList.remove('scale-95'), 10);
});

function openEditModal(task) {
    document.getElementById('taskId').value = task.id;
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskCategory').value = task.category;
    document.getElementById('taskDescription').value = task.description || '';
    document.getElementById('taskDueDate').value = task.dueDate ? task.dueDate.substring(0, 16) : '';
    document.getElementById('taskRecurrence').value = task.recurrence || 'none';
    modalTitle.textContent = 'Modifier la Tâche';
    taskModal.classList.remove('hidden');
    setTimeout(() => taskModal.querySelector('div').classList.remove('scale-95'), 10);
}

function closeModalFunc() {
    taskModal.querySelector('div').classList.add('scale-95');
    setTimeout(() => taskModal.classList.add('hidden'), 200);
}

document.getElementById('closeModal').addEventListener('click', closeModalFunc);
document.getElementById('cancelModal').addEventListener('click', closeModalFunc);
taskForm.addEventListener('submit', saveTask);

// --- Filtering & Sorting Events ---
searchInput.addEventListener('input', (e) => {
    currentSearch = e.target.value;
    renderAll();
});

sortBy.addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderAll();
});

// --- Data Persistence ---
function loadLocalData() {
    const savedTasks = localStorage.getItem('tm_tasks');
    const savedCats = localStorage.getItem('tm_categories');
    if (savedTasks) tasks = JSON.parse(savedTasks);
    if (savedCats) categories = JSON.parse(savedCats);
}

function saveLocalData() {
    localStorage.setItem('tm_tasks', JSON.stringify(tasks));
    localStorage.setItem('tm_categories', JSON.stringify(categories));
}

async function saveAndSync() {
    saveLocalData();
    await syncWithServer();
}

async function syncWithServer() {
    setSyncStatus('syncing');
    try {
        const response = await fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tasks)
        });
        
        if (response.ok) {
            setSyncStatus('success');
        } else {
            throw new Error('Server error');
        }
    } catch (error) {
        console.error('Sync failed:', error);
        setSyncStatus('error');
    }
}

function setSyncStatus(status) {
    if (status === 'syncing') {
        syncIndicator.className = 'w-3 h-3 rounded-full bg-yellow-500 animate-pulse';
    } else if (status === 'success') {
        syncIndicator.className = 'w-3 h-3 rounded-full bg-green-500';
    } else {
        syncIndicator.className = 'w-3 h-3 rounded-full bg-red-500';
    }
}
