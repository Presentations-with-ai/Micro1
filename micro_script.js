// ==========================================
// script.js
// Меню, тест, история прохождений, пользовательское соглашение
// ==========================================

// ===== НАСТРОЙКА ОТДЕЛЬНОГО ХРАНИЛИЩА ДЛЯ КВИЗА =====
// Для нового квиза меняй только значение 'policy' на своё:
// 'micro', 'policy', 'finance', 'law' и т.д.
const QUIZ_STORAGE_NAMESPACE =
  window.QUIZ_STORAGE_NAMESPACE ||
  document.documentElement?.dataset?.quizStorage ||
  'micro';

const AGREEMENT_VERSION = '2026-03-17-v2';

const PAGE_TRANSITION_MIN_DELAY = 1000;
const PAGE_TRANSITION_MAX_DELAY = 3000;
const PAGE_TRANSITION_DEFAULT_SUBTITLE = 'Проверяем данные раздела и восстанавливаем состояние';
const PAGE_TRANSITION_STATUS_STEPS = [
  'Загружаем интерфейс раздела…',
  'Загружаем данные истории…',
  'Проверяем сохранённый прогресс…',
  'Почти готово, открываем страницу…'
];
let pageTransitionActive = false;
let pageTransitionStatusTimers = [];

function getRandomPageTransitionDelay() {
  return Math.floor(Math.random() * (PAGE_TRANSITION_MAX_DELAY - PAGE_TRANSITION_MIN_DELAY + 1)) + PAGE_TRANSITION_MIN_DELAY;
}

function normalizePageTransitionDelay(delayValue) {
  const numericDelay = Number(delayValue);
  if (Number.isFinite(numericDelay) && numericDelay > 0) {
    return Math.min(PAGE_TRANSITION_MAX_DELAY, Math.max(PAGE_TRANSITION_MIN_DELAY, Math.round(numericDelay)));
  }
  return getRandomPageTransitionDelay();
}

function clearPageTransitionStatusTimers() {
  pageTransitionStatusTimers.forEach((timerId) => window.clearTimeout(timerId));
  pageTransitionStatusTimers = [];
}

function getTransitionLabel(targetHref = '', customLabel = '') {
  if (customLabel) return String(customLabel);
  const href = String(targetHref || '').toLowerCase();
  if (href.includes('_test.html')) return 'Загружаем тест';
  if (href.includes('index.html')) return 'Загружаем меню';
  return 'Загружаем раздел';
}

function ensurePageTransitionLoader() {
  if (document.getElementById('page-transition-loader')) return;
  if (!document.body) return;

  const loader = document.createElement('div');
  loader.id = 'page-transition-loader';
  loader.className = 'page-transition-loader';
  loader.setAttribute('aria-hidden', 'true');
  loader.innerHTML = `
    <div class="page-transition-panel">
      <div class="page-transition-spinner" aria-hidden="true">
        <span></span>
        <span></span>
        <span></span>
      </div>
      <div class="page-transition-title">Загружаем раздел</div>
      <div class="page-transition-subtitle">Проверяем данные раздела и восстанавливаем состояние</div>
      <div class="page-transition-status">Загружаем интерфейс раздела…</div>
      <div class="page-transition-progress"><span></span></div>
    </div>
  `;

  document.body.appendChild(loader);
}

function showPageTransitionLoader(targetHref = '', options = {}) {
  ensurePageTransitionLoader();

  const loader = document.getElementById('page-transition-loader');
  if (!loader) return;

  const title = loader.querySelector('.page-transition-title');
  const subtitle = loader.querySelector('.page-transition-subtitle');
  const status = loader.querySelector('.page-transition-status');
  const progress = loader.querySelector('.page-transition-progress span');
  const delay = normalizePageTransitionDelay(options.delay);
  const statusSteps = Array.isArray(options.statusSteps) && options.statusSteps.length
    ? options.statusSteps.map((item) => String(item))
    : PAGE_TRANSITION_STATUS_STEPS;

  clearPageTransitionStatusTimers();

  if (title) {
    title.textContent = getTransitionLabel(targetHref, options.label);
  }

  if (subtitle) {
    subtitle.textContent = options.subtitle || PAGE_TRANSITION_DEFAULT_SUBTITLE;
  }

  if (status) {
    status.textContent = statusSteps[0] || 'Загружаем данные…';
    const stepDuration = statusSteps.length > 1 ? Math.max(350, Math.floor(delay / statusSteps.length)) : delay;
    statusSteps.slice(1).forEach((message, index) => {
      const timerId = window.setTimeout(() => {
        status.textContent = message;
        status.classList.remove('pulse');
        void status.offsetWidth;
        status.classList.add('pulse');
      }, stepDuration * (index + 1));
      pageTransitionStatusTimers.push(timerId);
    });
  }

  if (progress) {
    progress.style.animation = 'none';
    void progress.offsetWidth;
    progress.style.animation = `pageTransitionProgressFill ${delay}ms linear forwards`;
  }

  document.body.classList.add('page-transition-active');
  window.requestAnimationFrame(() => {
    loader.classList.add('visible');
  });
}

function hidePageTransitionLoader() {
  const loader = document.getElementById('page-transition-loader');
  const progress = loader?.querySelector('.page-transition-progress span');
  const status = loader?.querySelector('.page-transition-status');

  clearPageTransitionStatusTimers();
  if (progress) {
    progress.style.animation = 'none';
  }
  status?.classList.remove('pulse');
  loader?.classList.remove('visible');
  document.body?.classList.remove('page-transition-active');
  pageTransitionActive = false;
}

function navigateWithLoader(targetHref, options = {}) {
  const href = String(targetHref || '').trim();
  if (!href || pageTransitionActive) return;

  try {
    const currentUrl = new URL(window.location.href);
    const targetUrl = new URL(href, window.location.href);
    if (
      currentUrl.pathname === targetUrl.pathname &&
      currentUrl.search === targetUrl.search &&
      currentUrl.hash === targetUrl.hash
    ) {
      return;
    }
  } catch (error) {
    // Игнорируем ошибки парсинга и пробуем перейти по исходной строке.
  }

  pageTransitionActive = true;
  const delay = normalizePageTransitionDelay(options.delay);
  showPageTransitionLoader(href, { ...options, delay });

  window.setTimeout(() => {
    if (options.replace) {
      window.location.replace(href);
      return;
    }
    window.location.href = href;
  }, delay);
}

window.addEventListener('pageshow', hidePageTransitionLoader);
window.navigateWithLoader = navigateWithLoader;


