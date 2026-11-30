// Все внешние адреса сайта – только здесь. Остальная страница берёт их отсюда.
const CONFIG = {
  // Владелец/имя репозитория на GitHub. ПРЕДПОЛОЖЕНИЕ: поправить, когда репозиторий появится.
  REPO: 'Forecastych/DeskPartner',
  // Google Форма отзывов «DeskPartner feedback». Пустая строка – на странице заглушка
  // «форма скоро появится». Как получить ссылку – docs/FORM.md.
  FORM_URL: 'https://docs.google.com/forms/d/e/1FAIpQLScPQ4Ev1Kb2O0BNKfnxvDiSIq8gd5M6oQsoTsA054a6erONsA/viewform?embedded=true',
};

const gh = `https://github.com/${CONFIG.REPO}`;
const LINKS = {
  repo: gh,
  download: `${gh}/releases/latest`,
  itch: 'https://forecastych.itch.io/deskpartner',
  deskrat: 'https://github.com/makedev102/DeskRat',
  issues: `${gh}/issues/new/choose`,
  license: `${gh}/blob/main/LICENSE`,
};

// Русский текст по ключам data-t; английский лежит в самой разметке.
// Внутри только своя разметка (<b>, <br>, <a data-link>), поэтому innerHTML.
const RU = {
  title: 'DeskPartner – пиксельный питомец для рабочего стола',
  description: 'Пиксельный питомец для Windows. Кошка или крыска Пенни составит вам компанию на краю экрана и рамках окон.',
  bar: 'Пиксельный питомец',
  catAlt: 'Пиксельная серая кошка сидит и машет хвостом',
  pennyAlt: 'Пиксельная крыска Пенни',
  lead: 'Пиксельный питомец для рабочего стола Windows. Выберите кошку или крыску Пенни.',
  intro: 'Питомец живёт на краях экрана и рамках окон, составляет компанию за работой и прячется на созвонах. Кошка играет с клубком, а Пенни исследует рабочий стол, шуршит бумажкой и прячет лакомства.',
  download: 'Скачать',
  free: 'Windows 10 и 11 · бесплатно для некоммерческого использования',
  itch: 'Ещё есть на <a data-link="itch">itch.io</a>',
  does: 'Что умеют питомцы',
  tabCat: 'Кошка',
  tabPenny: 'Крыска Пенни',
  eat: 'Ест',
  eatText: 'Проголодается – ждёт у миски. Не покормите – уйдёт искать еду сама.',
  sleep: 'Спит',
  sleepText: 'Устала – сворачивается калачиком. Отошли от компьютера – уснёт сразу.',
  sulk: 'Обижается',
  sulkText: 'Разбудили недоспавшую – сначала вялая, потом шипит, а там и уйдёт за край экрана.',
  film: 'Смотрит кино',
  filmText: 'Включили фильм – садится в угол и смотрит с вами. На созвонах прячется.',
  hunt: 'Охотится',
  huntText: 'По окнам бегает нарисованная мышь, кошка гонится за ней до самого края экрана.',
  yarn: 'Играет с клубком',
  yarnText: 'Иногда выкатывает клубок из-за края экрана и гоняет его по полу.',
  coat: 'Пять окрасов',
  coatText: 'Серая полосатая, рыжая, чёрная, в смокинге или трёхцветная. Каждая спит, играет и обижается немного по-своему.',
  grow: 'Растёт',
  growText: 'Появляется котёнком, через 15 дней вместе становится подростком, через месяц – взрослой.',
  focus: 'Составляет компанию',
  focusText: 'Поставьте таймер от одной минуты до трёх часов. Кошка поспит рядом с песочными часами и позовёт на перерыв.',
  wear: 'Наряжается',
  wearText: 'За достижения – бантик, платок, колокольчик, шапочка и корона. А ещё ведёт дневник о ваших днях.',
  gift: 'Приносит подарок',
  giftText: 'На 100 дней вместе приносит мышку. Примете – останется трофеем, уберёте – обидится и унесёт.',
  catCards: 'В разделе «Статистика → Открытки» можно сохранить портрет, итог завершённой недели и памятную открытку к годовщине. Записи дневника тоже можно сохранить в PNG.',
  pennyRun: 'Исследует рабочий стол',
  pennyRunText: 'Бегает по краям экрана, взбирается на рамки окон и останавливается принюхаться.',
  pennySleep: 'Дремлет в домике',
  pennySleepText: 'Забирается в домик или гамачок. Наружу торчит хвост, а над ним поднимаются буквы Z.',
  pennyDrink: 'Ест и пьёт',
  pennyDrinkText: 'У Пенни есть миска и поилка. Чтобы попить, она встаёт на задние лапки.',
  pennyPaper: 'Шуршит бумажкой',
  pennyPaperText: 'Дайте ей бумажку через меню или настройте, как часто Пенни сама начинает играть.',
  pennyStash: 'Прячет лакомства',
  pennyStashText: 'Угостите Пенни, и иногда она унесёт лакомство в нычку. Что накопилось, видно в статистике.',
  pennyNibble: 'Грызёт рамки окон',
  pennyNibbleText: 'Выберите «Дать погрызть» в меню. В настройках можно разрешить Пенни иногда устраивать шуточные укусы самой.',
  pennyCall: 'Откликается на зов',
  pennyCallText: 'Трижды выберите «Пенни!» в её меню. Если она свободна, подбежит туда, где курсор.',
  pennyTreat: 'Бежит за лакомством',
  pennyTreatText: 'Зажмите один Ctrl, и курсор превратится в лакомство, за которым Пенни погонится. Esc завершает игру.',
  pennyCursor: 'Уносит курсор',
  pennyCursorText: 'Включите эту шалость в настройках, и Пенни иногда будет хватать курсор. Два клика возвращают его.',
  pennyChoose: 'Пенни можно выбрать в разделе <b>Настройки → Выбор питомца → Особенные</b>. У неё свой дневник и статистика. В память о Пенни. Автор спрайтов – <a data-link="deskrat">makedev102 · DeskRat</a>.',
  privacy: 'Приватность',
  frames: 'Питомец видит только рамки окон, <b>содержимое не читает</b>. Приложение проверяет заголовки, только если вы разрешите узнавать сайты в браузере, и сразу забывает их.',
  calls: 'Приложение узнаёт о созвоне по занятому микрофону или камере и <b>не записывает звук</b>.',
  net: 'По умолчанию из ваших данных в сеть уходят <b>только дата и язык</b>. Отзывы о фильмах, патчи игр и серии аниме выключены, пока вы их не включите, – и тогда уходят только название фильма, Steam-номера ваших игр или названия аниме из настроек. В приложении нет счётчиков и аналитики.',
  reviews: 'Отзывы',
  ask: 'Что понравилось, что мешает, чего не хватает – напишите, это читают. Аккаунт не нужен.',
  soon: '<b>Форма скоро появится.</b><br>А пока питомец ждёт, когда его погладят.',
  bug: 'Нашли баг? Есть аккаунт GitHub – <a data-link="issues">напишите в Issues</a>.',
  foot: 'DeskPartner · автор Forecastych · <a data-link="license">лицензия PolyForm Noncommercial 1.0.0</a> · <a data-link="repo">исходники на GitHub</a>',
  formTitle: 'Форма отзыва',
};

