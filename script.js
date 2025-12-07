// API 기본 URL
// 백엔드 서버의 실제 API 경로에 맞게 수정하세요
// 일반적으로 Express에서는 app.use('/api/todos', router) 또는 app.use('/todos', router)로 마운트합니다
// 백엔드 서버 코드에서 router가 어떤 경로에 마운트되어 있는지 확인하세요
const API_BASE_URL = 'http://localhost:5000/api/todos'; // 또는 'http://localhost:5000/todos'

// DOM 요소 가져오기
const todoInput = document.getElementById('todoInput');
const todoDescription = document.getElementById('todoDescription');
const todoTime = document.getElementById('todoTime');
const currentTimeDisplay = document.getElementById('currentTime');
const addBtn = document.getElementById('addBtn');
const todoList = document.getElementById('todoList');
const todoCount = document.getElementById('todoCount');
const emptyState = document.getElementById('emptyState');
const loadingState = document.getElementById('loadingState');
const errorMessage = document.getElementById('errorMessage');
const filterBtns = document.querySelectorAll('.filter-btn');

// 할일 목록 저장소
let todos = [];
let deletedTodos = []; // 삭제된 할일 목록 (화면에 표시용)
let currentFilter = 'all';
let editingTodoId = null;

// 에러 메시지 표시
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    setTimeout(() => {
        errorMessage.classList.add('hidden');
    }, 5000);
}

// 로딩 상태 표시
function setLoading(loading) {
    if (loading) {
        loadingState.classList.remove('hidden');
    } else {
        loadingState.classList.add('hidden');
    }
}

// JSON 응답 파싱 헬퍼 함수
async function parseJSONResponse(response) {
    const contentType = response.headers.get('content-type');
    
    if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('JSON이 아닌 응답:', text.substring(0, 200));
        throw new Error('서버가 JSON 형식이 아닌 응답을 반환했습니다. 백엔드 서버의 API 경로를 확인해주세요.');
    }
    
    return await response.json();
}

// API: 할일 목록 조회
async function fetchTodos() {
    try {
        setLoading(true);
        const response = await fetch(`${API_BASE_URL}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('응답 오류:', response.status, errorText);
            throw new Error(`서버 오류 (${response.status}): 할일 목록을 불러오는데 실패했습니다`);
        }
        
        const result = await parseJSONResponse(response);
        
        if (result.success) {
            todos = result.data || [];
            renderTodos();
            updateStats();
        } else {
            throw new Error(result.message || '할일 목록을 불러오는데 실패했습니다');
        }
    } catch (error) {
        console.error('할일 목록 조회 오류:', error);
        let errorMsg = '';
        
        if (error.message.includes('JSON')) {
            errorMsg = '백엔드 서버 연결 오류: API 경로가 올바른지 확인해주세요. (현재: ' + API_BASE_URL + ')';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
            errorMsg = `❌ 서버 연결 실패 (Failed to fetch)\n\n` +
                      `원인:\n` +
                      `1. 백엔드 서버가 실행되지 않았습니다\n` +
                      `2. 서버 주소가 잘못되었습니다 (현재: ${API_BASE_URL})\n` +
                      `3. CORS 설정 문제일 수 있습니다\n\n` +
                      `해결 방법:\n` +
                      `- 백엔드 서버를 http://localhost:5000 에서 실행하세요\n` +
                      `- 백엔드에서 CORS를 허용했는지 확인하세요\n` +
                      `- API 경로가 올바른지 확인하세요`;
        } else {
            errorMsg = error.message || '서버에 연결할 수 없습니다. 백엔드 서버가 실행 중인지 확인해주세요.';
        }
        
        showError(errorMsg);
    } finally {
        setLoading(false);
    }
}