// ===== НАСТРОЙКА БУРГЕР-МЕНЮ =====
// Чтобы добавить новый раздел, просто допиши объект в массив APP_MENU_ITEMS.
// type: 'link'   -> переход на другой HTML-файл
// type: 'action' -> действие внутри текущего квиза
//
// Важно:
// 1) Верхний уровень меню — это разделы/темы.
// 2) Кнопки 'Изучить тесты' и 'История прохождений' автоматически
//    показываются внутри активного раздела.
// 3) При желании можно добавить и свои вложенные кнопки через children.
//
// Примеры:
// {
//   type: 'link',
//   label: 'Макро',
//   href: 'index.html',
//   description: 'Другой набор тестов',
//   children: [
//     { type: 'action', label: 'Мои заметки', action: 'notes', description: 'Открыть заметки' }
//   ]
// }
// { type: 'link', label: 'Финансы', href: 'finance/index.html', description: 'Переход к отдельному квизу' }
const APP_MENU_ITEMS = window.APP_MENU_ITEMS || [
  {
    type: 'link',
    label: 'Микроэкономика 2',
    href: 'index.html',
    description: 'Текущий набор тестов',
    children: []
  },
  {
    type: 'action',
    label: 'Изучить тесты',
    action: 'study',
    description: 'Открыть все вопросы и ответы'
  },
  {
    type: 'action',
    label: 'История прохождений',
    action: 'history',
    description: 'Посмотреть прошлые попытки'
  }
];

const AGREEMENT_DOCUMENT_PATH = 'user_agreement.html';

const STORAGE_KEYS = {
  HISTORY: `quizHistory_${QUIZ_STORAGE_NAMESPACE}_v1`,
  ACTIVE_SESSION: `quizActiveSession_${QUIZ_STORAGE_NAMESPACE}_v1`,
  TIMER: `quizTimer_${QUIZ_STORAGE_NAMESPACE}_v1`,
  QUESTION_COUNT: `quizQuestionCount_${QUIZ_STORAGE_NAMESPACE}_v1`,
  THEME_FILE: `quizCurrentThemeFile_${QUIZ_STORAGE_NAMESPACE}_v1`,
  USED_QUESTIONS: `quizUsedQuestions_${QUIZ_STORAGE_NAMESPACE}_v1`,
  AGREEMENT_STATUS: `quizAgreementStatus_${QUIZ_STORAGE_NAMESPACE}_v1`,
  AGREEMENT_VERSION: `quizAgreementVersion_${QUIZ_STORAGE_NAMESPACE}_v1`,
  AGREEMENT_ACCEPTED_AT: `quizAgreementAcceptedAt_${QUIZ_STORAGE_NAMESPACE}_v1`
};

const HISTORY_KEY = STORAGE_KEYS.HISTORY;
const MAX_HISTORY_ENTRIES = 20;
const ACTIVE_SESSION_KEY = STORAGE_KEYS.ACTIVE_SESSION;
const TIMER_KEY = STORAGE_KEYS.TIMER;
const QUESTION_COUNT_KEY = STORAGE_KEYS.QUESTION_COUNT;
const THEME_FILE_KEY = STORAGE_KEYS.THEME_FILE;
const USED_QUESTIONS_KEY = STORAGE_KEYS.USED_QUESTIONS;
const AGREEMENT_STATUS_KEY = STORAGE_KEYS.AGREEMENT_STATUS;
const AGREEMENT_VERSION_KEY = STORAGE_KEYS.AGREEMENT_VERSION;
const AGREEMENT_ACCEPTED_AT_KEY = STORAGE_KEYS.AGREEMENT_ACCEPTED_AT;

// ===== ОПРЕДЕЛЕНИЕ СТРАНИЦЫ =====
const isTestPage = !!document.getElementById('question');
const app = document.getElementById('app');

// ===== ПЕРЕМЕННЫЕ ТЕСТА =====
let timeLimit = 30;
let session = null;
let tests = [];
let timer = null;
let timeLeft = 0;
let selected = null;
let historyUiReady = false;
let agreementUiReady = false;
let studyUiReady = false;
let appMenuUiReady = false;
let appMenuActionMap = new Map();
let studyState = { loaded: false, loading: false, error: '', items: [] };

// ===== HELPERS =====
function getTimerValue() {
  const custom = parseInt(document.getElementById('custom-timer')?.value, 10);
  const preset = parseInt(document.getElementById('preset-timer')?.value, 10);
  return custom || preset || 30;
}

function getQuestionsCount() {
  const custom = parseInt(document.getElementById('custom-count')?.value, 10);
  const preset = parseInt(document.getElementById('preset-count')?.value, 10);
  return custom || preset || 15;
}