const meta = document.querySelector('meta[name="description"]');
// английский оригинал каждого места запоминаем, чтобы переключение работало в обе стороны
const EN = {
  title: document.title,
  description: meta.content,
  formTitle: 'Feedback form',
};
for (const el of document.querySelectorAll('[data-t]')) EN[el.dataset.t] = el.innerHTML;
for (const el of document.querySelectorAll('[data-t-alt]')) EN[el.dataset.tAlt] = el.alt;

const KEY = 'lang';

// ?lang=ru в адресе, потом прошлый выбор, потом язык браузера
function initial() {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked === 'ru' || asked === 'en') return asked;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ru' || saved === 'en') return saved;
  } catch {
    // без хранилища (приватный режим) просто не помним выбор
  }
  const first = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  return first.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

let lang = initial();
const text = (key) => (lang === 'ru' ? RU : EN)[key];

function links() {
  for (const a of document.querySelectorAll('a[data-link]')) {
    const href = LINKS[a.dataset.link];
    if (href) a.href = href;
  }
}

function render() {
  document.documentElement.lang = lang;
  document.title = text('title');
  meta.content = text('description');
  for (const el of document.querySelectorAll('[data-t]')) el.innerHTML = text(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-alt]')) el.alt = text(el.dataset.tAlt);
  const frame = document.querySelector('#form iframe');
  if (frame) frame.title = text('formTitle');
  for (const b of document.querySelectorAll('button[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  // ссылки внутри переведённых мест пересоздаются вместе с текстом
  links();
}

for (const b of document.querySelectorAll('button[data-lang]')) {
  b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // см. initial()
    }
    render();
  });
}

const petTabs = document.querySelector('.pet-tabs');
const tabs = [...petTabs.querySelectorAll('[role="tab"]')];

function selectPetTab(tab) {
  for (const button of tabs) {
    const selected = button === tab;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
  }
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectPetTab(tab));
  tab.addEventListener('keydown', (event) => {
    const last = tabs.length - 1;
    const targets = {
      ArrowLeft: tabs[index - 1] ?? tabs[last],
      ArrowRight: tabs[index + 1] ?? tabs[0],
      Home: tabs[0],
      End: tabs[last],
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = targets[event.key];
    selectPetTab(next);
    next.focus();
  });
}
petTabs.hidden = false;

// Форма: встраиваем только настоящую Google Форму и всегда в режиме embedded
function formSrc(raw) {
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' || !url.pathname.startsWith('/forms/')) {
    return null;
  }
  url.searchParams.set('embedded', 'true');
  return url.href;
}

// «Скачать» сразу отдаёт установщик: страница релиза рядом с ним показывает .sig и latest.json
// для автообновления, и люди качают не то. Имя файла меняется с версией, поэтому спрашиваем
// GitHub; не ответил – кнопка остаётся на странице релиза.
async function installer() {
  try {
    const res = await fetch(`https://api.github.com/repos/${CONFIG.REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) return;
    const { assets = [] } = await res.json();
    const exe = assets.find((a) => a.name.endsWith('-setup.exe'));
    if (!exe || !exe.browser_download_url.startsWith(`${gh}/releases/download/`)) return;
    LINKS.download = exe.browser_download_url;
    links();
  } catch {
    // нет сети или лимит API – остаётся страница релиза
  }
}

const src = formSrc(CONFIG.FORM_URL.trim());
if (src) {
  const box = document.getElementById('form');
  const frame = document.createElement('iframe');
  frame.src = src;
  frame.loading = 'lazy';
  frame.referrerPolicy = 'no-referrer';
  box.replaceChildren(frame);
  box.classList.add('has-form');
}

render();
installer();