// API: 할일 생성
async function createTodo() {
    const title = todoInput.value.trim();
    const description = todoDescription.value.trim();
    
    if (title === '') {
        showError('할일 제목을 입력해주세요');
        return;
    }

    try {
        setLoading(true);
        const response = await fetch(`${API_BASE_URL}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                title: title,
                description: description
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('응답 오류:', response.status, errorText);
            throw new Error(`서버 오류 (${response.status}): 할일 생성에 실패했습니다`);
        }

        const result = await parseJSONResponse(response);

        if (result.success) {
            todoInput.value = '';
            todoDescription.value = '';
            await fetchTodos(); // 목록 새로고침
        } else {
            throw new Error(result.message || '할일 생성에 실패했습니다');
        }
    } catch (error) {
        console.error('할일 생성 오류:', error);
        let errorMsg = '';
        
        if (error.message.includes('JSON')) {
            errorMsg = '백엔드 서버 연결 오류: API 경로를 확인해주세요. (현재: ' + API_BASE_URL + ')';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
            errorMsg = `❌ 서버 연결 실패\n\n백엔드 서버가 ${API_BASE_URL}에서 실행 중인지 확인해주세요.`;
        } else {
            errorMsg = error.message || '할일 생성에 실패했습니다';
        }
        
        showError(errorMsg);
    } finally {
        setLoading(false);
    }
}

// API: 할일 수정
async function updateTodo(id, title, description) {
    try {
        setLoading(true);
        const response = await fetch(`${API_BASE_URL}/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                title: title.trim(),
                description: description ? description.trim() : ''
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('응답 오류:', response.status, errorText);
            throw new Error(`서버 오류 (${response.status}): 할일 수정에 실패했습니다`);
        }

        const result = await parseJSONResponse(response);

        if (result.success) {
            closeEditModal();
            await fetchTodos(); // 목록 새로고침
        } else {
            throw new Error(result.message || '할일 수정에 실패했습니다');
        }
    } catch (error) {
        console.error('할일 수정 오류:', error);
        let errorMsg = '';
        
        if (error.message.includes('JSON')) {
            errorMsg = '백엔드 서버 연결 오류: API 경로를 확인해주세요. (현재: ' + API_BASE_URL + ')';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
            errorMsg = `❌ 서버 연결 실패\n\n백엔드 서버가 ${API_BASE_URL}에서 실행 중인지 확인해주세요.`;
        } else {
            errorMsg = error.message || '할일 수정에 실패했습니다';
        }
        
        showError(errorMsg);
    } finally {
        setLoading(false);
    }
}