function getSelectedTheme() {
  return document.getElementById('theme-select')?.value || 'micro_tests.json';
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatDateTimeToMinute(timestamp) {
  const d = new Date(timestamp);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTimeToSecond(timestamp) {
  const d = new Date(timestamp);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getMinuteSeed(timestamp) {
  const d = new Date(timestamp);
  return Number(
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`
  );
}

function formatDuration(totalSeconds) {
  const sec = Math.max(0, Number(totalSeconds) || 0);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

function shuffleArray(items) {
  const arr = [...(Array.isArray(items) ? items : [])];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeQuestionKeyPart(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function getQuestionKey(question) {
  if (question && question.id !== undefined && question.id !== null && question.id !== '') {
    return `id:${String(question.id)}`;
  }

  const normalizedQuestion = normalizeQuestionKeyPart(question?.question);
  const normalizedOptions = Array.isArray(question?.options)
    ? question.options.map(normalizeQuestionKeyPart).join('||')
    : '';
  const answerIndex = Number.isInteger(Number(question?.answer)) ? Number(question.answer) : '';

  return `q:${normalizedQuestion}::o:${normalizedOptions}::a:${answerIndex}`;
}

function dedupeQuestions(items) {
  const unique = [];
  const seen = new Set();

  (Array.isArray(items) ? items : []).forEach((question) => {
    const key = getQuestionKey(question);
    if (seen.has(key)) return;
    seen.add(key);
    unique.push({ ...question, __questionKey: key });
  });

  return unique;
}

function getUsedQuestionsState() {
  try {
    const raw = localStorage.getItem(USED_QUESTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveUsedQuestionsState(state) {
  localStorage.setItem(USED_QUESTIONS_KEY, JSON.stringify(state || {}));
}

function selectRandomQuestions(sourceQuestions, requestedCount, themeFile) {
  const uniqueQuestions = dedupeQuestions(sourceQuestions);
  const totalAvailable = uniqueQuestions.length;
  const totalNeeded = Math.min(Math.max(1, Number(requestedCount) || 1), totalAvailable || 0);

  if (!totalAvailable || !totalNeeded) return [];

  const usedState = getUsedQuestionsState();
  const usedForTheme = Array.isArray(usedState[themeFile]) ? usedState[themeFile] : [];
  const usedSet = new Set(usedForTheme);

  const unusedQuestions = uniqueQuestions.filter(q => !usedSet.has(q.__questionKey));
  const picked = shuffleArray(unusedQuestions).slice(0, totalNeeded);

  let nextUsed;

  if (picked.length < totalNeeded) {
    const pickedKeys = new Set(picked.map(q => q.__questionKey));
    const refillPool = uniqueQuestions.filter(q => !pickedKeys.has(q.__questionKey));
    picked.push(...shuffleArray(refillPool).slice(0, totalNeeded - picked.length));
    nextUsed = picked.map(q => q.__questionKey);
  } else {
    nextUsed = [...new Set([...usedForTheme, ...picked.map(q => q.__questionKey)])];
  }

  usedState[themeFile] = nextUsed;
  saveUsedQuestionsState(usedState);

  return picked.map(({ __questionKey, ...question }) => question);
}

function getThemeLabel(fileName) {
  const map = {
    '1-50.json': 'Вопросы 1-50',
    '51-100.json': 'Вопросы 51-100',
    '101-150.json': 'Вопросы 101-150',
    '151-200.json': 'Вопросы 151-200',
    '201-250.json': 'Вопросы 201-250',
    '251-302.json': 'Вопросы 251-302',
    'micro_tests.json': 'Все вопросы (Микс)'
  };
  return map[fileName] || fileName || 'Неизвестная тема';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getHistoryTimestamp(entry) {
  if (!entry || typeof entry !== 'object') return 0;
  const finishedAt = Number(entry.finishedAt);
  if (Number.isFinite(finishedAt) && finishedAt > 0) return finishedAt;
  const startedAt = Number(entry.startedAt);
  if (Number.isFinite(startedAt) && startedAt > 0) return startedAt;
  return 0;
}

function normalizeHistoryEntries(history) {
  if (!Array.isArray(history)) return [];

  const normalized = history
    .filter(item => item && typeof item === 'object' && item.id)
    .sort((a, b) => getHistoryTimestamp(a) - getHistoryTimestamp(b));

  return normalized.length > MAX_HISTORY_ENTRIES
    ? normalized.slice(-MAX_HISTORY_ENTRIES)
    : normalized;
}

function getHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const normalized = normalizeHistoryEntries(parsed);

    if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(normalized));
    }

    return normalized;
  } catch {
    return [];
  }
}

function saveHistory(history) {
  const normalized = normalizeHistoryEntries(history);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(normalized));
}

function generateHistoryId(timestamp) {
  const history = getHistory();
  const minuteSeed = getMinuteSeed(timestamp);
  const sameMinuteCount = history.filter(item => item.minuteSeed === minuteSeed).length + 1;

  const partA = (minuteSeed * 37 + 73) % 100000000;
  const partB = ((minuteSeed % 1000000) * (sameMinuteCount + 11) + 97) % 1000000;
  const digitSum = String(minuteSeed)
    .split('')
    .reduce((sum, digit) => sum + Number(digit), 0);
  const checksum = (digitSum * 19 + sameMinuteCount * 7 + (partA % 97)) % 1000;

  return `H-${String(partA).padStart(8, '0')}-${String(partB).padStart(6, '0')}-${String(checksum).padStart(3, '0')}`;
}

function downloadTextFile(fileName, content, mimeType = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function isAgreementAccepted() {
  return localStorage.getItem(AGREEMENT_STATUS_KEY) === 'accepted'
    && localStorage.getItem(AGREEMENT_VERSION_KEY) === AGREEMENT_VERSION;
}

function setAgreementAccepted() {
  localStorage.setItem(AGREEMENT_STATUS_KEY, 'accepted');
  localStorage.setItem(AGREEMENT_VERSION_KEY, AGREEMENT_VERSION);
  localStorage.setItem(AGREEMENT_ACCEPTED_AT_KEY, String(Date.now()));
}

function setAgreementDeclined() {
  localStorage.setItem(AGREEMENT_STATUS_KEY, 'declined');
  localStorage.setItem(AGREEMENT_VERSION_KEY, AGREEMENT_VERSION);
}

function initAgreementUi() {
  if (agreementUiReady) return;
  agreementUiReady = true;

  const overlay = document.createElement('div');
  overlay.id = 'agreement-overlay';
  overlay.className = 'agreement-overlay hidden';
  overlay.innerHTML = `
    <div class="agreement-panel">
      <div class="agreement-badge">Важно</div>
      <h2 class="agreement-title">Пользовательское соглашение</h2>
      <p class="agreement-lead">Для продолжения нужно принять условия использования бота.</p>

      <div id="agreement-short" class="agreement-short">
        <div>• честное прохождение тестов без читерства;</div>
        <div>• запрет на вмешательство в работу бота и подделку результатов;</div>
        <div>• фиксация подозрительных действий во время прохождения теста.</div>
      </div>

      <div id="agreement-text" class="agreement-text hidden" style="padding:10px;"><iframe src="${AGREEMENT_DOCUMENT_PATH}?embed=1" title="Пользовательское соглашение" loading="lazy" style="width:100%;height:min(58vh,560px);border:0;border-radius:18px;background:#ffffff;"></iframe></div>

      <div class="agreement-actions">
        <button id="agreement-read" class="main secondary">Прочитать соглашение</button>
        <button id="agreement-decline" class="main danger">Отклонить</button>
        <button id="agreement-accept" class="main">Принять</button>
      </div>

      <div id="agreement-status" class="agreement-status hidden"></div>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.querySelector('#agreement-read')?.addEventListener('click', () => {
    const text = overlay.querySelector('#agreement-text');
    const readBtn = overlay.querySelector('#agreement-read');
    if (!text || !readBtn) return;
    text.classList.toggle('hidden');
    readBtn.textContent = text.classList.contains('hidden') ? 'Прочитать соглашение' : 'Скрыть соглашение';
  });

  overlay.querySelector('#agreement-accept')?.addEventListener('click', () => {
    setAgreementAccepted();
    hideAgreementOverlay();
  });

  overlay.querySelector('#agreement-decline')?.addEventListener('click', () => {
    setAgreementDeclined();
    showAgreementDeclinedState();
  });
}

function showAgreementOverlay() {
  initAgreementUi();
  document.body.classList.add('agreement-page-locked');
  document.body.classList.add('app-surface-open');
  document.getElementById('agreement-overlay')?.classList.remove('hidden');
}

function hideAgreementOverlay() {
  document.body.classList.remove('agreement-page-locked');
  document.body.classList.remove('app-surface-open');
  document.getElementById('agreement-overlay')?.classList.add('hidden');
}

function showAgreementDeclinedState() {
  initAgreementUi();
  const overlay = document.getElementById('agreement-overlay');
  const status = document.getElementById('agreement-status');
  if (!overlay || !status) return;

  status.classList.remove('hidden');
  status.innerHTML = 'Вы отклонили соглашение. Без его принятия доступ к боту закрыт.';

  const acceptBtn = overlay.querySelector('#agreement-accept');
  const readBtn = overlay.querySelector('#agreement-read');
  const declineBtn = overlay.querySelector('#agreement-decline');

  if (acceptBtn) acceptBtn.textContent = 'Вернуться и принять';
  if (readBtn) readBtn.textContent = 'Прочитать соглашение';
  if (declineBtn) declineBtn.disabled = true;

  showAgreementOverlay();
}

function enforceAgreementOnEntry() {
  if (isAgreementAccepted()) {
    hideAgreementOverlay();
    return true;
  }

  if (isTestPage) {
    navigateWithLoader('index.html', { replace: true, delay: 120, label: 'Возвращаемся в меню' });
    return false;
  }

  showAgreementOverlay();
  if (localStorage.getItem(AGREEMENT_STATUS_KEY) === 'declined') {
    showAgreementDeclinedState();
  }
  return false;
}


function initStudyUi(options = {}) {
  if (studyUiReady) return;
  studyUiReady = true;

  const withButton = options.withButton === true;
  let button = null;

  if (withButton) {
    button = document.createElement('button');
    button.id = 'study-toggle';
    button.className = 'history-toggle study-toggle';
    button.textContent = 'Изучить тесты';
  }

  const modal = document.createElement('div');
  modal.id = 'study-modal';
  modal.className = 'history-modal hidden';
  modal.innerHTML = `
    <div class="history-panel study-panel">
      <div class="history-panel-header">
        <div>
          <div class="history-title">Изучить тесты</div>
          <div class="history-subtitle">Правильный ответ выделен зелёным</div>
        </div>
        <button id="study-close" class="history-close" aria-label="Закрыть">×</button>
      </div>
      <div id="study-list" class="study-list">
        <div class="history-empty">Загрузка тестов...</div>
      </div>
    </div>
  `;

  if (button) document.body.appendChild(button);
  document.body.appendChild(modal);

  button?.addEventListener('click', openStudyModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeStudyModal();
  });
  modal.querySelector('#study-close')?.addEventListener('click', closeStudyModal);
}

function openStudyModal() {
  document.body.classList.add('study-modal-open');
  document.body.classList.add('app-surface-open');
  document.getElementById('study-modal')?.classList.remove('hidden');
  renderStudyList();
  if (!studyState.loaded && !studyState.loading) {
    loadStudyTests();
  }
}

function closeStudyModal() {
  document.body.classList.remove('study-modal-open');
  document.body.classList.remove('app-surface-open');
  document.getElementById('study-modal')?.classList.add('hidden');
}

function loadStudyTests() {
  studyState.loading = true;
  studyState.error = '';
  renderStudyList();

  fetch('micro_tests.json')
    .then((response) => {
      if (!response.ok) throw new Error('Не удалось загрузить micro_tests.json');
      return response.json();
    })
    .then((data) => {
      studyState.items = Array.isArray(data) ? data : [];
      studyState.loaded = true;
      studyState.loading = false;
      renderStudyList();
    })
    .catch((error) => {
      studyState.error = error.message || 'Ошибка загрузки тестов';
      studyState.loading = false;
      renderStudyList();
    });
}

function renderStudyList() {
  const container = document.getElementById('study-list');
  if (!container) return;

  if (studyState.loading) {
    container.innerHTML = `
      <div class="history-empty">Загрузка тестов...</div>
    `;
    return;
  }

  if (studyState.error) {
    container.innerHTML = `
      <div class="history-empty">
        <div>Не получилось открыть раздел изучения тестов.</div>
        <div class="study-error">${escapeHtml(studyState.error)}</div>
        <button class="main study-retry" id="study-retry-btn">Повторить</button>
      </div>
    `;
    document.getElementById('study-retry-btn')?.addEventListener('click', loadStudyTests);
    return;
  }

  if (!studyState.items.length) {
    container.innerHTML = `
      <div class="history-empty">В файле micro_tests.json пока нет тестов.</div>
    `;
    return;
  }

  container.innerHTML = studyState.items.map((item, index) => {
    const options = Array.isArray(item?.options) ? item.options : [];
    const answerIndex = Number(item?.answer);
    const safeQuestion = escapeHtml(item?.question || `Вопрос ${index + 1}`);

    return `
      <div class="study-card">
        <div class="study-question-row">
          <span class="answer-number">${index + 1}</span>
          <div class="study-question-text">${safeQuestion}</div>
        </div>
        <div class="study-options">
          ${options.map((option, optionIndex) => `
            <div class="study-option ${optionIndex === answerIndex ? 'correct' : ''}">
              <span class="study-option-letter">${String.fromCharCode(1040 + optionIndex)}.</span>
              <span>${escapeHtml(option)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function initHistoryUi(options = {}) {
  if (historyUiReady) return;
  historyUiReady = true;

  const withButton = options.withButton === true;
  let button = null;

  if (withButton) {
    button = document.createElement('button');
    button.id = 'history-toggle';
    button.className = 'history-toggle';
    button.textContent = 'История';
  }

  const modal = document.createElement('div');
  modal.id = 'history-modal';
  modal.className = 'history-modal hidden';
  modal.innerHTML = `
    <div class="history-panel">
      <div class="history-panel-header">
        <div>
          <div class="history-title">История прохождений</div>
          <div class="history-subtitle">Дата, длительность, счёт, ID и подробные ответы</div>
        </div>
        <button id="history-close" class="history-close" aria-label="Закрыть">×</button>
      </div>
      <div id="history-list" class="history-list"></div>
    </div>
  `;

  if (button) document.body.appendChild(button);
  document.body.appendChild(modal);

  button?.addEventListener('click', openHistoryModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeHistoryModal();
  });
  modal.querySelector('#history-close')?.addEventListener('click', closeHistoryModal);

  const historyList = modal.querySelector('#history-list');
  historyList?.addEventListener('click', (event) => {
    const target = event.target.closest('button[data-action]');
    if (!target) return;

    const action = target.dataset.action;
    const id = target.dataset.id;

    if (action === 'toggle') toggleHistoryDetails(id);
    if (action === 'download') downloadHistoryEntry(id);
  });
}

function openHistoryModal() {
  renderHistoryList();
  document.body.classList.add('history-modal-open');
  document.body.classList.add('app-surface-open');
  document.getElementById('history-modal')?.classList.remove('hidden');
}

function closeHistoryModal() {
  document.body.classList.remove('history-modal-open');
  document.body.classList.remove('app-surface-open');
  document.getElementById('history-modal')?.classList.add('hidden');
}

function initAppMenuUi() {
  if (appMenuUiReady || isTestPage) return;
  appMenuUiReady = true;

  const toggle = document.createElement('button');
  toggle.id = 'app-menu-toggle';
  toggle.className = 'app-menu-toggle';
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Открыть меню');
  toggle.innerHTML = '<span></span><span></span><span></span>';

  const overlay = document.createElement('div');
  overlay.id = 'app-menu-overlay';
  overlay.className = 'app-menu-overlay hidden';
  overlay.innerHTML = `
    <aside class="app-drawer">
      <div class="app-drawer-header">
        <div>
          <div class="app-drawer-title">Меню</div>
          <div class="app-drawer-subtitle">Переходы и быстрые действия</div>
        </div>
        <button id="app-menu-close" class="app-drawer-close" type="button" aria-label="Закрыть меню">×</button>
      </div>
      <div id="app-menu-list" class="app-menu-list"></div>
      <div class="app-menu-footer" style="margin-top:18px;padding:6px 4px 2px;">
        <button id="app-agreement-link" type="button" style="padding:0;border:none;background:none;color:#4f46e5;text-decoration:underline;font-size:14px;font-weight:700;cursor:pointer;">Пользовательское соглашение</button>
      </div>
    </aside>
  `;

  document.body.appendChild(toggle);
  document.body.appendChild(overlay);

  toggle.addEventListener('click', openAppMenu);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeAppMenu();
  });
  overlay.querySelector('#app-menu-close')?.addEventListener('click', closeAppMenu);
  overlay.querySelector('#app-agreement-link')?.addEventListener('click', () => {
    closeAppMenu();
    navigateWithLoader(AGREEMENT_DOCUMENT_PATH, { delay: 120, label: 'Открываем пользовательское соглашение' });
  });

  renderAppMenuItems();
}

function openAppMenu() {
  document.getElementById('app-menu-overlay')?.classList.remove('hidden');
  document.body.classList.add('app-menu-open');
}

function closeAppMenu() {
  document.getElementById('app-menu-overlay')?.classList.add('hidden');
  document.body.classList.remove('app-menu-open');
}

function normalizeMenuPath(pathname) {
  const clean = String(pathname || '')
    .split('?')[0]
    .split('#')[0]
    .replace(/\/+/g, '/');

  if (!clean) return '/index.html';

  let normalized = clean;
  if (!normalized.startsWith('/')) normalized = `/${normalized}`;
  if (normalized.endsWith('/')) normalized += 'index.html';

  return normalized.toLowerCase();
}

function getMenuItemPath(href) {
  try {
    return normalizeMenuPath(new URL(String(href || ''), window.location.href).pathname);
  } catch (error) {
    return normalizeMenuPath(String(href || ''));
  }
}

function getSharedAppMenuActions() {
  return APP_MENU_ITEMS.filter(item => item && item.type === 'action');
}

function getTopLevelAppMenuItems() {
  return APP_MENU_ITEMS.filter(item => item && item.type !== 'action');
}

function getMenuItemSignature(item) {
  if (!item) return '';
  return JSON.stringify({
    type: item.type || '',
    label: item.label || '',
    href: item.href || '',
    action: item.action || ''
  });
}

function getUniqueMenuItems(items) {
  const seen = new Set();
  return (Array.isArray(items) ? items : []).filter(item => {
    const signature = getMenuItemSignature(item);
    if (!signature || seen.has(signature)) return false;
    seen.add(signature);
    return true;
  });
}

function getActiveAppMenuChildren(item, isActive) {
  if (!isActive) return [];

  const localChildren = Array.isArray(item?.children) ? item.children.filter(Boolean) : [];
  const sharedActions = getSharedAppMenuActions();
  return getUniqueMenuItems([...localChildren, ...sharedActions]);
}

function renderStandaloneAppMenuActions(container) {
  const sharedActions = getSharedAppMenuActions();
  if (!container || !sharedActions.length) return;

  const html = sharedActions.map((item, index) => {
    const description = item.description ? `<div class="app-menu-item-desc">${escapeHtml(item.description)}</div>` : '';
    const key = `standalone-${index}`;
    appMenuActionMap.set(key, item);

    return `
      <button
        class="app-menu-item app-menu-item-standalone"
        type="button"
        data-menu-key="${key}"
      >
        <div class="app-menu-item-label-row">
          <span class="app-menu-item-label">${escapeHtml(item.label || 'Без названия')}</span>
        </div>
        ${description}
      </button>
    `;
  }).join('');

  container.innerHTML = html;
}

function renderAppMenuItems() {
  const container = document.getElementById('app-menu-list');
  if (!container) return;

  appMenuActionMap = new Map();

  const currentPath = normalizeMenuPath(window.location.pathname);
  const topLevelItems = getTopLevelAppMenuItems();

  if (!topLevelItems.length) {
    renderStandaloneAppMenuActions(container);
  } else {
    const hasActiveLink = topLevelItems.some(item => {
      if (item.type !== 'link' || !item.href) return false;
      return getMenuItemPath(String(item.href || '')) === currentPath;
    });

    container.innerHTML = topLevelItems.map((item, index) => {
      const description = item.description ? `<div class="app-menu-item-desc">${escapeHtml(item.description)}</div>` : '';
      const isLink = item.type === 'link';
      const href = String(item.href || '');
      const itemPath = getMenuItemPath(href);
      const isActive = isLink && itemPath === currentPath;
      const children = getActiveAppMenuChildren(item, isActive);
      const topKey = `top-${index}`;
      appMenuActionMap.set(topKey, item);

      const childrenHtml = isActive && children.length
        ? `
          <div class="app-menu-children">
            ${children.map((child, childIndex) => {
              const childDescription = child.description ? `<div class="app-menu-subitem-desc">${escapeHtml(child.description)}</div>` : '';
              const childKey = `child-${index}-${childIndex}`;
              appMenuActionMap.set(childKey, child);
              return `
                <button
                  class="app-menu-subitem"
                  type="button"
                  data-menu-key="${childKey}"
                >
                  <div class="app-menu-subitem-label">${escapeHtml(child.label || 'Без названия')}</div>
                  ${childDescription}
                </button>
              `;
            }).join('')}
          </div>
        `
        : '';

      return `
        <div class="app-menu-card ${isActive ? 'active' : ''}">
          <button
            class="app-menu-item ${isActive ? 'active is-current' : ''}"
            type="button"
            data-menu-key="${topKey}"
          >
            <div class="app-menu-item-label-row">
              <span class="app-menu-item-label">${escapeHtml(item.label || 'Без названия')}</span>
              ${isActive ? '<span class="app-menu-item-badge">Сейчас</span>' : ''}
            </div>
            ${description}
          </button>
          ${childrenHtml}
        </div>
      `;
    }).join('');

    if (!hasActiveLink) {
      container.insertAdjacentHTML('beforeend', '<div class="app-menu-standalone-actions"></div>');
      renderStandaloneAppMenuActions(container.querySelector('.app-menu-standalone-actions'));
    }
  }

  container.querySelectorAll('[data-menu-key]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = appMenuActionMap.get(button.dataset.menuKey || '');
      if (!item) return;
      handleAppMenuItemClick(item);
    });
  });
}

function handleAppMenuItemClick(item) {
  if (!item) return;

  if (item.type === 'action') {
    closeAppMenu();

    if (item.action === 'study') {
      openStudyModal();
      return;
    }

    if (item.action === 'history') {
      openHistoryModal();
      return;
    }

    if (typeof item.onClick === 'function') {
      item.onClick();
    }
    return;
  }

  if (item.type === 'link' && item.href) {
    const itemPath = getMenuItemPath(String(item.href || ''));
    const currentPath = normalizeMenuPath(window.location.pathname);

    if (itemPath === currentPath) {
      return;
    }

    navigateWithLoader(item.href, { label: item.label ? `Открываем: ${item.label}` : 'Загружаем раздел' });
  }
}

function toggleHistoryDetails(id) {
  const details = document.querySelector(`.history-details[data-id="${CSS.escape(id)}"]`);
  const actionBtn = document.querySelector(`button[data-action="toggle"][data-id="${CSS.escape(id)}"]`);
  if (!details || !actionBtn) return;

  details.classList.toggle('hidden');
  actionBtn.textContent = details.classList.contains('hidden') ? 'Открыть' : 'Скрыть';
}

function deleteHistoryEntry(id) {
  return;
}

function downloadHistoryEntry(id) {
  const history = getHistory();
  const entry = history.find(item => item.id === id);
  if (!entry) return;

  downloadTextFile(
    `history-${QUIZ_STORAGE_NAMESPACE}-${entry.id}.json`,
    JSON.stringify(entry, null, 2)
  );
}

function renderHistoryList() {
  const container = document.getElementById('history-list');
  if (!container) return;

  const history = getHistory().sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));

  if (!history.length) {
    container.innerHTML = `
      <div class="history-empty">
        История пока пустая. После завершения теста здесь появятся все попытки.
      </div>
    `;
    return;
  }

  container.innerHTML = history.map(entry => {
    const suspiciousCount = entry.cheatLog?.length || 0;
    const plannedQuestions = entry.plannedQuestions || entry.totalQuestions;
    const stoppedEarly = plannedQuestions > entry.totalQuestions;
    const detailsHtml = (entry.answers || []).map((answer, index) => {
      const selectedText = answer.timeout
        ? 'Не выбрано — время вышло'
        : (answer.selectedText ?? 'Не выбрано');
      const statusText = answer.timeout
        ? 'Время вышло'
        : answer.isCorrect
          ? 'Правильно'
          : 'Неправильно';
      const statusClass = answer.timeout ? 'timeout' : (answer.isCorrect ? 'ok' : 'bad');

      return `
        <div class="answer-card">
          <div class="answer-card-top">
            <span class="answer-number">${index + 1}</span>
            <span class="answer-status ${statusClass}">${statusText}</span>
          </div>
          <div class="answer-question">${escapeHtml(answer.question)}</div>
          <div class="answer-line"><b>Выбрано:</b> ${escapeHtml(selectedText)}</div>
          <div class="answer-line"><b>Правильный:</b> ${escapeHtml(answer.correctText ?? '—')}</div>
        </div>
      `;
    }).join('');

    const cheatHtml = suspiciousCount
      ? `
        <div class="cheat-log">
          <div class="cheat-log-title">Подозрительные действия</div>
          ${(entry.cheatLog || []).map(log => `
            <div class="cheat-log-item">${escapeHtml(log.label)} — ${escapeHtml(log.atLabel)}</div>
          `).join('')}
        </div>
      `
      : `<div class="cheat-log clean">Подозрительных действий не обнаружено</div>`;

    return `
      <div class="history-item">
        <div class="history-item-head">
          <div class="history-summary">
            <div class="history-id">${escapeHtml(entry.id)}</div>
            <div class="history-meta">
              <span>📅 ${escapeHtml(entry.finishedAtLabel || formatDateTimeToMinute(entry.finishedAt))}</span>
              <span>⏳ ${escapeHtml(entry.durationLabel || formatDuration(entry.durationSeconds))}</span>
              <span>✅ ${entry.score}/${entry.totalQuestions}</span>
              <span>📚 ${escapeHtml(entry.themeLabel || getThemeLabel(entry.themeFile))}</span>
              <span>⚠️ ${suspiciousCount}</span>
            </div>
          </div>
          <div class="history-actions">
            <button data-action="toggle" data-id="${escapeHtml(entry.id)}">Открыть</button>
            <button data-action="download" data-id="${escapeHtml(entry.id)}">Скачать</button>
          </div>
        </div>
        <div class="history-details hidden" data-id="${escapeHtml(entry.id)}">
          <div class="history-detail-grid">
            <div><b>ID теста:</b> ${escapeHtml(entry.id)}</div>
            <div><b>Начало:</b> ${escapeHtml(entry.startedAtLabel || formatDateTimeToMinute(entry.startedAt))}</div>
            <div><b>Окончание:</b> ${escapeHtml(entry.finishedAtLabel || formatDateTimeToMinute(entry.finishedAt))}</div>
            <div><b>Отвечено вопросов:</b> ${entry.totalQuestions}</div>
            <div><b>План вопросов:</b> ${plannedQuestions}${stoppedEarly ? ' (тест завершён досрочно)' : ''}</div>
          </div>
          ${cheatHtml}
          <div class="answers-list">${detailsHtml}</div>
        </div>
      </div>
    `;
  }).join('');
}

function logCheatEvent(type, label) {
  if (!isTestPage || !session || session.review || session.finished) return;
  session.cheatLog = session.cheatLog || [];

  const now = Date.now();
  const last = session.cheatLog[session.cheatLog.length - 1];
  if (last && last.type === type && now - last.at < 1500) return;

  session.cheatLog.push({
    type,
    label,
    at: now,
    atLabel: formatDateTimeToSecond(now)
  });

  saveActiveSessionSnapshot();
}

function saveActiveSessionSnapshot() {
  if (!session) return;
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({
      id: session.id,
      startedAt: session.start,
      index: session.index,
      score: session.score,
      plannedTotal: session.plannedTotal ?? null,
      cheatLog: session.cheatLog || []
    }));
  } catch {
    // ничего
  }
}

function clearActiveSessionSnapshot() {
  localStorage.removeItem(ACTIVE_SESSION_KEY);
}

function getCompletedAnswerIndexes() {
  if (!session?.answers?.length) return [];

  return session.answers.reduce((indexes, answerState, index) => {
    if (answerState && (answerState.answered || answerState.timeout)) {
      indexes.push(index);
    }
    return indexes;
  }, []);
}

function persistFinishedSession() {
  if (!session || session.saved) return;

  const finishedAt = Date.now();
  const completedAnswerIndexes = getCompletedAnswerIndexes();
  const totalQuestions = completedAnswerIndexes.length;
  const plannedQuestions = Number.isInteger(session.plannedTotal) ? session.plannedTotal : tests.length;
  const durationSeconds = Math.max(1, Math.round((finishedAt - session.start) / 1000));
  const historyId = generateHistoryId(session.start);

  const entry = {
    id: historyId,
    minuteSeed: getMinuteSeed(session.start),
    startedAt: session.start,
    startedAtLabel: formatDateTimeToMinute(session.start),
    finishedAt,
    finishedAtLabel: formatDateTimeToMinute(finishedAt),
    durationSeconds,
    durationLabel: formatDuration(durationSeconds),
    score: session.score,
    totalQuestions,
    plannedQuestions,
    themeFile: session.themeFile,
    themeLabel: getThemeLabel(session.themeFile),
    cheatLog: session.cheatLog || [],
    answers: completedAnswerIndexes.map(index => {
      const question = tests[index];
      const answerState = session.answers[index] || {};
      const selectedIndex = Number.isInteger(answerState.selected) ? answerState.selected : null;
      const correctIndex = question.answer;
      const timeout = !!answerState.timeout;
      return {
        questionIndex: index + 1,
        question: question.question,
        selectedIndex,
        selectedText: selectedIndex !== null ? question.options[selectedIndex] : null,
        correctIndex,
        correctText: question.options[correctIndex],
        isCorrect: !timeout && selectedIndex === correctIndex,
        timeout,
        options: [...question.options]
      };
    })
  };

  const history = getHistory();
  history.push(entry);
  saveHistory(history);

  session.saved = true;
  session.finished = true;
  session.id = historyId;
  clearActiveSessionSnapshot();
}