// API: 할일 삭제
async function deleteTodo(id) {
    if (!confirm('정말 삭제하시겠습니까?')) {
        return;
    }

    try {
        setLoading(true);
        
        // 삭제할 항목 찾기
        const todoToDelete = todos.find(todo => todo._id === id);
        
        const response = await fetch(`${API_BASE_URL}/${id}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('응답 오류:', response.status, errorText);
            throw new Error(`서버 오류 (${response.status}): 할일 삭제에 실패했습니다`);
        }

        const result = await parseJSONResponse(response);

        if (result.success) {
            // 삭제된 항목을 deletedTodos 배열에 추가
            if (todoToDelete) {
                deletedTodos.push({ ...todoToDelete, deleted: true });
            }
            // todos 배열에서 제거
            todos = todos.filter(todo => todo._id !== id);
            renderTodos(); // 목록 다시 렌더링
            updateStats();
        } else {
            throw new Error(result.message || '할일 삭제에 실패했습니다');
        }
    } catch (error) {
        console.error('할일 삭제 오류:', error);
        let errorMsg = '';
        
        if (error.message.includes('JSON')) {
            errorMsg = '백엔드 서버 연결 오류: API 경로를 확인해주세요. (현재: ' + API_BASE_URL + ')';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError') || error.name === 'TypeError') {
            errorMsg = `❌ 서버 연결 실패\n\n백엔드 서버가 ${API_BASE_URL}에서 실행 중인지 확인해주세요.`;
        } else {
            errorMsg = error.message || '할일 삭제에 실패했습니다';
        }
        
        showError(errorMsg);
    } finally {
        setLoading(false);
    }
}

// 필터링된 할일 목록 가져오기
function getFilteredTodos() {
    // 활성 할일과 삭제된 할일을 합침
    const allTodos = [...todos, ...deletedTodos];
    
    switch (currentFilter) {
        case 'active':
            return allTodos.filter(todo => !todo.completed && !todo.deleted);
        case 'completed':
            return allTodos.filter(todo => todo.completed && !todo.deleted);
        default:
            return allTodos;
    }
}

// 할일 목록 렌더링
function renderTodos() {
    const filteredTodos = getFilteredTodos();
    
    todoList.innerHTML = '';
    
    if (filteredTodos.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        
        filteredTodos.forEach(todo => {
            const li = document.createElement('li');
            const isDeleted = todo.deleted;
            const completedClass = todo.completed ? 'opacity-50' : '';
            const deletedClass = isDeleted ? 'opacity-60 bg-gray-100/50' : '';
            li.className = `bg-gray-50/50 p-3 sm:p-4 mb-2 sm:mb-3 rounded-lg sm:rounded-xl flex flex-col md:flex-row md:items-center gap-3 sm:gap-4 transition-all duration-200 hover:bg-gray-100/80 border border-gray-100 animate-slideIn ${completedClass} ${deletedClass}`;
            
            const descriptionHtml = todo.description 
                ? `<div class="text-xs sm:text-sm text-gray-500 break-words font-light ${todo.completed || isDeleted ? 'line-through text-gray-400' : ''}">${escapeHtml(todo.description)}</div>` 
                : '';
            
            // 삭제된 항목은 취소선과 회색으로 표시
            const titleClass = todo.completed || isDeleted ? 'line-through text-gray-400' : 'text-gray-900';
            
            // 삭제된 항목은 버튼 숨김
            const buttonsHtml = isDeleted 
                ? `<div class="flex flex-col sm:flex-row gap-2">
                    <span class="text-xs text-gray-400 font-light">삭제됨</span>
                   </div>`
                : `<div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <button class="w-full sm:w-auto px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-500 text-white border-none rounded-lg cursor-pointer text-xs sm:text-sm font-medium transition-all duration-200 hover:bg-blue-600 active:scale-95 shadow-sm hover:shadow-md" onclick="openEditModal('${todo._id}', '${escapeHtml(todo.title).replace(/'/g, "\\'")}', '${escapeHtml(todo.description || '').replace(/'/g, "\\'")}')">수정</button>
                    <button class="w-full sm:w-auto px-3 sm:px-4 py-1.5 sm:py-2 bg-red-500 text-white border-none rounded-lg cursor-pointer text-xs sm:text-sm font-medium transition-all duration-200 hover:bg-red-600 active:scale-95 shadow-sm hover:shadow-md" onclick="deleteTodo('${todo._id}')">삭제</button>
                   </div>`;
            
            li.innerHTML = `
                <div class="flex-1 flex flex-col gap-1 sm:gap-1.5">
                    <div class="text-sm sm:text-base ${titleClass} break-words font-light">${escapeHtml(todo.title)}</div>
                    ${descriptionHtml}
                </div>
                ${buttonsHtml}
            `;
            
            todoList.appendChild(li);
        });
    }
}

// HTML 이스케이프 (XSS 방지)
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 통계 업데이트
function updateStats() {
    const activeCount = todos.length;
    const deletedCount = deletedTodos.length;
    const totalCount = activeCount + deletedCount;
    
    if (totalCount === 0) {
        todoCount.textContent = '0개의 할일';
    } else {
        todoCount.textContent = `활성 ${activeCount}개${deletedCount > 0 ? `, 삭제됨 ${deletedCount}개` : ''}`;
    }
}

// 필터 변경
function setFilter(filter) {
    currentFilter = filter;
    
    filterBtns.forEach(btn => {
        if (btn.dataset.filter === filter) {
            btn.classList.add('bg-blue-500', 'text-white');
            btn.classList.remove('bg-gray-100', 'text-gray-600');
        } else {
            btn.classList.remove('bg-blue-500', 'text-white');
            btn.classList.add('bg-gray-100', 'text-gray-600');
        }
    });
    
    renderTodos();
}

// 수정 모달 열기
function openEditModal(id, title, description) {
    editingTodoId = id;
    document.getElementById('editTitle').value = title;
    document.getElementById('editDescription').value = description || '';
    document.getElementById('editModal').classList.remove('hidden');
    document.getElementById('editModal').classList.add('flex');
}

// 수정 모달 닫기
function closeEditModal() {
    editingTodoId = null;
    document.getElementById('editModal').classList.add('hidden');
    document.getElementById('editModal').classList.remove('flex');
}

// 수정 저장
function saveEdit() {
    const title = document.getElementById('editTitle').value.trim();
    const description = document.getElementById('editDescription').value.trim();
    
    if (title === '') {
        showError('할일 제목을 입력해주세요');
        return;
    }
    
    if (editingTodoId) {
        updateTodo(editingTodoId, title, description);
    }
}

// 이벤트 리스너
addBtn.addEventListener('click', createTodo);

todoInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        createTodo();
    }
});

todoDescription.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        createTodo();
    }
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setFilter(btn.dataset.filter);
    });
});

// 달력 관련 변수
let currentDate = new Date();
let currentMonth = currentDate.getMonth();
let currentYear = currentDate.getFullYear();

// 달력 렌더링
function renderCalendar() {
    const monthNames = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
    const monthYearElement = document.getElementById('currentMonthYear');
    monthYearElement.textContent = `${currentYear}년 ${monthNames[currentMonth]}`;

    const calendarDays = document.getElementById('calendarDays');
    calendarDays.innerHTML = '';

    // 현재 월의 첫 번째 날과 마지막 날
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    // 이전 달의 마지막 날들
    const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
        const day = prevMonthLastDay - i;
        const dayElement = document.createElement('div');
        dayElement.className = 'text-center py-2 text-gray-300 text-sm';
        dayElement.textContent = day;
        calendarDays.appendChild(dayElement);
    }

    // 현재 달의 날들
    const today = new Date();
    for (let day = 1; day <= daysInMonth; day++) {
        const dayElement = document.createElement('div');
        const isToday = currentYear === today.getFullYear() && 
                       currentMonth === today.getMonth() && 
                       day === today.getDate();
        
        if (isToday) {
            dayElement.className = 'text-center py-1 sm:py-2 text-xs sm:text-sm font-medium bg-blue-500 text-white rounded-md sm:rounded-lg';
        } else {
            dayElement.className = 'text-center py-1 sm:py-2 text-xs sm:text-sm text-gray-700 hover:bg-gray-200 rounded-md sm:rounded-lg transition-colors duration-200 cursor-pointer';
        }
        
        dayElement.textContent = day;
        calendarDays.appendChild(dayElement);
    }

    // 다음 달의 첫 날들 (달력을 채우기 위해)
    const totalCells = calendarDays.children.length;
    const remainingCells = 42 - totalCells; // 6주 * 7일 = 42
    for (let day = 1; day <= remainingCells && day <= 14; day++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'text-center py-1 sm:py-2 text-gray-300 text-xs sm:text-sm';
        dayElement.textContent = day;
        calendarDays.appendChild(dayElement);
    }
}

// 이전 달로 이동
function goToPreviousMonth() {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderCalendar();
}

// 다음 달로 이동
function goToNextMonth() {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderCalendar();
}

// 오늘 날짜로 이동
function goToToday() {
    const today = new Date();
    currentMonth = today.getMonth();
    currentYear = today.getFullYear();
    renderCalendar();
}

// 전역 함수로 등록 (HTML에서 호출하기 위해)
window.deleteTodo = deleteTodo;
window.openEditModal = openEditModal;
window.closeEditModal = closeEditModal;
window.saveEdit = saveEdit;

// 현재 시간 표시 함수
function updateCurrentTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const date = now.getDate();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    if (currentTimeDisplay) {
        currentTimeDisplay.textContent = `${year}년 ${month}월 ${date}일 ${hours}:${minutes}:${seconds}`;
    }
}

// 시간 표시 초기화 및 업데이트
function initTimeDisplay() {
    updateCurrentTime();
    // 1초마다 시간 업데이트
    setInterval(updateCurrentTime, 1000);
}

// 달력 이벤트 리스너
document.getElementById('prevMonth')?.addEventListener('click', goToPreviousMonth);
document.getElementById('nextMonth')?.addEventListener('click', goToNextMonth);

// 초기화
initTimeDisplay();
renderCalendar();
fetchTodos();