function attachSuspiciousActivityTracking() {
  if (!isTestPage) return;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      logCheatEvent('visibility_hidden', 'Скрытие вкладки / переход в другое приложение');
    }
  });

  window.addEventListener('blur', () => {
    logCheatEvent('window_blur', 'Потеря фокуса окна');
  });

  window.addEventListener('beforeunload', () => {
    if (!session || session.review || session.finished) return;
    logCheatEvent('before_unload', 'Попытка покинуть страницу во время теста');
  });
}

// ==========================================
// ИНИЦИАЛИЗАЦИЯ
// ==========================================
initAgreementUi();
initStudyUi({ withButton: false });
initHistoryUi({ withButton: false });

if (!isTestPage) {
  initAppMenuUi();
}

if (!isTestPage && app) {
  renderMenu();
}

enforceAgreementOnEntry();

if (isTestPage && isAgreementAccepted()) {
  attachSuspiciousActivityTracking();
  startTest();
}

// ==========================================
// ЛОГИКА ДЛЯ МЕНЮ (INDEX.HTML)
// ==========================================
function renderMenu() {
  app.innerHTML = `
<div class="card">
    <div class="author">Created by Sayfiddinov</div>
    <h2>Добро пожаловать 👋</h2>
    <p><b>Микроэкономика 2</b></p>

    <label>📚 Выберите тему</label>
    <div class="row">
        <select id="theme-select">
            <option value="1-50.json">Вопросы 1-50</option>
            <option value="51-100.json">Вопросы 51-100</option>
            <option value="101-150.json">Вопросы 101-150</option>
            <option value="151-200.json">Вопросы 151-200</option>
            <option value="201-250.json">Вопросы 201-250</option>
            <option value="251-302.json">Вопросы 251-302</option>
            <option value="micro_tests.json" selected>Все вопросы (Микс)</option>
        </select>
    </div>

    <label>⏱ Время на вопрос (сек)</label>
    <div class="row">
        <select id="preset-timer">
            <option value="10">10</option>
            <option value="20">20</option>
            <option value="30" selected>30</option>
            <option value="60">60</option>
        </select>
        <input id="custom-timer" type="number" min="5" placeholder="своё">
    </div>

    <label>📝 Количество вопросов</label>
    <div class="row">
        <select id="preset-count">
            <option value="1000000000" selected>Все вопросы</option>
            <option value="15">15</option>
            <option value="25">25</option>
            <option value="30">30</option>
            <option value="35">35</option>
            <option value="50">50</option>
        </select>
        <input id="custom-count" type="number" min="1" placeholder="своё">
    </div>

    <button class="main" id="startBtn">Начать тест</button>
</div>`;

  document.getElementById('startBtn').onclick = () => {
    if (!isAgreementAccepted()) {
      showAgreementOverlay();
      return;
    }

    localStorage.setItem(TIMER_KEY, getTimerValue());
    localStorage.setItem(QUESTION_COUNT_KEY, getQuestionsCount());
    localStorage.setItem(THEME_FILE_KEY, getSelectedTheme());
    navigateWithLoader('micro_test.html', { label: 'Подготавливаем тест' });
  };
}

// ==========================================
// ЛОГИКА ДЛЯ ТЕСТА (TEST.HTML)
// ==========================================
function startTest() {
  timeLimit = parseInt(localStorage.getItem(TIMER_KEY), 10) || 30;
  const countLimit = parseInt(localStorage.getItem(QUESTION_COUNT_KEY), 10) || 15;
  const themeFile = localStorage.getItem(THEME_FILE_KEY) || 'micro_tests.json';

  session = {
    id: null,
    start: Date.now(),
    index: 0,
    score: 0,
    review: false,
    finished: false,
    saved: false,
    themeFile,
    plannedTotal: null,
    answers: [],
    cheatLog: []
  };

  saveActiveSessionSnapshot();

  fetch(themeFile)
    .then(r => {
      if (!r.ok) throw new Error('Файл темы не найден');
      return r.json();
    })
    .then(data => {
      const selectedQuestions = selectRandomQuestions(data, countLimit, themeFile);

      tests = selectedQuestions.map(q => {
        const originalAnswerIndex = Number(q.answer);
        const correctText = q.options[originalAnswerIndex];
        const shuffledOptions = shuffleArray(q.options);
        const newAnswerIndex = shuffledOptions.indexOf(correctText);
        return { ...q, options: shuffledOptions, answer: newAnswerIndex };
      });

      session.plannedTotal = tests.length;
      saveActiveSessionSnapshot();
      showQuestion();
    })
    .catch(err => {
      alert('Ошибка загрузки теста: ' + err.message);
      navigateWithLoader('micro_index.html', { label: 'Возвращаемся в меню' });
    });
}

function showQuestion() {
  clearInterval(timer);
  selected = null;

  const q = tests[session.index];
  if (!q) return finish();

  const state = session.answers[session.index] || { selected: null, answered: false, timeout: false };
  selected = state.selected;

  const qContainer = document.getElementById('question');
  const optionsEl = document.getElementById('options');

  if (!qContainer || !optionsEl) return;

  qContainer.innerHTML = `
    <div class="progress">
      ${session.review ? `Просмотр ${session.index + 1} / ${tests.length}` : `Вопрос ${session.index + 1} из ${tests.length}`}
    </div>
    <div>${escapeHtml(q.question)}</div>
  `;

  optionsEl.innerHTML = '';
  let confirmBtn = null;

  q.options.forEach((text, i) => {
    const btn = document.createElement('button');
    btn.className = 'option';
    btn.textContent = text;

    if (state.answered || state.timeout || session.review) {
      btn.disabled = true;
      if (i === q.answer) btn.classList.add('correct');
      if (state.selected !== null && i === state.selected && i !== q.answer) btn.classList.add('wrong');
    } else {
      btn.onclick = () => {
        selected = i;
        optionsEl.querySelectorAll('.option').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        if (confirmBtn) confirmBtn.disabled = false;
      };
      if (i === selected) btn.classList.add('selected');
    }

    optionsEl.appendChild(btn);
  });

  if (!state.answered && !state.timeout && !session.review) {
    confirmBtn = document.createElement('button');
    confirmBtn.className = 'main';
    confirmBtn.textContent = 'Ответить';
    confirmBtn.disabled = selected === null;
    confirmBtn.onclick = () => confirmAnswer(false);
    optionsEl.appendChild(confirmBtn);
    startTimer();
  } else {
    const t = document.getElementById('timer');
    if (t) t.textContent = session.review ? '📋 Режим просмотра' : '⏱ Ответ зафиксирован';
  }

  renderTopFinishButton();
  renderNavButtons();
}

function startTimer() {
  timeLeft = timeLimit;
  const t = document.getElementById('timer');
  if (!t) return;

  t.textContent = `⏱ ${timeLeft}`;
  t.className = 'timer';
  t.classList.remove('warning');

  timer = setInterval(() => {
    timeLeft--;
    t.textContent = `⏱ ${timeLeft}`;
    if (timeLeft <= 5) t.classList.add('warning');
    if (timeLeft <= 0) {
      clearInterval(timer);
      confirmAnswer(true);
    }
  }, 1000);
}

function confirmAnswer(fromTimer) {
  clearInterval(timer);
  const q = tests[session.index];

  session.answers[session.index] = {
    selected: fromTimer ? null : selected,
    answered: !fromTimer,
    timeout: fromTimer
  };

  if (!fromTimer && selected === q.answer) session.score++;
  saveActiveSessionSnapshot();
  showQuestion();
}

function renderTopFinishButton() {
  const card = document.querySelector('.card');
  if (!card) return;

  let topActions = card.querySelector('.test-top-actions');
  if (!topActions) {
    topActions = document.createElement('div');
    topActions.className = 'test-top-actions';

    const timerEl = document.getElementById('timer');
    if (timerEl) {
      card.insertBefore(topActions, timerEl);
    } else {
      card.prepend(topActions);
    }
  }

  topActions.innerHTML = '';

  const state = session && session.answers ? session.answers[session.index] : null;
  if (!state || session.review || session.finished) {
    return;
  }

  const finishBtn = document.createElement('button');
  finishBtn.type = 'button';
  finishBtn.className = 'top-finish-btn';
  finishBtn.textContent = 'Завершить тест';
  finishBtn.onclick = requestFinishConfirmation;

  topActions.appendChild(finishBtn);
}

function renderNavButtons() {
  const optionsEl = document.getElementById('options');
  let nav = document.querySelector('.nav-buttons');

  if (!nav) {
    nav = document.createElement('div');
    nav.className = 'nav-buttons';
    optionsEl.appendChild(nav);
  }

  nav.innerHTML = '';
  const state = session.answers[session.index];
  const arrowsRow = document.createElement('div');
  arrowsRow.className = 'nav-arrows';

  if (session.index > 0 && (state?.answered || state?.timeout || session.review)) {
    const prev = document.createElement('button');
    prev.textContent = '←';
    prev.onclick = () => {
      session.index--;
      showQuestion();
    };
    arrowsRow.appendChild(prev);
  }

  if ((state || session.review) && session.index < tests.length - 1) {
    const next = document.createElement('button');
    next.textContent = '→';
    next.onclick = () => {
      session.index++;
      showQuestion();
    };
    arrowsRow.appendChild(next);
  }

  if (arrowsRow.children.length) {
    nav.appendChild(arrowsRow);
  }
}

function requestFinishConfirmation() {
  if (!session || session.review || session.finished) return;

  const confirmed = window.confirm(
    'Вы действительно хотите остановить тест?\n\nНажмите «ОК», чтобы завершить тест, или «Отмена», чтобы продолжить.'
  );

  if (confirmed) {
    finish();
  }
}

function finish() {
  clearInterval(timer);
  persistFinishedSession();

  const card = document.querySelector('.card');
  if (!card) return;

  const answeredCount = getCompletedAnswerIndexes().length;
  const plannedQuestions = Number.isInteger(session.plannedTotal) ? session.plannedTotal : tests.length;
  const earlyFinishNote = answeredCount < plannedQuestions
    ? `<p>📝 Отвечено до остановки: ${answeredCount} из ${plannedQuestions}</p>`
    : '';

  card.innerHTML = `
    <h2>Тест завершён</h2>
    <p>👤 Гость</p>
    <p>🆔 ${escapeHtml(session.id || '—')}</p>
    <p>📅 ${escapeHtml(formatDateTimeToMinute(Date.now()))}</p>
    <p>✅ ${session.score}/${answeredCount}</p>
    ${earlyFinishNote}
    <button class="main" onclick="startReview()">📋 Просмотреть ответы</button>
    <button class="main" onclick="openHistoryModal()">🕘 Открыть историю</button>
    <button class="main" onclick="navigateWithLoader('index.html', { label: 'Возвращаемся в меню' })">🏠 В главное меню</button>
  `;
}

function startReview() {
  session.review = true;
  session.index = 0;

  const answeredCount = getCompletedAnswerIndexes().length;
  if (answeredCount > 0 && answeredCount < tests.length) {
    tests = tests.slice(0, answeredCount);
    session.answers = session.answers.slice(0, answeredCount);
  }

  const card = document.querySelector('.card');
  if (!card) return;

  card.innerHTML = `<div id="timer"></div><div id="question"></div><div id="options"></div>`;
  showQuestion();
}
