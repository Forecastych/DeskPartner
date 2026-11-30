<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { emitTo, listen } from '@tauri-apps/api/event';
  import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
  import { cursorPosition } from '@tauri-apps/api/window';
  import { onMount } from 'svelte';
  import * as calls from './lib/call';
  import * as chatter from './lib/chatter';
  import { feedBowl, fresh, HUNGRY_AFTER_MS, isHungry, load, refill, save, starve, step, takeOut, type Belly } from './lib/hunger';
  import * as mouse from './lib/mouse';
  import * as movie from './lib/movie';
  import { verdict, type Film, type Verdict } from './lib/reviews';
  import * as yarn from './lib/yarn';
  import * as revenge from './lib/revenge';
  import * as litter from './lib/litter';
  import * as fly from './lib/fly';
  import * as gift from './lib/gift';
  import { withMouse } from './lib/giftArt';
  import * as irisGift from './lib/irisGift';
  import * as roam from './lib/roam';
  import * as news from './lib/news';
  import * as rel from './lib/releases';
  import { defaults, parse, releasesSetup, TOPICS, type Breed, type Chatter, type Form, type HunterArea, type Settings, type Topic } from './lib/settings';
  import { playGap, traits } from './lib/breed';
  import { paint, palette } from './lib/coat';
  import * as sleepy from './lib/sleep';
  import * as pomodoro from './lib/pomodoro';
  import { focusFrame } from './lib/hourglass';
  import { picked } from './lib/menu';
  import * as tally from './lib/stats';
  import * as diary from './lib/diary';
  import * as chrono from './lib/chrono';
  import * as holidays from './lib/holidays';
  import * as awards from './lib/awards';
  import * as growing from './lib/growth';
  import * as cards from './lib/cards';
  import * as celebrations from './lib/celebrations';
  import * as wrapped from './lib/wrapped';
  import { ANIMS, BOWL_AT, BOWL_X, bowlLeft, draw, dress, fatOn, flip, ground, hitMask, onBowl, SCRUFF_AT, SIZE, type AnimName, type Frame } from './lib/sprite';
  import { PENNY_ANIMS, PENNY_EXTRA_ANIMS, PENNY_PALETTE, PENNY_SCRUFF_AT, pennyAnimations } from './lib/pennySprite';
  import { PENNY_DISH_COLORS } from './lib/pennyDish';
  import { edgeWorld, followEdge, startEdgeRun, startWindowRun, stepEdgeRun, stepWindowRun, turnFrame, type EdgeRun, type WindowRun } from './lib/pennyRoam';
  import { pennyPace } from './lib/pennyPace';
  import * as penny from './lib/pennyScenes';
  import * as pennyCursor from './lib/pennyCursor';
  import { pennySleepStage, type PennyPropKind } from './lib/pennyProps';
  import { localLegacy, memoryStore, open, tauriBackend, type Store } from './lib/store';
  import * as wiki from './lib/wiki';
  import { count, t } from './lib/i18n';

  const PETTED_MS = 1500;
  /** Поза отдыха держится от 2 до 5 минут, потом кошка может перелечь. */
  const REST_MIN_MS = 2 * 60_000;
  const REST_MAX_MS = 5 * 60_000;
  /** Позы отдыха с весами: чаще сидит, иногда буханкой анфас или боком. */
  const RESTS: [AnimName, number][] = [['sit', 2], ['loaf', 1], ['sideLoaf', 1]];
  /** Как засыпает: обычно калачиком, иногда уткнувшись головой в пол — анфас или боком. */
  const SLEEPS: [AnimName, number][] = [['sleep', 3], ['faceplant', 1], ['sidePlant', 1]];
  /** Разбудили, не доспала — засыпает на ходу, где стояла: носом в пол. */
  const DOZES: [AnimName, number][] = [['faceplant', 1], ['sidePlant', 1]];
  const GROOM_MS = 6000;
  /** Ест столько, потом умывается. */
  const EAT_MS = 8000;
  /** Сколько стоит со звёздочками, врезавшись в край окна на охоте. */
  const BONK_MS = 800;
  /**
   * Точку замечает не сразу: Ctrl+C с заминкой перед буквой зажигает указку на миг (laser.rs, HOLD),
   * и без задержки кошка срывалась через весь экран за вспышкой и шла обратно.
   */
  const DOT_NOTICE_MS = 500;
  /** Охотник: мышь пробегает раз в HUNT_MIN..HUNT_MAX мс, когда кошка свободна. */
  const HUNT_MIN = 15 * 60_000;
  const HUNT_MAX = 40 * 60_000;
  /** Клубок: раз в YARN_MIN..YARN_MAX мс, когда кошка свободна и мыши нет. */
  const YARN_MIN = 60 * 60_000;
  const YARN_MAX = 120 * 60_000;
  /** Вернулась из-за края за мышью — столько облизывается. */
  const LICK_MS = 3000;
  /** Экран был заблокирован хотя бы столько — после разблокировки радуется человеку. */
  const LOCK_JOY_MS = 30_000;
  /** Столько радуется: сердечко, как от ласки. */
  const JOY_MS = 3000;
  /**
   * Ввод на экране блокировки трекер не видит: после пароля человек для него «отошёл», пока не
   * тронет мышь (tracker.rs, IDLE_AFTER). Столько после разблокировки не скучаем.
   */
  const UNLOCK_GRACE_MS = 120_000;
  /** Снимают экран — столько позирует. */
  const POSE_MS = 4000;
  /** Очистили корзину — столько хрумкает. */
  const CRUNCH_MS = 3000;
  /** Праздник: столько сидит у тортика. */
  const CAKE_MS = 8000;
  /** Пока идёт момент роста, кадр перерисовывается так часто: мерцание стадий учащается к концу. */
  const GROW_TICK_MS = 50;
  /** От батареи устаёт во столько раз быстрее: бережёт заряд и спит чаще. */
  const BATTERY_TIRED = 1.5;
  /** Полки внутри окон перечитываются не чаще: детей у окон много, а мышь бегает долго. */
  const SHELVES_MS = 1000;
  /** Шаг движения: 25 раз в секунду — окно едет ровно, а Rust успевает его двигать. */
  const MOVE_MS = 40;
  /** Мониторы и окна перечитываются раз в секунду; пока кошка, миска или лежак на чужом окне — чаще: его могут потащить. */
  const WORLD_MS = 1000;
  const PERCH_WORLD_MS = 200;
  /** С такой вероятностью, сменив позу отдыха, кошка перебирается на другое место. */
  const WANDER = 0.5;
  /** Как часто спрашивать у Rust, что делает человек. Питомцу спешить некуда. */
  const SENSES_MS = 2000;
  /** Голод пишется на диск раз в минуту и на каждом событии: упадёт программа — потеряется не больше минуты. */
  const SAVE_MS = 60_000;
  /** Википедия не ответила — следующая попытка через час: факты не срочные. */
  const WIKI_RETRY_MS = 60 * 60_000;
  /** Новостей нет (лента ещё не скачана, нет сети) — спросить снова через столько. */
  const NEWS_RETRY_MS = 10 * 60_000;
  /** Новость старше — уже не новость: отложенную до вечера выбрасываем и берём свежую. */
  const NEWS_STALE_S = 3 * 24 * 3600;
  /** Пока кошки нет на экране, проверять, не вернулась ли, раз в секунду. */
  const AWAY_TICK_MS = 1000;
  /** С лежаком засыпать уходит в него чаще, чем куда-то ещё. */
  const BED_SLEEP = 0.8;
  const NO_MASK: number[] = Array(SIZE).fill(0);

  /** Крайние столбцы «з-з-з»: из-за края экрана выглядывают только они, а не пустое окно. */
  const [Z_LEFT, Z_RIGHT] = ANIMS[0].zzz.frames.reduce(
    ([lo, hi], f) => {
      for (const row of f) for (let x = 0; x < SIZE; x++) if (row[x] !== '.') [lo, hi] = [Math.min(lo, x), Math.max(hi, x)];
      return [lo, hi];
    },
    [SIZE, -1],
  );

  /** Ответ команды `senses`; здесь только то, что уже нужно. */
  interface Senses {
    idle: boolean;
    typing: boolean;
    session_secs: number;
    active_today_secs: number;
    /** Только в Windows: почему сейчас лучше не мешать; 'no' — можно. */
    quiet?: string;
    /** Только в Windows: идёт ли видео (media.rs). */
    media?: { watching: boolean; title: string; loud: boolean; foreground_media?: boolean };
    /** Программа в активном окне (имя, не заголовок): месть выбирает, мстить ли в её окно. */
    app?: string | null;
    /** Только в Windows: идёт созвон — занят микрофон или камера, или Zoom показывает экран. Месть тоже молчит. */
    call?: boolean;
    /** Только в Windows: ноутбук работает от батареи. */
    battery?: boolean;
    /** Нажатия и путь мыши с запуска программы — для статистики и достижений. */
    input?: tally.Input;
    /** Активное окно — игра (news/releases.rs): про её патчи — потом, в паузу. */
    game?: boolean;
  }

  /** Файлы в папке, выбранной на первом запуске; до открытия — память, чтобы не ловить null. */
  let store: Store = memoryStore();
  let settings = defaults();
  const isPenny = () => settings.pet === 'penny';
  const bowlOn = () => !isPenny() || settings.pennyBowl;
  const bowlWorld = (w: roam.World) => isPenny() ? edgeWorld(w) : w;
  const nameOf = (s: Settings) => s.pet === 'penny' ? t('Пенни', 'Penny') : s.name;
  let stash = penny.readStash(null);
  let callCount = 0;
  let lastCalled = 0;
  let walkSince = 0;
  let chaseLook = false;
  let fastWalk = false;
  let nextPaper = Infinity;
  let nextDrink = Infinity;
  let nextNibble = Infinity;
  let idleLookAt = 0;
  let idleLookUntil = 0;
  let sceneRequest: { kind: penny.SceneKind; forced: boolean; expires: number; status?: penny.SceneStatus } | null = null;
  let scene: {
    kind: penny.SceneKind;
    expires: number;
    goal: roam.Goal & { y: number };
    facing: 1 | -1;
    started: number | null;
    delivery?: boolean;
    forced: boolean;
    roll?: { from: number; at: number };
  } | null = null;
  let pennyHome: ReturnType<typeof penny.home> = null;
  let decorPlaces: penny.DecorPlaces = {};
  const decorFalling = new Set<penny.Decor>();
  type PropLabel = 'penny-bottle' | 'penny-house' | 'penny-hammock' | 'penny-prop';
  const propLabels: PropLabel[] = ['penny-house', 'penny-bottle', 'penny-hammock', 'penny-prop'];
  const propValues = new Map<PropLabel, string>();
  let propsRequested = false;
  let propsOpening: Promise<void> | null = null;
  let devStation: penny.Decor | null = null;
  let switchPending: Settings | null = null;
  let switching = false;

  /** Где кошку оставили. Без места — появится у правого края, как в первый раз. */
  function loadSpot(): roam.Spot | null {
    try {
      const s = JSON.parse(store.get('spot') ?? 'null');
      if (!Number.isFinite(s?.x) || !Number.isFinite(s?.y)) return null;
      return { x: s.x, y: s.y, exit: s.exit === 1 || s.exit === -1 ? s.exit : 0 };
    } catch {
      return null;
    }
  }

  /** Где человек поставил миску, лежак или лоток. Без места — по углам основного монитора. */
  function loadPlace(key: 'bowl' | 'bed' | 'litter'): roam.Place | null {
    try {
      const p = JSON.parse(store.get(key) ?? 'null');
      return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { x: p.x, y: p.y } : null;
    } catch {
      return null;
    }
  }

  /** Галочка «Кормушка»: из файла настроек, ПКМ-меню кошки или окна настроек. */
  let feederOn = false;
  /** Галочка «Лежак» — оттуда же. */
  let bedOn = false;
  /** Галочка «Лоток» — оттуда же. */
  let litterOn = false;
  let bowlPlace: roam.Place | null = null;
  let bedPlace: roam.Place | null = null;
  let litterPlace: roam.Place | null = null;
  /** Миска или лежак упали: окно вещи покажет падение, а не прыгнет на место. */
  let bowlFall = false;
  let bedFall = false;
  let litterFall = false;
  /** Этот сон — в лежаке: пока спит, идёт к нему, куда бы его ни унесли. */
  let bedBound = false;
  /** Окно настроек переносит папку данных: до перезапуска ничего не пишем, иначе запись уйдёт мимо переезда. */
  let frozen = false;
  let belly: Belly = fresh();
  let nap: sleepy.Sleep = sleepy.fresh();
  /** Помодоро: фокус, потягушки, перерыв (pomodoro.ts); null — не идёт. Живёт только в памяти. */
  let focus: pomodoro.Pomodoro | null = null;
  /** Копится за всю жизнь программы (lib/stats); питомец сбежал — цифры остаются. */
  let stats = tally.fresh(Date.now());
  /** Срез сегодняшнего дня и записи дневника (lib/diary); null — хранилище ещё не открыто. */
  let today: diary.Day | null = null;
  let pages: diary.Facts[] = [];
  /** Достижения и наряд за них (lib/awards): полученное не отнимается. */
  let prize = awards.fresh();
  /** Итоги ввода на прошлом опросе: в статистику идёт разница. null — ещё не опрашивали. */
  let lastInput: tally.Input | null = null;
  /** Память загружена: до этого ввод не копим, иначе загрузка затрёт насчитанное. */
  let loaded = false;
  /** Покормили, а кошка не у миски: сначала дойдёт, потом ест. Корм тем временем лежит в миске. */
  let mealPending = false;
  let lastBowl = '';
  let lastBed = '';
  let lastLitter = '';
  /** ЛКМ зажата на кошке: потянут — понесут, отпустят на месте — погладили. */
  let holding = false;
  /** Несут за шкирку: окно двигает Rust, мир кошку не трогает. */
  let carried = false;
  /** Разговорчивость из настроек и что кошка уже наговорила. */
  let chatterLevel: Chatter = 'sometimes';
  /** Окрас: палитра кадра (coat.ts) и характер (breed.ts). Серая — все черты 1, как было всегда. */
  let breed: Breed = 'tabby';
  let coat = palette(breed);
  const pennyTraits = { sleepy: 0.9, talky: 1, playful: 1.25, touchy: 0.7 };
  const trait = () => isPenny() ? pennyTraits : traits(breed);
  let talk: chatter.Talk = chatter.fresh(Date.now(), chatterLevel, Math.random);
  /** О чём рассказывать факты; пусто — фактов нет. */
  let topics: Topic[] = [];
  /** Имя из настроек: в облачках и шапке меню. */
  let petName = '';
  /** Факты «В этот день» по темам — вперёд встроенных; пусто, пока Википедия не ответила. */
  let wikiFacts: Partial<Record<Topic, string[]>> = {};
  /** За какой день wikiFacts; другой — пора спросить снова. */
  let wikiDay = '';
  /** Раньше этого не спрашиваем: идёт запрос или сети не было — ждём, а не долбим. */
  let wikiNext = 0;
  /**
   * Одна новость про запас, пока её не скажут: news_pick помечает выданное показанным, поэтому
   * берём по одной, а не пачкой. Идёт первой среди фактов своей темы.
   * С `link` — это не новость, а вышедшее у своего (lib/releases.ts): патч игры или серия.
   */
  type HeldNews = { topic: Topic; text: string; date: number; source: string; link?: string; rssLink?: string };
  let held: HeldNews | null = null;
  /** На облачке сейчас новость — под ней лайк/диз; голос пойдёт ей. С `link` — «Глянем» откроет ссылку. */
  let voteFor: { topic: Topic; source: string; link?: string } | null = null;
  /** Включены «Новости любимых игр» или «Новые серии аниме». */
  let releasesOn = false;
  /** Раньше этого за новостью не ходим: запрос в пути или новостей не было. */
  let newsNext = 0;
  /** Облачко висит до этих пор; 0 — молчит. */
  let speakingUntil = 0;
  /** Облачко вызвано из трея dev-сборки: висит, даже если кошке не до разговоров. */
  let forced = false;
  /** Последний ответ `senses`; null — Rust ещё не ответил. */
  let senses: Senses | null = null;
  /** Прятки на созвоне: прячется сразу, выходит через calls.RETURN_MS тишины. */
  let hide: calls.Hide = calls.fresh();
  /** Макушка кошки над серединой силуэта, физ. px: сюда облачко ставит хвостик. */
  let head: { x: number; top: number } | null = null;

  let canvas: HTMLCanvasElement;
  type PennyPose = keyof typeof PENNY_EXTRA_ANIMS;
  let anim: AnimName | PennyPose | null = 'sit';
  let frame: Frame = [];
  let frameBowlLeft: number | null = null;
  const pennyPalette = { ...PENNY_PALETTE, ...PENNY_DISH_COLORS };
  let tick = 0;
  let pettedUntil = 0;
  let humanIdle = false;
  /** «Кино вместе»: сеанс, вердикт отзывов о нём и галочка «Подтягивать отзывы». */
  let film: movie.Movie = movie.fresh();
  let filmTitle = '';
  let filmVerdict: Verdict = 'unknown';
  let reviewsOn = false;
  /** Версия, до которой можно обновиться (update.rs), или null. */
  let updateTo: string | null = null;
  /** Вердикты по названию: один фильм — один запрос за жизнь программы (Rust ещё и кэширует на диске). */
  const verdicts = new Map<string, Verdict>();
  /** За краем она спит от скуки на фильме, а не в обиде: громкая сцена может её позвать. */
  let filmNap = false;
  /** Монитор фильма на этот сеанс (movie.screen); null — сеанса нет или место ещё не выбрано. */
  let filmScreen: number | null = null;
  /** Выглянула на громкой сцене: дойдёт до края экрана — спросит, что пропустила. */
  let peekPending = false;
  let lastFilm = Date.now();
  let seenHuman = false;
  /** До этих пор позирует для снимка экрана. */
  let poseUntil = 0;
  /** До этих пор хрумкает содержимым корзины. */
  let crunchUntil = 0;
  /** До этих пор празднует у тортика. */
  let cakeUntil = 0;
  let festivities = celebrations.fresh();
  let invitation: celebrations.Invitation | null = null;
  let fireworksAt = 0;
  let cardsRequested: string | null = null;
  /** Рост (growth.ts): стадия, которую человек видел, и открыт ли выбор формы; форма — из настроек. */
  let growth = growing.fresh();
  let form: Form = 'adult';
  /** Момент роста: когда начался (0 — нет), какой, по каким стадиям и сказала ли уже. */
  let growAt = 0;
  let growKind: growing.Moment = 'grow';
  let growPath: growing.Stage[] = [];
  let growSaid = false;
  /** «Муху съела» (fly.ts): когда началась сценка (0 — нет), когда была прошлая, о какой стадии уже сказала. */
  let flyAt = 0;
  let lastFly = 0;
  let flySaid: fly.Stage | '' = '';
  /** Когда муху ждали в прошлый раз: между проверками — подходящее время для fly.due. */
  let flyCheck = Date.now();
  /** «Босс идёт» (Ctrl+Alt+H или трей): окна спрятаны Rust'ом, кошка молчит и не затевает игр. */
  let bossed = false;
  let gameWindow = false;
  let gameHidden = false;
  let spriteScale = 100;

  const fullscreen = () => !!world?.activeFullscreen || senses?.quiet === 'exclusive_fullscreen'
    || (senses?.quiet === 'fullscreen' && !!senses.game);

  function syncGameVisibility() {
    const hidden = senses?.quiet === 'exclusive_fullscreen'
      || (fullscreen() && !gameWindow && (!!senses?.game || !senses?.media?.foreground_media));
    if (hidden === gameHidden) return;
    gameHidden = hidden;
    invoke('set_game_hidden', { hidden }).catch(console.error);
    if (hidden) {
      if (speakingUntil) hush();
      invoke('close_menu').catch(console.error);
    }
    if (loaded) render();
  }

  function applyScale(percent: number, force = false) {
    if (!force && percent === spriteScale) return;
    spriteScale = percent;
    invoke('set_sprite_scale', { percent }).then(() => {
      if (percent !== spriteScale) return;
      lastPlace = '';
      if (world) {
        for (const m of world.monitors) m.spriteScale = spriteScale / 100;
        resettle();
      }
      if (loaded) render();
    }).catch(console.error);
  }
  /** Когда заблокировали экран (Win+L); 0 — не заблокирован. */
  let lockedAt = 0;
  /** До этих пор простой после разблокировки не считается «отошёл». */
  let graceUntil = 0;
  let rest: AnimName = 'sit';
  let restUntil = 0;
  /** Поза сна выбирается при засыпании и держится до пробуждения. */
  let sleepPose: AnimName | null = null;
  let groomUntil = 0;
  let eatUntil = 0;
  /** Мониторы и окна-насесты; null — Rust их не дал (не Windows или ошибка), кошка стоит, где поставили. */
  let world: roam.World | null = null;
  /** Когда курсор последний раз был на мониторе (roam.monitorKey → Date.now()): на погасший кошка не ходит. */
  const seen: Record<string, number> = {};
  let pet: roam.Pet | null = null;
  let edgeRun: EdgeRun | null = null;
  let windowRun: WindowRun | null = null;
  let edgeTurn: 0 | 1 | 2 | 3 = 0;
  /** Лазерная точка, физ. px рабочего стола; null — лазер выключен. */
  let dot: roam.Dot | null = null;
  /** Когда точка зажглась; охота — только через DOT_NOTICE_MS. */
  let dotSince = 0;
  /** На прошлом шаге охотилась: бросила — снять охоту один раз. */
  let hunted = false;
  /** Врезалась — до этих пор ошалело стоит со звёздочками. */
  let bonkUntil = 0;
  /** Галочка «Охотник» и где бегает мышь. */
  let hunterOn = false;
  let hunterArea: HunterArea = 'taskbar';
  /** Погоня за мышью; null — мыши нет. */
  let hunt: mouse.Chase | null = null;
  /** Когда пустить следующую мышь; кошка занята — мышь подождёт, пока освободится. */
  let nextHunt = 0;
  /** Мышь вызвана из трея dev-сборки: выбегает, как только кошка дома и не спит, — без ожидания безделья. */
  let huntNow = false;
  /** Галочка «Клубок»; игра с ним (null — нет); когда вынести следующий; вызван из трея dev-сборки. */
  let yarnOn = false;
  let game: yarn.Game | null = null;
  let nextYarn = 0;
  let yarnNow = false;
  /** Режим из настроек: месть — только в «Шалостях». */
  let mode = 'calm';
  /** Обида и перезарядка мести (revenge.ts); сама месть (null — нет); лужа на экране; месть из трея dev-сборки. */
  let grudge = revenge.fresh();
  let payback: revenge.Mission | null = null;
  let puddle: revenge.Puddle | null = null;
  let revengeNow = false;
  let cursorRun: { route: pennyCursor.Run; until: number; forced: boolean } | null = null;
  let cursorApproach: { monitor: string; until: number; forced: boolean; payback: boolean; at: roam.World['cursor']; reading: boolean } | null = null;
  let cursorFarAt = 0;
  let cursorPending = false;
  let cursorRetryAt = 0;
  let nextCursor = Infinity;
  let cursorDevUntil = 0;
  /** Лоток (litter.ts): что в нём; поход (null — нет); когда следующий; поход из трея dev-сборки. */
  let box = litter.freshBox();
  let potty: litter.Visit | null = null;
  let nextPotty = 0;
  let pottyNow = false;
  /** Подарок на 100 дней (gift.ts): дарила ли и где лежит; сценка (null — нет); упал; подарок из трея dev-сборки. */
  let present = gift.fresh();
  let giving: gift.Visit | null = null;
  let giftFall = false;
  let giftNow = false;
  let lastGift = '';
  /** Когда снова гордо пройтись у трофея (gift.nextProud): редко, раз в несколько часов. */
  let nextProud = gift.nextProud(Date.now(), Math.random());
  /** Самая важная программа дня по трекеру: спрашиваем, только пока кошка в обиде. */
  let topApp: string | null = null;
  let lastPuddle = '';
  /** Верхние кромки рамок внутри окон — полки для мыши на весь экран. */
  let shelves: roam.Ledge[] = [];
  let lastShelves = 0;
  let lastMouse = '';
  let lickUntil = 0;
  /** Вернулась из-за края — умывается, когда дойдёт до места. */
  let groomOnArrival = false;
  let surveying = false;
  let lastStep = Date.now();
  let lastMove = Date.now();
  let lastWorld = 0;
  let lastSave = 0;
  let irisStatus: 'none' | 'pending' | 'opened' = 'none';
  let irisOpening = false;
  let irisHasPhoto = false;
  let irisOfferPending = false;
  let irisReveal: { started: number; frames: Frame[] } | null = null;
  let irisRendered: Frame | null = null;
  let lastMask = '';
  let lastPlace = '';
  let timer: ReturnType<typeof setTimeout>;

  /** Сутки сменились: вчерашний срез — запись в дневник, новый день — с текущей статистики. */
  function turnPage(now: number) {
    const key = chatter.dayKey(new Date(now));
    if (!today || today.key === key) return;
    const done = diary.facts(today, stats);
    if (diary.worth(done)) pages = diary.push(pages, done);
    today = diary.begin(key, stats);
    persist(now);
  }

  function persist(now: number) {
    if (frozen) return;
    lastSave = now;
    store.set('belly', save(belly));
    store.set('sleep', sleepy.save(nap));
    store.set('stats', tally.save(stats));
    if (today) store.set('day', diary.save(today));
    store.set('diary', diary.saveList(pages));
    store.set('awards', awards.save(prize));
    store.set('revenge', revenge.save(grudge));
    store.set('growth', growing.save(growth));
    if (!isPenny()) store.set('celebrations', celebrations.save(festivities));
    store.set('talk', chatter.save(talk));
    if (pet) store.set('spot', JSON.stringify(roam.spotOf(pet)));
    // окно-опору не храним: после перезапуска у окон другие hwnd — вещь найдёт рамку по точке
    if (bowlPlace) store.set('bowl', JSON.stringify({ x: Math.round(bowlPlace.x), y: Math.round(bowlPlace.y) }));
    if (bedPlace) store.set('bed', JSON.stringify({ x: Math.round(bedPlace.x), y: Math.round(bedPlace.y) }));
    // у лотка рядом с местом — что в нём; места нет (стоит по умолчанию) — только содержимое
    store.set('litter', JSON.stringify({ ...(litterPlace && { x: Math.round(litterPlace.x), y: Math.round(litterPlace.y) }), ...box }));
    store.set('gift', gift.save(present));
    if (isPenny()) {
      store.set('stash', JSON.stringify(stash));
      if (Object.keys(decorPlaces).length) {
        const positions = Object.fromEntries(Object.entries(decorPlaces).map(([kind, at]) =>
          [kind, { x: Math.round(at.x), y: Math.round(at.y) }],
        ));
        store.set('decor', JSON.stringify(positions));
      }
    }
  }

  /** Где стоит вещь — в координаты окна для place_pet; мира нет — null, окно стоит, где стояло. */
  function windowAt(t: roam.Thing | null): { x: number | null; bottom: number | null } {
    return t ? { x: Math.round(t.x), bottom: Math.round(t.y) } : { x: null, bottom: null };
  }

  /** Вещь упала, а не уехала с окном: опустилась и стоит уже не на своём окне. */
  const fell = (was: roam.Place, now: roam.Thing): boolean =>
    now.y > was.y + 1 && !(was.hwnd != null && was.hwnd === now.hwnd);

  /** Мир сменился: вещи на рамках едут за окнами, а без окна под собой падают ниже. */
  function resettle() {
    if (!world) return;
    const bowl = bowlPlace && roam.bowlAt(bowlWorld(world), bowlPlace);
    if (bowlPlace && bowl) [bowlFall, bowlPlace] = [bowlFall || fell(bowlPlace, bowl), bowl];
    const bed = bedPlace && roam.bedAt(world, bedPlace);
    if (bedPlace && bed) [bedFall, bedPlace] = [bedFall || fell(bedPlace, bed), bed];
    const tray = litterPlace && roam.litterAt(world, litterPlace);
    if (litterPlace && tray) [litterFall, litterPlace] = [litterFall || fell(litterPlace, tray), tray];
    // спрятанный трофей стоит, где был: найдёт опору, когда его покажут
    const prey = present.place && gift.shown(present) ? roam.giftAt(world, present.place) : null;
    if (present.place && prey) [giftFall, present] = [giftFall || fell(present.place, prey), gift.moved(present, prey)];
    refreshPennyHome();
  }

  function refreshPennyHome() {
    pennyHome = world && isPenny() ? penny.home(edgeWorld(world), decorPlaces) : null;
    if (!pennyHome) return;
    for (const kind of penny.DECOR) {
      const was = decorPlaces[kind];
      if (!was) continue;
      const place = pennyHome[kind];
      if (fell(was, place)) decorFalling.add(kind);
      decorPlaces[kind] = place;
    }
  }

  function dropPennyDecor(kind: penny.Decor, x: number, bottom: number) {
    if (!world || !isPenny() || switching || !penny.DECOR.includes(kind)) return;
    const place = roam.bedAt(world, { x, y: bottom });
    if (place) {
      decorPlaces[kind] = place;
      decorFalling.add(kind);
      refreshPennyHome();
      persist(Date.now());
    }
    propValues.delete(`penny-${kind}`);
    render();
  }

  function grabPennyDecor(kind: penny.Decor) {
    if (!isPenny() || switching || !penny.DECOR.includes(kind)) return;
    const now = Date.now();
    if (scene && stationOf(scene.kind) === kind) {
      if (scene.forced) reportScene(scene.kind, 'interrupted');
      stopPennyScene();
    }
    if (kind !== 'bottle' && pennyHome && sleepy.mood(nap) === 'asleep' && atGoal(pennyHome[kind])) disturb(now);
    render();
  }

  /**
   * Окно миски рисует корм: запас кормушки (виден и при выключенной) и насыпанное, пока кошка идёт есть.
   * И встаёт, куда его поставили: место считаем здесь, тут же, где кошка к нему ходит.
   */
  function tellBowl() {
    if (!canvas) return;
    const on = bowlOn();
    const penny = isPenny();
    const portions = belly.feeder + (mealPending || penny && Date.now() < eatUntil ? 1 : 0);
    const at = windowAt(world && roam.bowlAt(bowlWorld(world), bowlPlace));
    const fall = bowlFall;
    bowlFall = false;
    const key = `${penny} ${on} ${portions} ${at.x} ${at.bottom}`;
    if (key === lastBowl) return;
    lastBowl = key;
    emitTo('bowl', 'bowl', { on, penny, portions, ...at, fall }).catch(console.error);
  }

  /** Окно лежака: выключен — пустое и сквозное; включён — там, где поставили. */
  function tellBed() {
    const at = windowAt(world && roam.bedAt(world, bedPlace));
    const fall = bedFall;
    bedFall = false;
    const key = `${bedOn} ${at.x} ${at.bottom}`;
    if (key === lastBed) return;
    lastBed = key;
    emitTo('bed', 'bed', { on: bedOn, ...at, fall }).catch(console.error);
  }

  /** Окно лотка: как у лежака, и ещё что в нём — комочки и возраст наполнителя. */
  function tellLitter() {
    const at = windowAt(world && roam.litterAt(world, litterPlace));
    const fall = litterFall;
    litterFall = false;
    const wear = litter.wear(box);
    const key = `${litterOn} ${at.x} ${at.bottom} ${box.clumps} ${wear}`;
    if (key === lastLitter) return;
    lastLitter = key;
    emitTo('litter', 'litter', { on: litterOn, ...at, fall, clumps: box.clumps, wear }).catch(console.error);
  }

  /** Окно подарка: лежит — там, где положила или куда перетащили; принят — трофей; нет или спрятан — пустое и сквозное. */
  function tellGift() {
    const on = gift.shown(present);
    const at = windowAt(world && on ? roam.giftAt(world, present.place) : null);
    const fall = giftFall;
    giftFall = false;
    const kept = present.state === 'kept';
    const key = `${on} ${at.x} ${at.bottom} ${kept}`;
    if (key === lastGift) return;
    lastGift = key;
    emitTo('gift', 'gift', { on, ...at, fall, kept }).catch(console.error);
  }

  /** Миску, лежак, лоток или подарок перетащили и бросили: падает на ближайшую рамку окна под собой или на пол. */
  function putDown(thing: 'bowl' | 'bed' | 'litter' | 'gift', x: number, bottom: number) {
    const settle = thing === 'bowl' ? roam.bowlAt : thing === 'bed' ? roam.bedAt : thing === 'litter' ? roam.litterAt : roam.giftAt;
    const place = world && settle(thing === 'bowl' ? bowlWorld(world) : world, { x, y: bottom });
    if (place) {
      // окно вещи осталось там, где отпустили: оттуда и падает
      if (thing === 'bowl') [bowlPlace, bowlFall] = [place, true];
      else if (thing === 'bed') [bedPlace, bedFall] = [place, true];
      else if (thing === 'litter') [litterPlace, litterFall] = [place, true];
      else [present, giftFall] = [gift.moved(present, place), true];
      persist(Date.now());
    }
    // бросили туда же, откуда взяли, — ключ не сменился, а окно надо вернуть на опору
    lastBowl = lastBed = lastLitter = lastGift = '';
    render();
  }

  /** Мира нет (не Windows, экран блокировки) — миска нарисована в кадре кошки, идти никуда не надо. */
  const atBowl = (): boolean => bowlOn() && (!pet || !world || roam.atBowl(pet, bowlWorld(world), bowlPlace));

  /** К миске; у миски — мордой к ней, она справа. */
  function toBowl() {
    if (!bowlOn() || !pet || !world || pet.move === 'out' || away() || pet.hunt || busy()) return;
    const b = roam.bowlSpot(bowlWorld(world), bowlPlace);
    if (!b) return;
    if (roam.atBowl(pet, bowlWorld(world), bowlPlace)) pet = { ...pet, facing: -1 };
    else if (pet.goal?.surface !== b.surface || pet.goal.x !== b.x) pet = roam.goTo(pet, world, b);
  }

  /** Еда в миске: у миски — ест сразу, иначе сначала идёт к ней. */
  function serve(now: number) {
    if (atBowl()) {
      toBowl();
      meal(now);
    } else {
      mealPending = true;
      toBowl();
    }
  }

  /**
   * Клик по миске — в окне кошки (поза hungry) или в отдельном окне миски. ПКМ забирает порцию из запаса.
   * С кормушкой ЛКМ досыпает порцию (кошка съест её сама, когда проголодается), без неё — кормит сейчас,
   * и сытой кошке не насыпают.
   */
  function bowlClick(button: number, now: number) {
    if (!bowlOn() || frozen) return;
    if (button === 2) {
      belly = takeOut(belly);
    } else if (feederOn) {
      belly = refill(belly);
      stats.fed++;
    } else {
      if (mealPending) return;
      const fed = feedBowl(belly);
      if (fed === belly) return;
      belly = fed;
      stats.fed++;
      serve(now);
    }
    persist(now);
    render();
  }

  function pick(options: [AnimName, number][]): AnimName {
    let r = Math.random() * options.reduce((sum, [, w]) => sum + w, 0);
    for (const [name, w] of options) if ((r -= w) < 0) return name;
    return options[0][0];
  }

  /** Поела — потом умывается. */
  function meal(now: number) {
    eatUntil = now + EAT_MS;
    groomUntil = eatUntil + GROOM_MS;
  }

  /** Кошке нечего делать на экране: ушла за едой, сбежала, досыпает в обиде или у человека созвон. */
  function away(): boolean {
    return belly.gone || belly.away > 0 || sleepy.mood(nap) === 'away' || onCall();
  }

  /**
   * У человека созвон: кошка за краем, молчит, не играет и не мстит — чтобы не спалить его на
   * демонстрации экрана. Сон и голод идут своим чередом: спящая уходит и досыпает там же.
   */
  function onCall(): boolean {
    return calls.onCall(hide);
  }

  /** Вернулась из-за края — выспавшейся или сытой, всё равно сначала умывается. */
  function comeBack(now: number) {
    // поела или простила, а созвон ещё идёт — выйдет, когда кончится (live: !away())
    if (onCall()) return;
    if (pet && world) {
      pet = roam.enter(pet, world);
      groomOnArrival = true;
    } else groomUntil = now + GROOM_MS;
  }

  /**
   * Идёт видео: сеанс засчитан или ещё копится (movie.START_MS). Уже в эти первые секунды не бродит
   * и не играет — иначе после перезапуска успевала уйти на другой монитор и шла обратно.
   */
  function filming(): boolean {
    return film.active || !!senses?.media?.watching;
  }

  /** Перебраться на другое место: посидеть у края пола или на окне, поспать — лучше на окне, а есть лежак — в нём. */
  function wander(kind: 'rest' | 'sleep') {
    if (!pet || !world || pet.move === 'out' || away() || pet.hunt || filming() || busy()) return;
    const lived = roam.lived(world, seen, Date.now());
    if (kind === 'rest' && isPenny() && pet.move === 'still' && !dot && !onTimer() &&
      !bossed && !gameHidden && !fullscreen() && !speakingUntil && !strayed()) {
      const climb = !pet.hwnd && Math.random() < 0.5 ? startWindowRun(world, pet) : null;
      if (climb) {
        windowRun = climb;
        pet = { ...pet, move: 'walk', goal: null };
        return;
      }
      edgeRun = startEdgeRun(world, pet, Math.random() < 0.5 ? 1 : -1);
      if (edgeRun) {
        pet = { ...pet, move: 'walk', goal: null };
        return;
      }
    }
    if (kind === 'sleep' && isPenny()) restInHammock = settings.pennyHammock && Math.random() < 0.35;
    const bed = kind === 'sleep' && Math.random() < BED_SLEEP ? sleepPlace() : null;
    bedBound = bed !== null;
    if (kind === 'sleep' && isPenny() && pet.hwnd !== null && pet.move === 'still' && !bed) return;
    const spot = bed ? { surface: bed.surface, x: bed.x } : roam.pickSpot(isPenny() ? edgeWorld(world) : world, pet, kind, Math.random, lived);
    pet = roam.goTo(pet, world, spot);
  }

  /** Сидит на мониторе, куда человек давно не смотрел: скорее всего, он выключен. */
  function strayed(): boolean {
    if (!pet || !world) return false;
    const m = roam.monitorOf(world, pet);
    return !!m && !roam.lived(world, seen, Date.now()).includes(world.monitors.indexOf(m));
  }

  /** Смотрит кино: идёт в угол у края монитора с фильмом; уже там — сидит. */
  function toSeat() {
    if (!pet || !world || pet.move === 'out' || pet.hunt || bedBound) return;
    filmScreen = movie.screen(world, pet, filmScreen);
    const g = movie.seat(world, pet, filmScreen);
    if (movie.seated(pet, g)) return;
    if (pet.goal?.surface !== g.surface || pet.goal.x !== g.x) pet = roam.goTo(pet, world, g);
  }

  /**
   * Фильм по сигналу из Rust: сеанс начался — молчит и садится в угол; заскучала — уходит спать
   * за край; громкая сцена, пока она там от скуки, — выглядывает. Название уходит в сеть
   * только с галочкой «Подтягивать отзывы».
   */
  function watch(now: number, s: Senses) {
    const media = s.media;
    const dt = now - lastFilm;
    lastFilm = now;
    const title = media?.watching ? media.title : filmTitle;
    if (title !== filmTitle) {
      filmTitle = title;
      filmVerdict = 'unknown';
      if (film.active) askReviews(title);
    }
    const [next, event] = movie.step(film, dt, !!media?.watching, filmVerdict, Math.random);
    film = next;
    if (event === 'start') {
      stats.films++;
      if (speakingUntil) hush();
      askReviews(filmTitle);
    }
    if (event === 'doze' && sleepy.mood(nap) === 'awake' && !carried) {
      nap = sleepy.bored(nap);
      filmNap = true;
      persist(now);
    }
    if (event === 'end') {
      peekPending = false;
      filmScreen = null;
    }
    // уснула до фильма или в первые секунды сеанса — кино её будит, без обид; нудное — пусть спит.
    // На таймере фокуса — спит при любом кино
    if (film.active && filmVerdict !== 'dull' && sleepy.mood(nap) === 'asleep' && !carried && !pomodoro.focusing(focus)) {
      nap = sleepy.stir(nap);
      sleepPose = null;
      persist(now);
    }
    // зовёт только ушедшую за край: по пути туда громкая сцена её не разворачивает
    if (film.active && media?.loud && filmNap && sleepy.mood(nap) === 'away' && pet?.move === 'out') {
      nap = sleepy.call(nap);
      film = movie.awake(film);
      filmNap = false;
      peekPending = true;
      persist(now);
    }
  }

  /** Скучный ли фильм: только с галочкой отзывов и известным названием; ответ кэшируется. */
  function askReviews(title: string) {
    if (!reviewsOn || !title) return;
    const known = verdicts.get(title);
    if (known) return void (filmVerdict = known);
    invoke<Film | null>('film_reviews', { title })
      .then((f) => {
        const v = verdict(f);
        verdicts.set(title, v);
        if (filmTitle === title) filmVerdict = v;
      })
      .catch((e) => console.warn(e));
  }

  /**
   * Уснула с мыслью о лежаке: лежак сдвинули, окно под ним уехало или пропало — идёт к нему заново,
   * а не засыпает там, где цель потерялась. Лежак выключили — спит, где стоит.
   */
  function toBed() {
    if (!pet || !world || pet.move === 'out' || away() || pet.hunt || busy()) return;
    const b = sleepPlace();
    if (!b) return void (bedBound = false);
    if (atGoal(b)) return;
    if (pet.goal?.surface !== b.surface || pet.goal.x !== b.x) pet = roam.goTo(pet, world, { surface: b.surface, x: b.x });
  }

  /**
   * Побудка кликом или тряской курсора. Бодрую не касается — тогда false, и клик просто гладит.
   * Выспавшаяся проснулась и умывается; не доспавшая вялая, злая, а на третий раз уходит за край.
   */
  function disturb(now: number): boolean {
    // на таймере фокуса не будят ни клик, ни тряска, ни руки — и обид за это нет
    if (pomodoro.focusing(focus)) return false;
    const [next, result] = sleepy.poke(nap);
    if (!result) return false;
    nap = next;
    sleepPose = null;
    // не доспавшая может затаить обиду (revenge.ts: шанс зависит от того, как разбудили)
    if (!isPenny() || settings.pennyCursor) grudge = revenge.provoke(grudge, result, now, Math.random, grudgeMode(), trait().touchy);
    stats.woken++;
    if (result === 'wake') groomUntil = now + GROOM_MS;
    // 'leave' — за край она уйдёт сама: это заметит live()
    persist(now);
    return true;
  }

  /** Во сколько раз быстрее копится усталость. */
  /** Во сколько раз быстрее устаёт: от батареи и в «не свои» по хронотипу часы. */
  function tired(): number {
    return (senses?.battery ? BATTERY_TIRED : 1) * chrono.tired(stats.hours, new Date().getHours());
  }

  /** Голод и сон живут по времени работы программы; их события превращаются в позы. */
  function live(now: number) {
    const dt = now - lastStep;
    lastStep = now;
    const [next, event] = step(belly, bowlOn() ? dt : 0);
    belly = isPenny() ? { ...next, sinceMeal: Math.min(next.sinceMeal, HUNGRY_AFTER_MS), sinceHuman: 0, gone: false, away: 0 } : next;
    if (event === 'gone') stats.runaways++;
    stats = tally.tick(stats, dt, !away(), film.active, humanIdle ? -1 : new Date(now).getHours());
    if (today) today = diary.tick(today, dt, { app: senses?.app, human: !humanIdle, asleep: nap.asleep });
    turnPage(now);
    // кормушка сработала посреди фокуса — поест на перерыве, а пока спит
    if (event === 'eat' && pomodoro.focusing(focus)) mealPending = true;
    else if (event === 'eat') serve(now);
    // поела где-то там
    if (event === 'return') comeBack(now);

    // пока смотрит кино, сама не устаёт: когда уснуть на фильме, решает movie.ts. Видео уже
    // играет, но сеанс ещё не засчитан (START_MS) — тоже: иначе успеет уйти спать на лежак
    const watching = filming() && sleepy.mood(nap) === 'awake';
    // на таймере фокуса засыпает, как только освободится, и спит до конца (pomodoro.ts); ушедшая
    // за край досыпает по своим часам и, вернувшись, засыпает уже на таймере
    const timed = pomodoro.focusing(focus) && sleepy.mood(nap) !== 'away';
    if (timed && !carried && !busy() && !mouse.owns(hunt) && !yarn.owns(game) && now >= eatUntil) nap = pomodoro.lull(nap);
    // фокус кончился, «Перерыв!» ещё не сказан — не засыпает, ждёт облачка (pomodoro.awaiting)
    const waiting = pomodoro.awaiting(focus) && sleepy.mood(nap) === 'awake';
    const [rested, mood] = watching || waiting ? [nap, null] : timed ? [pomodoro.doze(nap, dt), null] : sleepy.step(nap, dt, humanIdle, tired(), trait().sleepy);
    nap = rested;
    if (mood === 'sleep') {
      stats.naps++;
      sleepPose = pick(SLEEPS);
      wander('sleep');
    }
    if (mood === 'doze') sleepPose = pick(DOZES);
    // полный сон — не меньше NAP_MS, по кошачьим меркам долго: проснувшись, умывается
    if (mood === 'wake') groomUntil = now + GROOM_MS;
    if (mood === 'return') {
      comeBack(now);
      // выспалась за краем посреди фильма — досматривает
      if (filmNap) film = movie.awake(film);
      filmNap = false;
    }

    // фокус кончился — просыпается выспавшейся и потягивается; облачко «Перерыв!» — в breakTime()
    const [clock, ring] = pomodoro.step(focus, now);
    focus = clock;
    if (ring === 'done') {
      if (sleepy.mood(nap) === 'asleep') nap = sleepy.stir(nap);
      sleepPose = null;
      stats.focuses++;
      invoke('set_focus', { until: 0 }).catch(console.error);
    }
    // корм из кормушки дождался перерыва: у миски ест сразу, иначе дойдёт сама (move)
    if (ring === 'stretched' && mealPending && atBowl()) {
      mealPending = false;
      meal(now);
    }

    // Уход и возвращение сверяются с голодом и сном каждый кадр, а не только по событиям:
    // так их не потерять ни при запуске, ни при побудке, ни при «Новом котике».
    // несомую мир не двигает: уйти за край или к миске она успеет, когда отпустят
    if (pet && world && !carried && !mouse.owns(hunt) && !yarn.owns(game) && !busy()) {
      if (!away()) {
        if (pet.move === 'out') comeBack(now);
      } else if (pet.move !== 'out' && pet.exit === 0) pet = roam.leave(pet, world);
      // на полосе заголовка только спят: проснулась — слезает
      if (roam.onStrip(pet) && pet.move === 'still' && sleepy.mood(nap) !== 'asleep') wander('rest');
      // голодная и бодрая — идёт к миске; спящую голод не будит
      if (bowlOn() && (isHungry(belly) || mealPending) && sleepy.mood(nap) === 'awake') toBowl();
      // в кино — когда поела и умылась: в пути «eat» не показать, а корм уже съеден
      else if (film.active && sleepy.mood(nap) === 'awake' && !away() && now >= groomUntil) toSeat();
      // разбудили — про лежак забыла до следующего сна
      if (bedBound && sleepy.mood(nap) === 'asleep') toBed();
      else bedBound = false;
    }

    if (event || mood || ring === 'done' || now - lastSave >= SAVE_MS) persist(now);
  }

  /**
   * Охотится, пока светит лазер, — бодрая и дома. Спящую точка не будит, едящую не отвлекает:
   * лазер — игра, а не побудка.
   */
  function hunting(now: number): boolean {
    return (
      dot !== null &&
      now - dotSince >= DOT_NOTICE_MS &&
      !!pet &&
      !!world &&
      pet.move !== 'out' &&
      !away() &&
      sleepy.mood(nap) === 'awake' &&
      now >= eatUntil
    );
  }

  /** Гоняться за мышью можно: охотник включён, кошка дома, бодрая, не ест, не в руках и лазер не светит. */
  function canHunt(now: number): boolean {
    return (
      hunterOn &&
      !onTimer() &&
      !bossed &&
      !!pet &&
      !!world &&
      !carried &&
      !holding &&
      dot === null &&
      !filming() &&
      !away() &&
      sleepy.mood(nap) === 'awake' &&
      now >= eatUntil &&
      !busy()
    );
  }

  /** Играть с клубком можно: как с мышью, только ещё и сытой — голодная идёт к миске, а не играет. */
  function canYarn(now: number): boolean {
    return (
      yarnOn &&
      !onTimer() &&
      !bossed &&
      !!pet &&
      !!world &&
      !carried &&
      !holding &&
      dot === null &&
      !filming() &&
      !away() &&
      sleepy.mood(nap) === 'awake' &&
      now >= eatUntil &&
      (!bowlOn() || !isHungry(belly)) &&
      !mealPending &&
      !busy()
    );
  }

  /**
   * Мстить можно: дома, стоит, ни с кем не играет, не в руках, лазер не светит, не ест и не голодна.
   * Злая или вялая спросонья — тоже: так даже понятнее, за что.
   */
  function canRevenge(now: number): boolean {
    const mood = sleepy.mood(nap);
    return (
      !onTimer() &&
      !!pet &&
      !!world &&
      !carried &&
      !holding &&
      dot === null &&
      !away() &&
      pet.move === 'still' &&
      !pet.hunt &&
      !roam.onStrip(pet) &&
      !hunt &&
      !game &&
      !litter.owns(potty) &&
      !gift.owns(giving) &&
      // кино смотрят вместе: на сеансе не мстит
      !filming() &&
      now >= eatUntil &&
      !isHungry(belly) &&
      !mealPending &&
      (mood === 'awake' || mood === 'angry' || mood === 'groggy')
    );
  }

  /** В лоток можно: включён, дома, бодрая, не ест, не в руках, лазер не светит, без кино, мести и игр. */
  function canPotty(now: number): boolean {
    return (
      litterOn &&
      !onTimer() &&
      !bossed &&
      !!pet &&
      !!world &&
      !carried &&
      !holding &&
      dot === null &&
      !filming() &&
      !away() &&
      sleepy.mood(nap) === 'awake' &&
      now >= eatUntil &&
      !revenge.owns(payback) &&
      !gift.owns(giving) &&
      !hunt &&
      !game
    );
  }

  /**
   * Сценка подарка идёт: дома, бодрая, не ест, не в руках, лазер не светит, без кино, мести, лотка
   * и игр, мешать можно (не «не мешать», не созвон, не босс). Перестало так быть — сценку бросает.
   */
  function canGift(now: number): boolean {
    return (
      !bossed &&
      !!pet &&
      !!world &&
      !carried &&
      !holding &&
      dot === null &&
      !pet.hunt &&
      !filming() &&
      !away() &&
      sleepy.mood(nap) === 'awake' &&
      now >= eatUntil &&
      !revenge.owns(payback) &&
      !litter.owns(potty) &&
      !mouse.owns(hunt) &&
      !yarn.owns(game) &&
      !onTimer() &&
      unbothered()
    );
  }

  /** Подарок дарить пора: раз за жизнь, с GIFT_AT вместе (или из трея), человек не печатает — на паузе или отошёл. */
  function giftTime(now: number): boolean {
    if (!pet || !senses || giving || speakingUntil || flyAt || !(giftNow || gift.due(present, stats.together)) || !canGift(now)) return false;
    if (giftNow) return pet.move !== 'out';
    return idle(now) && !senses.typing && (moment(now, senses).pause || humanIdle);
  }

  /**
   * Гордо пройтись у трофея пора: срок подошёл, трофей на виду, облачка нет, кошка свободна (не спит,
   * не ест, не фокус, мешать можно) и стоит без дела.
   */
  function proudTime(now: number): boolean {
    return now >= nextProud && present.state === 'kept' && gift.shown(present) && !!pet && !speakingUntil && !flyAt && canGift(now) && idle(now);
  }

  /** Убрали подарок, и она уже идёт за ним, уносит или ест: меню подарка ничего не меняет. */
  const taking = (): boolean => gift.owns(giving) && (giving!.phase === 'take' || giving!.phase === 'carry' || giving!.phase === 'eat');

  /** Кошкой правит своё дело — месть, лоток или подарок: к миске, в лежак и играть пойдёт потом. */
  const busy = (): boolean => !!cursorRun || !!cursorApproach || !!scene || revenge.owns(payback) || litter.owns(potty) || gift.owns(giving);
  /** Фокус или потягушки после него: ничего не затевает — ни игр, ни шалостей, ни лотка. */
  const onTimer = (): boolean => !!focus && focus.phase !== 'break';

  /** Можно ли мстить сейчас: «Шалости» (или трей dev-сборки), «не мешать» нет, созвона нет. */
  const gate = (): revenge.Gate => ({ mode: revengeNow ? 'pranks' : mode, quiet: quietNow(), call: senses?.call });
  const grudgeMode = () => isPenny() && settings.pennyCursor ? 'pranks' : mode;
  /** Мешать человеку можно вообще: лужа и начатая месть живут, только пока так. */
  const unbothered = (): boolean => revenge.allowed({ mode: 'pranks', quiet: quietNow(), call: senses?.call });
  /** Почему не мешать: спрятанная от босса кошка тоже не мешает. */
  const quietNow = (): string | undefined => (bossed ? 'boss' : fullscreen() ? 'fullscreen' : senses?.quiet);

  /** Пустить мышь: кошка стоит без дела — не голодна, не умывается, не идёт спать в лежак. */
  function readyToHunt(now: number): boolean {
    return canHunt(now) && idle(now);
  }

  /** Вынести клубок: так же без дела, и мыши нет — у них одно окно. */
  function readyToYarn(now: number): boolean {
    return canYarn(now) && idle(now) && !hunt;
  }

  /** Стоит без дела: не голодна, не умывается, не идёт спать в лежак, не гладят. */
  function idle(now: number): boolean {
    return (
      pet!.move === 'still' &&
      !pet!.hunt &&
      !roam.onStrip(pet!) &&
      !isHungry(belly) &&
      !mealPending &&
      !bedBound &&
      now >= groomUntil &&
      now >= pettedUntil &&
      now >= poseUntil &&
      now >= crunchUntil &&
      now >= cakeUntil &&
      !flyAt &&
      !growAt
    );
  }

  // игривая зовёт играть чаще, ленивая — реже (breed.ts)
  const huntGap = () => playGap(HUNT_MIN + Math.random() * (HUNT_MAX - HUNT_MIN), trait().playful);
  const yarnGap = () => playGap(YARN_MIN + Math.random() * (YARN_MAX - YARN_MIN), trait().playful);

  function sleepPlace() {
    if (!world) return null;
    if (!isPenny()) return bedOn ? roam.bedAt(world, bedPlace) : null;
    if (settings.pennyHammock && (restInHammock || !settings.pennyHouse)) return pennyHome?.hammock ?? null;
    if (settings.pennyHouse) return pennyHome?.house ?? null;
    return null;
  }

  let restInHammock = false;
  let pennyNapAt: number | null = null;

  function atGoal(goal: roam.Goal | null): boolean {
    return !!pet && pet.move === 'still' && !!goal && goal.surface === pet.on && Math.abs(pet.x - goal.x) < 3;
  }

  function prop(label: PropLabel, kind?: PennyPropKind, at?: { x: number; y: number }, stage = 0, facing: 1 | -1 = 1, fall = false) {
    if (!propsRequested) return;
    const state = kind && at ? { kind, x: Math.round(at.x), bottom: Math.round(at.y), stage, facing } : null;
    const key = JSON.stringify(state);
    if (propValues.get(label) === key) return;
    propValues.set(label, key);
    emitTo(label, 'penny-prop-frame', state && { ...state, fall }).catch(console.error);
  }

  function scenePhase(now: number): number {
    return scene?.started === null || !scene ? 0 : Math.max(0, now - scene.started);
  }

  const stationOf = (kind: penny.SceneKind) => kind === 'drink' ? 'bottle' : kind === 'house' || kind === 'hammock' ? kind : null;

  function clearPenny() {
    scene = null;
    devStation = null;
    prop('penny-prop');
  }

  function stopPennyScene() {
    if (scene && pet?.move === 'walk') pet = { ...pet, move: 'still', goal: null };
    clearPenny();
  }

  function tellPenny(now: number) {
    const home = pennyHome;
    if (!isPenny() || !home || frozen || bossed || gameHidden || onCall()) {
      pennyNapAt = null;
      for (const label of propLabels) prop(label);
      return;
    }
    const elapsed = scenePhase(now);
    const napAtHome = !onTimer() && sleepy.mood(nap) === 'asleep' && atGoal(sleepPlace());
    const sleepingHammock = settings.pennyHammock && (!settings.pennyHouse || restInHammock);
    const houseSleep = napAtHome && !sleepingHammock || scene?.kind === 'house' && scene.started !== null;
    const hammockSleep = napAtHome && sleepingHammock || scene?.kind === 'hammock' && scene.started !== null;
    pennyNapAt = houseSleep || hammockSleep ? pennyNapAt ?? now : null;
    const napStage = pennyNapAt === null ? 0 : pennySleepStage(now - pennyNapAt);
    prop('penny-house', settings.pennyHouse || devStation === 'house' ? 'house' : undefined, home.house, houseSleep ? napStage : 0,
      1, decorFalling.delete('house'));
    prop('penny-hammock', settings.pennyHammock || devStation === 'hammock' ? 'hammock' : undefined, home.hammock, hammockSleep ? napStage : 0,
      1, decorFalling.delete('hammock'));
    prop('penny-bottle', settings.pennyBottle || devStation === 'bottle' ? 'bottle' : undefined, home.bottle,
      scene?.kind === 'drink' && scene.started !== null ? 1 + Math.floor(elapsed / 360) % 2 : 0,
      home.bottleFacing, decorFalling.delete('bottle'));
    if (!scene || scene.kind === 'drink' || scene.kind === 'house' || scene.kind === 'hammock') return prop('penny-prop');
    const { kind, goal, facing, roll } = scene;
    if (kind === 'stash' && scene.started === null) return prop('penny-prop');
    const side = pet && world ? roam.side(roam.monitorOf(world, pet) ?? world.monitors[0]) : roam.SIDE;
    const offset = facing * side * 0.37;
    const stage = elapsed < 650 ? 0 : elapsed < 1100 ? 1 : elapsed < 1700 ? 2 : 3;
    const rollProgress = roll ? Math.min(1, (now - roll.at) / 310) : 1;
    const x = roll ? roll.from + (goal.x - roll.from) * rollProgress : goal.x;
    const at = { x: x + offset, y: goal.y + (kind === 'line' || kind === 'frame' ? side * 0.46 : 0) };
    prop('penny-prop', kind === 'stash' ? 'treat' : kind, at, kind === 'paper' && roll ? Math.floor(now / 90) % 4 : stage, facing);
  }

  function requestPenny(kind: penny.SceneKind, forced = false) {
    if (!isPenny() || frozen) return;
    stopPennyScene();
    if (forced && !carried && pet?.move === 'walk') pet = { ...pet, move: 'still', goal: null, exit: 0 };
    if (forced && speakingUntil) hush();
    sceneRequest = { kind, forced, expires: Date.now() + 25_000 };
    if (forced) reportScene(kind, 'queued');
  }

  function reportScene(kind: penny.SceneKind | 'cursor', phase: penny.SceneStatus | 'approaching') {
    if (import.meta.env.DEV) void emitTo('settings', 'penny-dev-status', { kind, phase }).catch(console.error);
  }

  function pennyBlocked(now: number, forced: boolean): 'quiet' | 'busy' | null {
    if (frozen || bossed || gameHidden || fullscreen() || onCall() || onTimer() || senses?.quiet === 'presentation' || senses?.quiet === 'away' ||
      (!forced && (!unbothered() || filming() || senses?.game))) return 'quiet';
    if (carried || holding || away() || dot || pet?.hunt || speakingUntil || now < eatUntil) return 'busy';
    return null;
  }

  function sceneWaiting(phase: 'quiet' | 'busy') {
    if (sceneRequest?.forced && sceneRequest.status !== phase) {
      sceneRequest.status = phase;
      reportScene(sceneRequest.kind, phase);
    }
  }

  function movePenny(now: number) {
    if (!pet || !world || !isPenny()) return;
    if (sceneRequest && now > sceneRequest.expires) {
      if (sceneRequest.forced) reportScene(sceneRequest.kind, 'interrupted');
      sceneRequest = null;
    }
    const blocked = pennyBlocked(now, !!scene?.forced || !!sceneRequest?.forced);
    if (blocked) {
      sceneWaiting(blocked);
      if (scene) {
        if (scene.forced) reportScene(scene.kind, 'interrupted');
        stopPennyScene();
      }
      return;
    }
    if (scene) {
      const station = stationOf(scene.kind);
      const stationOn = station === 'bottle' ? settings.pennyBottle : station === 'house' ? settings.pennyHouse : settings.pennyHammock;
      if (now > scene.expires || (station && !stationOn && station !== devStation)) {
        if (scene.forced) reportScene(scene.kind, 'interrupted');
        return stopPennyScene();
      }
      if (station) {
        const destination = station === 'bottle' ? pennyHome?.drink : pennyHome?.[station];
        if (!destination) return stopPennyScene();
        if (destination.x !== scene.goal.x || destination.surface !== scene.goal.surface) {
          scene.goal = destination;
          scene.started = null;
          scene.facing = station === 'bottle' ? pennyHome?.drink?.facing ?? 1 : destination.x >= pet.x ? 1 : -1;
          if (!atGoal(destination)) pet = roam.goTo(pet, world, destination);
        }
      }
      if (scene.started === null) {
        if (!atGoal(scene.goal)) return;
        scene.started = now;
        pet = { ...pet, facing: scene.facing };
      }
      const elapsed = scenePhase(now);
      if (scene.kind === 'paper' && !scene.roll && elapsed >= 950) {
        const next = penny.edgeTarget(world, pet, 0.6);
        if (next && Math.abs(next.x - pet.x) > 12) {
          scene.roll = { from: scene.goal.x, at: now };
          scene.goal = next;
          scene.facing = next.x > pet.x ? 1 : -1;
          scene.started = null;
          pet = roam.goTo(pet, world, next);
          return;
        }
      }
      const duration = station === 'house' || station === 'hammock' ? 5500 : station ? 3100 : 2350;
      if (elapsed < duration) return;
      const { kind, delivery, forced } = scene;
      if (kind === 'stash') stash = { ...stash, treats: stash.treats + 1 };
      if (kind === 'trinket') stash = { ...stash, trinkets: stash.trinkets + 1, giftGiven: stash.giftGiven || !!delivery };
      if (kind === 'stash' || kind === 'trinket') {
        persist(now);
        emitTo('stats', 'penny-stash', stash).catch(console.error);
      }
      clearPenny();
      if (forced) reportScene(kind, 'done');
      groomUntil = now + 1500;
      return;
    }
    const mood = sleepy.mood(nap);
    if (sceneRequest?.forced && mood === 'asleep') nap = sleepy.stir(nap);
    if (windowRun || pet.move !== 'still' || sleepy.mood(nap) !== 'awake' || roam.onStrip(pet)) {
      sceneWaiting('busy');
      return;
    }
    const automatic = !sceneRequest;
    if (automatic && (!idle(now) || senses?.typing || senses?.idle)) return;
    const delivery = automatic && !stash.giftGiven && stats.together >= gift.GIFT_AT;
    const kind = sceneRequest?.kind ?? (delivery ? 'trinket' : settings.pennyBottle && now >= nextDrink ? 'drink' :
      settings.pennyNibble && now >= nextNibble ? 'frame' : now >= nextPaper ? 'paper' : null);
    if (!kind) return;
    const forced = sceneRequest?.forced ?? false;
    sceneRequest = null;
    const climb = kind === 'frame' ? startWindowRun(world, pet) : null;
    const target = kind === 'drink' ? pennyHome?.drink : kind === 'house' ? pennyHome?.house : kind === 'hammock' ? pennyHome?.hammock :
      kind === 'stash' ? penny.stashTarget(world, pet) : kind === 'frame' ? climb?.track.goal :
      penny.edgeTarget(world, pet, kind === 'treat' ? 0 : 0.36, kind === 'line');
    if (kind === 'paper') nextPaper = penny.playAt(now, settings.pennyPlay, Math.random());
    if (kind === 'drink') nextDrink = now + (18 + Math.random() * 17) * 60_000;
    if (kind === 'frame') nextNibble = now + (30 + Math.random() * 35) * 60_000;
    if (!target) {
      if (forced) reportScene(kind, 'no-place');
      return;
    }
    if (forced) devStation = stationOf(kind);
    if (kind === 'paper') stats.yarns++;
    const facing = kind === 'drink' ? pennyHome?.drink?.facing ?? 1 : target.x >= pet.x ? 1 : -1;
    scene = { kind, expires: now + 45_000, goal: target, facing, started: null, delivery, forced };
    if (forced) reportScene(kind, 'running');
    if (climb) {
      windowRun = climb;
      pet = { ...pet, move: 'walk', goal: null };
    } else pet = roam.goTo(pet, world, target);
  }

  function pennyPose(now: number): PennyPose | AnimName | null | undefined {
    if (cursorRun) return 'cursorRun';
    if (cursorApproach) return 'run';
    if (pet?.move === 'fall') return 'fall';
    if (windowRun) return pet?.move === 'jump' ? 'jump' : pet?.move === 'still' ? 'stand' : 'run';
    if (edgeRun || hunted) return pet?.move === 'still' ? 'stand' : 'run';
    if (scene && pet) {
      const moving = pet.move !== 'still';
      if (moving && pet.move !== 'walk') return undefined;
      if (scene.kind === 'stash' && moving) return 'stashCarry';
      if (moving) return 'run';
      if (scene.started === null) return undefined;
      if (scene.kind === 'drink') return 'drink';
      if (scene.kind === 'house' || scene.kind === 'hammock') return null;
      if (scene.kind === 'trinket' || scene.kind === 'stash') return 'sniff';
      return scenePhase(now) < 650 ? 'sniff' : 'nibble';
    }
    if (pet?.move === 'walk') return chaseLook ? 'rear' : fastWalk ? 'run' : undefined;
    if (sleepy.mood(nap) === 'asleep' && !onTimer() && atGoal(sleepPlace())) return null;
    if (pet && !busy() && idle(now) && !away() && !filming() && !onTimer() && sleepy.mood(nap) === 'awake') {
      if (now >= idleLookAt) {
        idleLookAt = now + (28 + Math.random() * 55) * 1000;
        idleLookUntil = now + 1900;
        const cursor = world?.cursor;
        if (cursor) pet = { ...pet, facing: cursor.x < pet.x ? -1 : 1 };
      }
      if (now < idleLookUntil) return now < idleLookUntil - 750 ? 'sniff' : 'rear';
    }
    return undefined;
  }

  /** Мышь или клубок в окно "mouse": где и что делает; null — спрятать. Шлём только перемены. */
  function tellMouse() {
    const v = mouse.view(hunt) ?? yarn.view(game, world);
    const frame = v && 'frame' in v ? v.frame : undefined;
    const at = v && { x: Math.round(v.x), bottom: Math.round(v.y), anim: v.anim, facing: v.facing, frame };
    const key = at ? `${at.x} ${at.bottom} ${at.anim} ${at.facing} ${frame}` : '';
    if (key === lastMouse) return;
    lastMouse = key;
    emitTo('mouse', 'mouse', at).catch(console.error);
  }

  /** Лужа в окно "puddle": середина, низ и кадр; null — пусто. Шлём только перемены. */
  function tellPuddle(now: number) {
    const v = revenge.view(puddle, now);
    const key = v ? `${v.x} ${v.bottom} ${v.frame}` : '';
    if (key === lastPuddle) return;
    lastPuddle = key;
    emitTo('puddle', 'puddle', v).catch(console.error);
  }

  /** Поза на сейчас; null — кошки на экране нет. */
  function choose(now: number): AnimName | PennyPose | null {
    if (gameHidden) return null;
    if (carried) return 'carried';
    if (pet?.hunt) {
      if (now < bonkUntil || pet.hunt.mode === 'bonk') return 'bonk';
      if (pet.hunt.mode === 'skid') return 'skid';
      if (roam.isRunning(pet)) return 'run';
      if (pet.hunt.mode === 'crouch' && pet.move === 'still') return 'crouch';
      // прыжок на точку, падение с карниза — те же позы, что в пути; стоит в мёртвой зоне — следит
      return pet.move === 'still' ? 'stand' : pet.move === 'out' ? null : pet.move;
    }
    if (isPenny() && !onCall()) {
      const pose = pennyPose(now);
      if (pose !== undefined) return pose;
    }
    // месть: шипит, идёт, присаживается над лужей, довольна, уходит вразвалку
    if (pet && payback && revenge.owns(payback)) return revenge.pose(payback, pet);
    // лоток: идёт, сидит, закапывает, носится
    if (pet && potty && litter.owns(potty)) return litter.pose(potty, pet);
    // подарок: несёт мышь, зовёт посмотреть, сидит рядом, мурлычет; за краем её не видно
    if (pet && giving && gift.owns(giving)) return gift.pose(giving, pet, now);
    // за мышью за край — бегом, обратно — шагом; за краем её не видно
    if (pet && hunt && mouse.owns(hunt)) {
      if (pet.move === 'out') return null;
      if (pet.move === 'still') return 'stand';
      return hunt.phase === 'follow' && pet.move === 'walk' ? 'run' : pet.move;
    }
    // с клубком: припадает перед ударом, за укатившимся — бегом
    if (pet && game && yarn.owns(game)) {
      if (pet.move === 'out') return null;
      if (pet.move === 'still') return yarn.pose(game);
      return yarn.running(game) && pet.move === 'walk' ? 'run' : pet.move;
    }
    // в пути — только ходьба, прыжок или падение, чем бы ни была занята голова
    if (pet && pet.move !== 'still' && pet.move !== 'out') return pet.move;
    if (belly.gone || belly.away > 0) return null;
    // на созвоне за краем не видно ничего, даже «з-з-з»
    if (onCall()) return null;
    const mood = sleepy.mood(nap);
    // «з-з-з» — только из-за края; пока не дошла, идёт
    if (mood === 'away') return pet && pet.move !== 'out' ? 'walk' : 'zzz';
    // фокус кончился: потягивается, прежде чем что-то ещё
    if (focus?.phase === 'stretch') return 'stretch';
    if (now < pettedUntil) return 'petted';
    if (now < poseUntil) return 'pose';
    if (now < crunchUntil) return 'crunch';
    if (now < cakeUntil) return 'cake';
    // момент роста — сидит и «вытягивается» на месте
    if (growAt) return 'sit';
    if (flyAt) {
      const s = fly.stage(flyAt, now);
      if (s !== 'done') return fly.pose(s);
    }
    if (now < lickUntil) return 'lick';
    if (now < eatUntil) return 'eat';
    if (mood === 'angry' || mood === 'groggy') return mood;
    if (mood === 'asleep') {
      if (bedOn && pet && world && roam.atBed(pet, world, bedPlace)) return 'bed';
      // на таймере — только калачиком: к нему render() приставит песочные часы
      return (pet && roam.onStrip(pet)) || pomodoro.focusing(focus) ? 'sleep' : (sleepPose ??= pick(SLEEPS));
    }
    // проснулась голодной — сначала к миске, умыться успеет потом; не дошла — сидит и ждёт пути
    if (bowlOn() && (isHungry(belly) || mealPending)) return atBowl() ? 'hungry' : 'sit';
    if (now < groomUntil) return 'groom';
    if (now >= restUntil) {
      rest = pick(RESTS);
      restUntil = now + REST_MIN_MS + Math.random() * (REST_MAX_MS - REST_MIN_MS);
      // с погасшего монитора — домой, не дожидаясь случая
      if (Math.random() < WANDER || strayed()) wander('rest');
      if (pet?.move === 'walk') return 'walk';
    }
    return rest;
  }

  /**
   * Окно питомца — туда, где кошка: низ окна по линии, которой поза стоит на опоре.
   * «З-з-з» выглядывают из-за того края, за которым она спит, — на экране только буквы.
   */
  function place() {
    if (!pet || !world || carried) return;
    const m = roam.monitorOf(world, pet);
    if (!m) return;
    const half = roam.side(m) / 2;
    const cell = roam.side(m) / SIZE;
    let x = pet.x;
    // у миски кошка стоит над миской: в hungry и eat миска в кадре на BOWL_AT и совпадает с окном
    // миски сама, в позах без миски кошка отходит и сидит слева от неё
    if (bowlOn() && !scene && !cursorRun && !cursorApproach && roam.atBowl(pet, bowlWorld(world), bowlPlace)) x += (BOWL_AT - (frameBowlLeft ?? BOWL_X)) * cell;
    if (anim === 'zzz') x = pet.exit < 0 ? m.work.left + half - Z_LEFT * cell : m.work.right + half - (Z_RIGHT + 1) * cell;
    const floor = anim && !isPennyExtra(anim) ? ground(anim) : SIZE - 1;
    const bottom = pet.y + (SIZE - 1 - floor) * cell;
    const at = { x: Math.round(x), bottom: Math.round(bottom) };
    const was = head;
    head = crown(at, cell);
    if (speakingUntil && head && (head.x !== was?.x || head.top !== was?.top)) invoke('bubble_at', head).catch(console.error);
    if (!cursorRun) placeWindow(at);
  }

  function placeWindow(at: { x: number; bottom: number }) {
    const key = `${at.x},${at.bottom}`;
    if (key === lastPlace) return;
    lastPlace = key;
    invoke('place_pet', at).catch(console.error);
  }

  /** Голову ищем в верхних строках силуэта: миска у лап в кадре середину не сдвинет. */
  const HEAD_ROWS = 8;

  /**
   * Макушка кошки в физ. px по окну с серединой `at.x` и низом `at.bottom`: над серединой
   * нарисованных клеток в верхних HEAD_ROWS строках. Пустой кадр — головы нет.
   */
  function crown(at: { x: number; bottom: number }, cell: number): { x: number; top: number } | null {
    const mask = hitMask(frame);
    const top = mask.findIndex((bits) => bits !== 0);
    if (top < 0) return null;
    let lo = SIZE;
    let hi = -1;
    for (const bits of mask.slice(top, top + HEAD_ROWS)) {
      for (let x = 0; x < SIZE; x++) {
        if (!(bits & (1 << x))) continue;
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    }
    return {
      x: Math.round(at.x - (SIZE * cell) / 2 + ((lo + hi + 1) / 2) * cell),
      top: Math.round(at.bottom - SIZE * cell + top * cell),
    };
  }

  /** Кошке есть когда поговорить: дома, бодрая, стоит, ни с кем не занята. */
  function free(): boolean {
    return (
      !!pet &&
      !!world &&
      !!anim &&
      !irisRendered &&
      !edgeRun &&
      !windowRun &&
      !carried &&
      !holding &&
      !pet.hunt &&
      !mouse.owns(hunt) &&
      !yarn.owns(game) &&
      !busy() &&
      pet.move === 'still' &&
      !away() &&
      sleepy.mood(nap) === 'awake'
    );
  }

  /** Облачко: убрать, когда пора или кошке стало не до него; сказать новое, когда chatter решит. */
  function chat(now: number) {
    if (speakingUntil) {
      if (now >= speakingUntil || (!forced && dialogueInterrupted())) hush();
      return;
    }
    // на таймере и до облачка «Перерыв!» молчит: и болтовня, и «есть хочу» ждут перерыва
    if (focus && !focus.offered) return;
    // своя реплика у мухи — chatter не перебивает
    if (!senses || dialogueInterrupted() || flyAt) return;
    askWiki(now);
    askNews(now);
    const [next, line] = chatter.say(talk, moment(now, senses), chatterLevel, Math.random, trait().talky);
    talk = next;
    if (line?.key.startsWith('news:') && held) {
      const item = held;
      held = null;
      showNews(item, now);
    } else if (line) speak(line.text, now);
  }

  function dialogueInterrupted(): boolean {
    return frozen || bossed || gameHidden || fullscreen() || !head || away() || film.active;
  }

  function moment(now: number, s: Senses): chatter.Moment {
    const tell = held && canTellNews(held, now) ? held : null;
    return {
      now: new Date(now),
      pause: !s.idle && !s.typing && (s.quiet ?? 'no') === 'no',
      session: s.session_secs,
      today: s.active_today_secs,
      hungry: bowlOn() && isHungry(belly) && !mealPending,
      free: free(),
      topics: tell?.link && !topics.includes(tell.topic) ? [...topics, tell.topic] : topics,
      name: petName,
      pet: settings.pet,
      news: tell ?? undefined,
      extra: wikiFacts,
    };
  }

  /**
   * Новость по темам: одна про запас. Сказали, тему сняли или новость устарела — берём следующую.
   * В рабочее время — только из рабочих тем: остальное chatter всё равно отложит до вечера.
   * На отдыхе и не в игре сначала спрашиваем, не вышло ли что у своего: патч игры, серия аниме.
   */
  function askNews(now: number) {
    if (held && canTellNews(held, now)) return;
    held = null;
    const work = chatter.isWork(new Date(now));
    const allowed = topics.filter((t) => !work || chatter.WORK_TOPICS.includes(t));
    const releases = releasesOn && !work && !senses?.game;
    if ((!allowed.length && !releases) || now < newsNext) return;
    newsNext = now + NEWS_RETRY_MS;
    (releases ? rel.pickRelease(invoke) : Promise.resolve(null)).then((r) => {
      if (r) {
        held = { topic: rel.releaseTopic(r), text: rel.releaseLine(r), date: Date.now() / 1000, source: rel.releaseSource(r), link: r.link };
        return;
      }
      if (!allowed.length) return;
      news.pickNews(invoke, allowed, talk.weights).then((item) => {
        const topic = TOPICS.find((t) => t === item?.topic);
        if (item && topic && topics.includes(topic)) held = { topic, text: news.newsLine(item), date: item.date, source: item.source, rssLink: item.link };
      });
    });
  }

  function canTellNews(item: HeldNews, now: number): boolean {
    const work = chatter.isWork(new Date(now));
    const allowed = item.link ? releasesOn && !work && !senses?.game
      : topics.includes(item.topic) && (!work || chatter.WORK_TOPICS.includes(item.topic));
    return allowed && !talk.told.includes(item.text) && now / 1000 - item.date < NEWS_STALE_S;
  }

  function showNews(item: HeldNews, now: number) {
    if (!head || bossed || gameHidden) return;
    speak(item.text, now, item, Math.max(6500, chatter.shownFor(item.text)));
    if (item.rssLink) invoke('news_shown', { link: item.rssLink }).catch(console.error);
  }

  /**
   * События дня из Википедии, раз в день (Rust кэширует ответ на диске). Тем не выбрано — в сеть
   * не ходим вовсе. Нет сети — молча живём на встроенном запасе и пробуем снова через час.
   */
  function askWiki(now: number) {
    const day = new Date(now).toDateString();
    if (!topics.length || day === wikiDay || now < wikiNext) return;
    wikiNext = now + WIKI_RETRY_MS;
    invoke<wiki.WikiEvent[]>('wiki_today')
      .then((events) => {
        wikiFacts = wiki.sort(events);
        wikiDay = day;
      })
      .catch((e) => console.warn(e));
  }

  /**
   * Сказать `text` на `ms`; `about` — это новость, под ней будут лайк/диз; с `link` — «Глянем»/«Мимо». Прежнее облачко
   * `say` убирает сам: отдельный hush перед ним — лишний и опасный, две async-команды приходят
   * в Rust в любом порядке, и поздний hush гасит только что показанное облачко. `act` — надпись
   * кнопки-действия под текстом (Bubble.svelte): нажали — придёт bubble-act.
   */
  function speak(text: string, now: number, about: { topic: Topic; source: string; link?: string } | null = null, ms = chatter.shownFor(text), act: string | null = null, action: Pick<celebrations.Invitation, 'kind' | 'value'> | null = null) {
    if (!head || bossed || gameHidden) return;
    cancelInvitation(now);
    speakingUntil = now + ms;
    if (act) invitation = { id: crypto.randomUUID(), kind: action?.kind ?? 'laser', value: action?.value ?? '', until: speakingUntil };
    voteFor = about && { topic: about.topic, source: about.source, link: about.link };
    invoke('say', { text, ...head, vote: !!about, link: !!about?.link, act, actionId: invitation?.id ?? null }).catch(console.error);
    stats.said++;
    persist(now);
  }

  /**
   * «Сказать что-нибудь» из трея dev-сборки: облачко сразу, мимо паузы, сроков, сна и молчуна.
   * Реплику выбирает тот же chatter.say — видно то, что кошка сказала бы сама.
   */
  function sayNow() {
    if (frozen || !senses || !head || away()) return;
    const now = Date.now();
    const m = { ...moment(now, senses), pause: true, free: true };
    const [next, line] = chatter.say({ ...talk, spoke: 0, next: 0 }, m, 'often', Math.random);
    if (!line) return;
    talk = next;
    forced = true;
    speak(line.text, now);
  }

  /**
   * «Расскажи новость» из меню кошки (и из трея dev-сборки): свежая по любой из тем, мимо сроков
   * и рабочего времени — человек попросил сам. Тем нет или ленты ещё не скачаны — так и говорит,
   * чтобы было видно, что пункт сработал.
   */
  function newsNow() {
    if (frozen || !head || away() || gameHidden || fullscreen()) return;
    const show = (text: string, about: { topic: Topic; source: string; link?: string } | null = null) => {
      forced = true;
      // после облачка — обычная тишина GAP_MS, чтобы следом не заговорила сама
      talk = { ...talk, spoke: Date.now() };
      speak(text, Date.now(), about);
    };
    const fromFeeds = () => {
      if (!topics.length) return show(t('Тем не выбрано — новостей не будет.', 'No topics chosen, so no news.'));
      news.pickNews(invoke, topics, talk.weights).then((item) => {
        const topic = TOPICS.find((t) => t === item?.topic);
        if (!item || !topic) return show(t('Свежих новостей пока нет. Состояние лент можно посмотреть в настройках.', 'No fresh news yet. You can check the feeds in Settings.'));
        if (held?.rssLink === item.link) held = null;
        forced = true;
        const now = Date.now();
        talk = { ...talk, spoke: now };
        showNews({ topic, text: news.newsLine(item), source: item.source, date: item.date, rssLink: item.link }, now);
      });
    };
    // патчи и серии — только на отдыхе; в игре Rust ответит null сам
    if (!releasesOn || chatter.isWork(new Date())) return fromFeeds();
    rel.pickRelease(invoke).then((r) => {
      if (!r) return fromFeeds();
      show(rel.releaseLine(r), { topic: rel.releaseTopic(r), source: rel.releaseSource(r), link: r.link });
    });
  }

  /**
   * Муха прилетает очень редко: человек на паузе, мешать можно, кошка свободна и стоит без дела,
   * облачка нет. Время, когда так не было, в шансы не идёт.
   */
  function flyBy(now: number) {
    const dt = now - flyCheck;
    flyCheck = now;
    if (flyAt || bossed || speakingUntil || film.active || onTimer() || !senses || !free() || !idle(now) || !unbothered()) return;
    if (moment(now, senses).pause && fly.due(lastFly, now, dt, Math.random)) startFly(now);
  }

  function startFly(now: number) {
    flyAt = lastFly = now;
    flySaid = '';
  }

  /** Стадии сценки и облачка к ним. Взяли на руки, погладили, позвали — сценка кончилась. */
  function buzz(now: number) {
    if (!flyAt) return;
    const s = fly.stage(flyAt, now);
    if (s === 'done' || bossed || !free() || now < pettedUntil) {
      // облачко «Срочно!» без новости — бессмыслица: прервали — убрать
      if (s !== 'done' && flySaid === 'urgent' && speakingUntil) hush();
      flyAt = 0;
      flySaid = '';
      return;
    }
    if (s === flySaid) return;
    flySaid = s;
    const text = fly.line(s, petName);
    if (!text) return;
    forced = true;
    // после новости — обычная тишина, чтобы следом не заговорила сама
    talk = { ...talk, spoke: now };
    // облачко держится всю стадию: «Срочно!» — до новости, новость — до конца сценки. С запасом
    // в секунду: иначе chat() успевает погасить «Срочно!» за миг до новости — и снова гонка hush/say
    speak(text, now, null, fly.ms(s) + 1000);
  }

  function hush() {
    cancelInvitation(Date.now());
    speakingUntil = 0;
    forced = false;
    voteFor = null;
    invoke('hush').catch(console.error);
  }

  /** Облачко сценки подарка: держится, хоть кошка и занята; после него — обычная тишина. */
  function giftSay(text: string, now: number) {
    forced = true;
    talk = { ...talk, spoke: now };
    speak(text, now);
  }

  /** Что сценка подарка велела сделать в этот кадр (gift.Cue). */
  function presented(cue: gift.Cue, now: number) {
    if (!pet || !world) return;
    if (cue === 'put') {
      const at = gift.putAt(world, pet);
      const g = at && roam.giftAt(world, at);
      if (!g) return;
      present = gift.given(g);
      giftFall = false;
      persist(now);
      giftSay(gift.presentLine(), now);
    } else if (cue === 'took') {
      present = gift.remove();
      persist(now);
    } else if (cue === 'eat') {
      // за краем головы нет (speak ставит хвостик к макушке): облачко — у края, bubble.rs сам сдвинет его внутрь
      const m = roam.monitorOf(world, pet);
      if (!m || bossed) return;
      const text = gift.chompLine();
      const x = pet.exit < 0 ? m.work.left + 1 : m.work.right - 1;
      forced = true;
      talk = { ...talk, spoke: now };
      speakingUntil = now + chatter.shownFor(text);
      voteFor = null;
      invoke('say', { text, x: Math.round(x), top: Math.round(pet.y - roam.side(m) * 0.6), vote: false }).catch(console.error);
      stats.said++;
    } else {
      // доела — спит за краем, как обиженная; вернётся сама через NAP_MS (live → comeBack)
      nap = sleepy.bored(nap);
      sleepPose = null;
      persist(now);
    }
  }

  /** Перечитать мониторы и окна. Пустой список (экран блокировки) — мира нет, кошка ждёт на месте. */
  async function survey() {
    if (surveying) return;
    surveying = true;
    lastWorld = Date.now();
    try {
      const w = await invoke<roam.World>('world');
      for (const m of w.monitors) m.spriteScale = spriteScale / 100;
      // Пенни бегает по открытым верхним кромкам, развёрнутые заголовки оставляет свободными.
      world = !w.monitors.length ? null : isPenny() ? { ...w, strips: [] } : w;
      syncGameVisibility();
      const k = world ? roam.looked(world) : -1;
      if (k >= 0) seen[roam.monitorKey(world!.monitors[k])] = lastWorld;
      // полки внутри окон нужны только мыши на весь экран
      if (hunt && hunterArea === 'screen' && lastWorld - lastShelves >= SHELVES_MS) {
        lastShelves = lastWorld;
        shelves = await invoke<roam.Ledge[]>('shelves').catch((e) => (console.error(e), shelves));
      }
      // миска и лежак на рамках едут за окнами тем же шагом, что и кошка на насесте
      resettle();
      tellBowl();
      tellBed();
      tellLitter();
      tellGift();
      tellPenny(Date.now());
    } catch (e) {
      console.error(e);
    } finally {
      surveying = false;
    }
  }

  function moveAlongWindow(run: WindowRun, p: roam.Pet, w: roam.World, dt: number, treat: roam.Dot | null): roam.Pet {
    const next = stepWindowRun(run, w, dt, treat);
    windowRun = next && !next.finished ? next.run : null;
    edgeTurn = next?.turn ?? 0;
    const goal = treat ? null : p.goal;
    const exit = treat ? 0 : p.exit;
    if (!next) {
      if (scene?.kind === 'frame') {
        if (scene.forced) reportScene('frame', 'interrupted');
        clearPenny();
      }
      return { ...roam.release(p, w, p.x, p.y), goal, exit };
    }
    if (next.finished) {
      const parked = roam.restore(w, { x: next.x, y: next.bottom, exit: 0 }, false);
      return { ...parked, facing: next.facing, goal, exit, move: goal || exit ? 'walk' : 'still' };
    }
    return { ...p, x: next.x, y: next.bottom, facing: next.facing, goal, exit,
      on: null, hwnd: null, dx: 0, jump: null, vy: 0, move: next.move };
  }

  function moveAlongEdges(p: roam.Pet, w: roam.World, dt: number, treat: roam.Dot | null): roam.Pet {
    if (treat && !windowRun) {
      windowRun = startWindowRun(w, p, treat);
      if (windowRun) edgeRun = null;
    }
    if (windowRun) return moveAlongWindow(windowRun, p, w, dt, treat);
    const target = treat ? w.monitors.findIndex((m) => roam.inRect(m.rect, treat.x, treat.y)) : -1;
    const screen = w.monitors[target];
    if (screen && !edgeRun && screen === roam.monitorOf(w, p)) edgeRun = startEdgeRun(w, p, p.facing);
    if (edgeRun) {
      const chase = treat ? followEdge(edgeRun, w, treat, dt) : null;
      const returning = !!p.goal || p.exit !== 0 || onTimer() || sleepy.mood(nap) !== 'awake' ||
        filming() || bossed || gameHidden || !!sceneRequest || !!treat;
      const next = chase ?? stepEdgeRun(edgeRun, w, dt, returning);
      edgeRun = next && (chase || !next.finished) ? next.run : null;
      edgeTurn = next?.turn ?? 0;
      if (!next) {
        const floor = roam.restore(edgeWorld(w), roam.spotOf(p), false);
        return { ...floor, goal: p.goal, exit: p.exit, move: p.goal || p.exit ? 'walk' : 'still' };
      }
      const goal = chase ? null : p.goal;
      const exit = chase ? 0 : p.exit;
      return {
        ...p, x: next.x, y: next.bottom, facing: next.run.direction, goal, exit,
        on: next.turn === 0 ? `floor:${next.monitor}` : null,
        move: !next.finished || goal || exit ? 'walk' : 'still',
      };
    }
    // The pointer moved to another monitor, or Penny is still partly outside her own.
    if (!treat || !screen) return p;
    const half = roam.side(screen) / 2;
    const left = screen.work.left + half, right = screen.work.right - half;
    const x = left <= right ? Math.min(right, Math.max(left, treat.x)) : (left + right) / 2;
    const [walking] = roam.step(roam.goTo(p, w, { surface: `floor:${target}`, x }), w, dt, roam.RUN, true);
    return { ...walking, goal: null };
  }

  function cursorAllowed(now: number, forced: boolean): boolean {
    return isPenny() && (settings.pennyCursor || forced) && !!pet && !!world && !!anim &&
      !irisRendered && !pennyBlocked(now, false);
  }

  function stopPennyCursor(phase: 'done' | 'interrupted' | 'no-place' = 'interrupted') {
    const run = cursorRun;
    const approach = cursorApproach;
    cursorFarAt = 0;
    if (!run && !approach) return;
    cursorRun = null;
    cursorApproach = null;
    lastPlace = '';
    if (pet && world) pet = roam.release(pet, world, pet.x, pet.y);
    if (run) void invoke('penny_cursor', { action: { kind: 'stop' } }).catch(console.error);
    if (approach) {
      const now = Date.now();
      cursorRetryAt = now + 60_000;
      if (approach.forced) cursorDevUntil = 0;
      else if (!approach.payback) nextCursor = now + pennyCursor.gap(Math.random());
    }
    if (run?.forced || approach?.forced) reportScene('cursor', phase);
  }

  function movePennyCursor(now: number, dt: number): boolean {
    const run = cursorRun;
    if (run) {
      if (!cursorAllowed(now, run.forced) || !pet || !world || now >= run.until) {
        stopPennyCursor(now >= run.until ? 'done' : 'interrupted');
        return false;
      }
      if (cursorPending) return true;
      const next = pennyCursor.step(run.route, world, pet, dt, Math.random);
      if (!next) {
        stopPennyCursor();
        return false;
      }
      cursorPending = true;
      const action = { kind: 'step', ...next.at, center: Math.round(next.pet.x), bottom: Math.round(next.pet.y) };
      void invoke<boolean>('penny_cursor', { action }).then((moved) => {
        cursorPending = false;
        if (cursorRun !== run) return;
        if (!moved) {
          stopPennyCursor('done');
          render();
          return;
        }
        const turned = pet?.facing !== next.pet.facing;
        run.route = next.run;
        pet = next.pet;
        if (turned) render();
      }).catch((err) => {
        console.error(err);
        cursorPending = false;
        if (cursorRun === run) stopPennyCursor();
      });
      return true;
    }

    const approach = cursorApproach;
    if (!approach && cursorDevUntil && now >= cursorDevUntil) {
      cursorDevUntil = 0;
      reportScene('cursor', 'no-place');
    }
    const forced = approach?.forced || now < cursorDevUntil;
    if (!cursorAllowed(now, forced) || !pet || !world || sceneRequest) {
      stopPennyCursor();
      return false;
    }
    if (approach && now >= approach.until) {
      stopPennyCursor('no-place');
      return false;
    }
    if (cursorPending) return true;

    const payback = approach?.payback ?? (revenge.holds(grudge, now) && !revenge.cooling(grudge, now));
    if (!approach) {
      const mood = sleepy.mood(nap);
      const awake = mood === 'awake' || payback && (mood === 'angry' || mood === 'groggy');
      const prank = now >= nextCursor && !revenge.cooling(grudge, now) && idle(now) && !senses?.typing && !senses?.idle;
      const grounded = pet.move === 'still' || forced && pet.move === 'walk';
      if (!grounded || busy() || edgeRun || windowRun || roam.onStrip(pet) ||
          now < cursorRetryAt || !awake || (!forced && !payback && !prank)) {
        cursorFarAt = 0;
        return false;
      }
    }

    const at = approach ? approach.at : world.cursor;
    const start = pennyCursor.start(world, pet, Math.random, at, !!approach);
    if (!start) {
      const next = pennyCursor.approach(world, pet, dt, at);
      if (!next || (approach && next.monitor !== approach.monitor)) {
        stopPennyCursor();
        return false;
      }
      if (!approach) {
        cursorFarAt ||= now;
        if (now - cursorFarAt < pennyCursor.APPROACH_WAIT_MS) return false;
        cursorApproach = { monitor: next.monitor, until: now + pennyCursor.APPROACH_MAX_MS, forced, payback, at, reading: false };
        if (forced) reportScene('cursor', 'approaching');
      }
      const turned = pet.facing !== next.pet.facing;
      pet = next.pet;
      if (!approach || turned) render();
      else place();
    } else if (approach && start.run.monitor !== approach.monitor) {
      stopPennyCursor();
      return false;
    }

    if (cursorApproach && !cursorApproach.reading) {
      const pending = cursorApproach;
      pending.reading = true;
      void cursorPosition().then((point) => { pending.at = point; })
        .catch(() => { pending.at = world?.cursor; })
        .finally(() => { pending.reading = false; });
    }
    if (!start || now < cursorRetryAt) return !!cursorApproach;
    cursorFarAt = 0;
    const duration = pennyCursor.duration(Math.random());
    cursorPending = true;
    cursorRetryAt = now + 500;
    void invoke<boolean>('penny_cursor', { action: { kind: 'start', ...start.at, reach: start.reach, duration } }).catch((err) => {
      console.error(err);
      return false;
    }).then((started) => {
      cursorPending = false;
      if (!started) return;
      const debug = forced || Date.now() < cursorDevUntil;
      if (cursorApproach !== approach || !cursorAllowed(Date.now(), debug) || !pet || sceneRequest) {
        void invoke('penny_cursor', { action: { kind: 'stop' } }).catch(console.error);
        return;
      }
      cursorApproach = null;
      cursorDevUntil = 0;
      nextCursor = now + pennyCursor.gap(Math.random());
      if (payback) stats.revenges++;
      grudge = revenge.begin(grudge, now);
      cursorRun = { route: start.run, until: now + duration, forced: debug };
      if (debug) reportScene('cursor', 'running');
      pet = { ...pet, facing: start.facing, move: 'walk', goal: null, on: null, hwnd: null, dx: 0 };
      pettedUntil = 0;
      persist(now);
      render();
    });
    return true;
  }

  /** Шаг по маршруту: идёт, прыгает, падает или едет на чужом окне — окно питомца следом. */
  function move() {
    if (frozen) return;
    const now = Date.now();
    const dt = now - lastMove;
    lastMove = now;
    if (renderIrisGift()) {
      if (now - lastWorld >= WORLD_MS) void survey();
      return;
    }
    if (irisRendered) render();
    if (movePennyCursor(now, dt)) {
      if (now - lastWorld >= WORLD_MS) void survey();
      return;
    }
    if (isPenny()) movePenny(now);
    if (!hunt && !game && pet && world && now >= nextHunt && (huntNow ? canHunt(now) && pet.move !== 'out' : readyToHunt(now))) {
      hunt = mouse.start(mouse.arena(world, hunterArea, shelves), now, Math.random);
      stats.mice++;
      huntNow = false;
      lastShelves = 0;
    }
    if (!game && !hunt && pet && world && now >= nextYarn && (yarnNow ? canYarn(now) && pet.move !== 'out' : readyToYarn(now))) {
      const started = yarn.start(world, pet, now);
      // внешних краёв нет — клубок выносить неоткуда, попробует в следующий раз
      if (started) {
        [game, pet] = started;
        stats.yarns++;
      } else nextYarn = now + yarnGap();
      yarnNow = false;
    }
    // месть: обижена, перезарядка прошла, человек в самой важной программе дня (или ждать надоело)
    if (!isPenny() && !payback && pet && world && canRevenge(now) && revenge.ready(grudge, now, gate(), !!topApp && senses?.app === topApp)) {
      const started = revenge.start(world, pet, senses?.app, now);
      if (started) {
        [payback, pet] = started;
        stats.revenges++;
        grudge = revenge.begin(grudge, now);
        revengeNow = false;
        persist(now);
      }
    }
    // лоток: раз в полтора-три часа, когда стоит без дела; из трея dev-сборки — как только свободна
    if (!potty && !payback && !hunt && !game && pet && world && now >= nextPotty && canPotty(now) && (pottyNow ? pet.move !== 'out' : idle(now))) {
      const started = litter.start(world, pet, litterPlace, now);
      if (started) [potty, pet] = started;
      else nextPotty = now + litter.gap(Math.random);
      pottyNow = false;
    }
    // подарок на 100 дней: раз за жизнь, в спокойную минуту; из трея dev-сборки — как только свободна
    if (!isPenny() && !potty && !payback && !hunt && !game && pet && world && giftTime(now)) {
      const started = gift.start(world, pet, now);
      if (started) [giving, pet] = started;
      giftNow = false;
    }
    // трофей на виду — изредка гордо проходит рядом; не вышло подойти — до следующего раза
    if (!giving && !potty && !payback && !hunt && !game && pet && world && proudTime(now)) {
      const started = gift.strut(world, pet, present.place, now);
      if (started) [giving, pet] = started;
      nextProud = gift.nextProud(now, Math.random());
    }
    const was = pet && `${pet.move} ${pet.hunt?.mode} ${edgeTurn}`;
    const wasOnEdges = edgeRun !== null || windowRun !== null;
    // мышь бегает и пока кошку несут: погоню это прерывает, но мышь удирает своим ходом
    let ruled = false;
    let event: mouse.HuntEvent | null = null;
    if (hunt && pet && world) {
      const arena = mouse.arena(world, hunterArea, shelves);
      if (mouse.owns(hunt) && !canHunt(now)) {
        hunt = mouse.bolt(hunt, arena, pet, Math.random);
        pet = roam.endChase(pet);
      }
      ruled = mouse.owns(hunt);
      let e: mouse.HuntEvent | null;
      let p: roam.Pet;
      [hunt, p, e] = mouse.tick(hunt, arena, pet, now, dt, Math.random);
      // прерванная погоня кошку не трогает: ею дальше правит приложение
      if (ruled) [pet, event] = [p, e];
      if (e === 'lick') {
        lickUntil = now + LICK_MS;
        stats.caught++;
      }
      if (hunt.phase === 'done') {
        hunt = null;
        nextHunt = now + huntGap();
      }
    }
    // клубок так же: прервали — докатывается сам, кошкой дальше правит приложение
    if (game && pet && world) {
      if (yarn.owns(game) && !canYarn(now)) game = yarn.drop(game, now);
      const playing = yarn.owns(game);
      let e: roam.RoamEvent | null;
      let p: roam.Pet;
      [game, p, e] = yarn.tick(game, world, pet, now, dt, Math.random);
      if (playing) [pet, event, ruled] = [p, e, true];
      if (game.phase === 'done') {
        game = null;
        nextYarn = now + yarnGap();
      }
    }
    // месть так же: взяли на руки, лазер, ушла, «не мешать» или созвон — бросает, кошкой правит приложение
    if (payback && pet && world) {
      if (revenge.owns(payback) && (carried || dot !== null || away() || !unbothered() || onTimer())) payback = revenge.drop(payback);
      const acting = revenge.owns(payback);
      let e: roam.RoamEvent | null;
      let p: roam.Pet;
      let spilt: revenge.Puddle | null;
      [payback, p, e, spilt] = revenge.tick(payback, world, pet, now, dt, Math.random);
      if (acting) [pet, event, ruled] = [p, e, true];
      if (spilt) {
        puddle = spilt;
        stats.puddles++;
      }
      if (payback.phase === 'done') payback = null;
    }
    // лоток так же: взяли на руки, лазер, уснула, ушла или лоток выключили — бросает
    if (potty && pet && world) {
      if (litter.owns(potty) && !canPotty(now)) potty = litter.drop(potty);
      const going = litter.owns(potty);
      const phase = potty.phase;
      let e: roam.RoamEvent | null;
      let p: roam.Pet;
      [potty, p, e] = litter.tick(potty, world, pet, litterPlace, now, dt);
      if (going) [pet, event, ruled] = [p, e, true];
      // закопала — в лотке ещё комочек
      if (phase === 'dig' && potty.phase === 'leave') {
        box = litter.used(box);
        if (today) today = diary.potty(today);
        persist(now);
      }
      if (potty.phase === 'done') {
        potty = null;
        nextPotty = now + litter.gap(Math.random);
      }
    }
    // подарок так же: взяли на руки, лазер, кино, «не мешать», созвон — бросает. Уносила мышь — обиделась
    // всё равно: спать уйдёт за край обычным путём
    if (giving && pet && world) {
      if (gift.owns(giving) && !canGift(now)) {
        if (giving.phase === 'carry' || giving.phase === 'eat') nap = sleepy.bored(nap);
        giving = gift.drop(giving);
      }
      const acting = gift.owns(giving);
      let e: roam.RoamEvent | null;
      let p: roam.Pet;
      let cue: gift.Cue | null;
      // спрятанный трофей для сценки — как нет его: гордая прогулка кончается
      [giving, p, cue, e] = gift.tick(giving, world, pet, gift.shown(present) ? present.place : null, now, dt);
      if (acting) [pet, event, ruled] = [p, e, true];
      if (cue) presented(cue, now);
      if (giving.phase === 'done') giving = null;
    }
    // лужа едет за своим окном и сохнет сама; «не мешать» или созвон — пропадает сразу
    if (puddle) {
      if (!unbothered()) puddle = null;
      else if (world) puddle = revenge.follow(puddle, world, now);
      if (puddle && revenge.gone(puddle, now)) puddle = null;
    }
    tellPuddle(now);
    tellMouse();
    if (pet && world && !carried) {
      const treat = isPenny() && pet.move !== 'fall' && !ruled && !bossed && !gameHidden && !fullscreen() && !onTimer() && hunting(now) ? dot : null;
      if (edgeRun || windowRun || treat) {
        if (treat && !hunted) stats.lasers++;
        hunted = !!treat;
        pet = moveAlongEdges(pet, world, dt, treat);
        if (wasOnEdges && !edgeRun && !windowRun && pet.move === 'still') persist(now);
      } else if (ruled) {
        // кошку ведёт погоня
      } else if (!isPenny() && dot && hunting(now)) {
        // отскочила от стены — дальше ошалело стоит со звёздочками, пока не придёт в себя
        if (now >= bonkUntil || pet.hunt?.mode === 'bonk') [pet, event] = roam.chase(pet, world, dot, dt);
        if (!hunted) stats.lasers++;
        hunted = true;
        if (event === 'bonk') bonkUntil = now + BONK_MS;
      } else {
        if (hunted) {
          hunted = false;
          bonkUntil = 0;
          pet = roam.endChase(pet);
        }
        const oldLook = chaseLook;
        const running = isPenny() && pet.move === 'walk' && !pomodoro.focusing(focus);
        if (!running) walkSince = 0;
        else if (!walkSince) walkSince = now;
        const pace = running && !scene ? pennyPace(now - walkSince) : null;
        chaseLook = !!pace?.look;
        fastWalk = pace !== null && pace.speed > roam.WALK;
        if (chaseLook && world.cursor) pet = { ...pet, facing: world.cursor.x < pet.x ? -1 : 1 };
        if (!chaseLook) [pet, event] = roam.step(pet, world, dt, pace?.speed ?? (running && scene ? roam.RUN : roam.WALK), isPenny());
        if (oldLook !== chaseLook) render();
      }
      // занесло — всё под лапами отбрасывает по ходу (laser.rs, окно "push"), на экране по-настоящему ничего не двигается
      if (event === 'skid') invoke('skid', { x: pet.x, y: pet.y, dx: pet.facing, dy: 0 }).catch(console.error);
      if (event === 'arrived' && film.active && !mealPending) {
        const m = roam.monitorOf(world, pet);
        if (m) pet = { ...pet, facing: pet.x < (m.rect.left + m.rect.right) / 2 ? 1 : -1 };
        if (peekPending) {
          peekPending = false;
          speak(t('А? Что я пропустила?', 'Huh? What did I miss?'), now);
        }
      }
      if (event === 'arrived' && groomOnArrival) {
        groomOnArrival = false;
        groomUntil = now + GROOM_MS;
      }
      if (event === 'arrived' && bowlOn() && !scene && roam.atBowl(pet, bowlWorld(world), bowlPlace)) {
        pet = { ...pet, facing: -1 };
        if (mealPending) {
          mealPending = false;
          meal(now);
        }
      }
      // дошла, приземлилась или сорвалась — поза меняется сразу, не дожидаясь следующего кадра анимации
      // место — в хранилище на каждой остановке: перезапуск не должен уносить её в угол
      if (event === 'arrived' || event === 'gone' || isPenny() && event === 'landed' && pet.move === 'still') persist(now);
      if (`${pet.move} ${pet.hunt?.mode} ${edgeTurn}` !== was || wasOnEdges !== (edgeRun !== null || windowRun !== null)) render();
      else place();
    }
    if (isPenny()) tellPenny(now);
    const perched = windowRun !== null || pet?.hwnd != null || bowlPlace?.hwnd != null || (bedOn && bedPlace?.hwnd != null) || (litterOn && litterPlace?.hwnd != null) ||
      (gift.shown(present) && present.place?.hwnd != null) || Object.values(decorPlaces).some((p) => p.hwnd != null);
    if (now - lastWorld >= (perched ? PERCH_WORLD_MS : WORLD_MS)) survey();
  }

  function canShowIrisGift(): boolean {
    return loaded && pet?.move === 'still' && !!senses && !frozen && !bossed
      && !gameHidden && !fullscreen() && unbothered() && !filming() && !away()
      && !holding && !carried && dot === null && !onTimer() && !busy() && !hunt && !game;
  }

  /** Рисуем коробку в окне кошки. Ни фокус, ни положение и состояние самого питомца не меняются. */
  function renderIrisGift(): boolean {
    const pending = irisStatus === 'pending';
    if (!pending && !irisReveal) return false;
    const time = performance.now();
    const frameNo = irisReveal ? Math.floor((time - irisReveal.started) / irisGift.FRAME_MS) : 0;
    if (irisReveal && frameNo >= irisReveal.frames.length) irisReveal = null;
    if (!world || !canShowIrisGift()) return false;
    const next = pending ? irisGift.waitingFrame(time) : irisReveal?.frames[frameNo];
    if (!next) return false;
    if (irisRendered !== next) {
      irisRendered = next;
      head = null;
      if (speakingUntil) hush();
      draw(canvas.getContext('2d')!, next, { ...coat, ...irisGift.BOX_PALETTE });
      canvas.style.cursor = pending ? 'pointer' : '';
      uploadMask(pending ? hitMask(next) : NO_MASK, false);
    }
    const spot = roam.spawn(world);
    placeWindow({ x: Math.round(spot.x), bottom: Math.round(spot.y) });
    return true;
  }

  async function refreshIrisGift() {
    try {
      const status = await invoke<'pending' | 'opened' | null>('iris_gift_status');
      if (status && irisStatus !== 'opened') irisStatus = status;
    } catch (err) {
      console.error(err);
    }
  }

  async function openIrisGift() {
    if (irisStatus !== 'pending' || irisOpening || !canShowIrisGift()) return;
    irisOpening = true;
    try {
      const opened = await invoke<boolean>('open_iris_gift');
      irisStatus = 'opened';
      if (opened) {
        if (world) pet = roam.spawn(world);
        const kit = growing.animsFor(stageNow(Date.now()), fatOn(new Date()));
        const frames = irisGift.revealFrames({ idle: paint(kit.sit.frames[0], breed), happy: paint(kit.petted.frames[0], breed) });
        irisReveal = { started: performance.now(), frames };
        irisOfferPending = true;
      }
      render();
    } catch (err) {
      console.error(err);
    } finally {
      irisOpening = false;
    }
  }

  async function showIrisFrame(fromPicker = false) {
    const hidden = parse(store.get('settings')).hideFromCapture;
    const left = await invoke<number | null>('show_iris_frame', { hidden });
    if (!fromPicker || left === null || !world || !pet || !canShowIrisGift()) return;
    const monitor = roam.monitorOf(world, pet);
    if (!monitor) return;
    const now = Date.now();
    pet = { ...roam.release(pet, world, left - roam.side(monitor) / 2, monitor.work.bottom), facing: 1 };
    rest = 'sit';
    restUntil = now + 5_000;
    render();
    persist(now);
  }

  function uploadMask(mask: number[], moving: boolean) {
    const key = `${moving} ${mask.join(',')}`;
    if (key === lastMask) return;
    lastMask = key;
    invoke('set_hit_mask', { rows: mask, moving }).catch(console.error);
  }

  function render() {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const now = Date.now();
    if (!frozen) live(now);
    if (renderIrisGift()) return;
    if (irisRendered) {
      irisRendered = null;
      canvas.style.cursor = '';
    }
    const next = choose(now);
    if (next !== anim) {
      anim = next;
      tick = 0;
    }
    // жирок по сегодняшней дате: если комп не выключали с октября, кошка всё равно потолстеет
    if (anim) {
      // стадия роста: малыш, подросток или взрослая; в момент роста — мерцает между ними
      const date = new Date(now);
      const rat = isPenny() ? pennyAnimations(date) : null;
      const kit = rat?.anims ?? growing.animsFor(stageNow(now), fatOn(date));
      const { frames } = isPennyExtra(anim) ? (rat?.extra ?? PENNY_EXTRA_ANIMS)[anim] : kit[anim];
      // в момент роста кадр не листается: перерисовка частая, а мигать должна только стадия
      const still = growAt && anim === 'sit';
      // на таймере — калачик рядом с песочными часами, хвост не качается (hourglass.ts)
      const base =
        pomodoro.focusing(focus) && (anim === 'sleep' || anim === 'bed')
          ? focusFrame(kit.sleep.frames, tick, pomodoro.progress(focus, now), anim === 'bed')
          : frames[still ? 0 : tick % frames.length];
      // наряд по календарю: шапка, тыква — на любую позу с головой анфас
      // мышь в зубах — до наряда: наряд перекрывает макушку, по которой её ищут.
      // Наряд за достижение — в остальные дни: праздничный важнее.
      let drawn = isPenny() ? base : dress(gift.carrying(giving) ? withMouse(base) : base, holidays.outfit(new Date()) ?? awards.worn(prize));
      if (still) drawn = growing.sparkle(drawn, now - growAt);
      // окрас — на готовый кадр, но до зеркала: пятна трёхцветной поворачиваются вместе с ней
      if (!isPenny()) drawn = paint(drawn, breed);
      // все позы нарисованы мордой вправо; «з-з-з» — буквы, их не зеркалят
      frame = pet?.facing === -1 && anim !== 'zzz' ? flip(drawn) : drawn;
      if ((edgeRun || windowRun) && !carried) frame = turnFrame(frame, edgeTurn);
      frameBowlLeft = bowlLeft(frame);
      // У Пенни миска видна в своём окне. Встроенный вариант нужен только без координат рабочего стола.
      if (isPenny() && world && (anim === 'hungry' || anim === 'eat')) {
        frame = frame.map((row, y) => Array.from(row, (pixel, x) => onBowl(frame, x, y) ? '.' : pixel).join(''));
      }
      const festive = fireworksAt ? celebrations.fireworks(frame, now - fireworksAt) : frame;
      draw(ctx, festive, isPenny() ? pennyPalette : coat);
    } else {
      frame = [];
      frameBowlLeft = null;
      ctx.clearRect(0, 0, SIZE, SIZE);
    }
    // Rust пропускает клики сквозь всё, что не нарисовано, — сообщаем ему форму кадра, если она сменилась.
    // В пути кошку можно подхватить только с Shift. В полноэкранном режиме клики всегда сквозные.
    const moving = !carried && !!pet && pet.move !== 'still';
    const mask = anim && !fullscreen() && !cursorRun ? hitMask(frame) : NO_MASK;
    uploadMask(mask, moving);
    place();
    if (irisOfferPending && !irisReveal && head && canShowIrisGift()) {
      irisOfferPending = false;
      forced = true;
      speak(t('Покажешь снимок с фотосессии?', 'Will you show me your photo?'), now, null, 22_000, t('Выбрать фото', 'Choose a photo'), { kind: 'iris', value: '' });
    }
    tellBowl();
    tellBed();
    tellLitter();
    tellGift();
    tellPenny(now);
    if (speakingUntil && !forced && dialogueInterrupted()) hush();
  }

  function isPennyExtra(name: AnimName | PennyPose): name is PennyPose {
    return Object.hasOwn(PENNY_EXTRA_ANIMS, name);
  }

  function animDelay(): number {
    if (growAt) return GROW_TICK_MS;
    if (!anim) return AWAY_TICK_MS;
    return isPennyExtra(anim) ? PENNY_EXTRA_ANIMS[anim].ms : (isPenny() ? PENNY_ANIMS : ANIMS[0])[anim].ms;
  }

  /** У каждой анимации свой темп, поэтому таймер заводится заново на каждый кадр. */
  function loop() {
    tick++;
    if (!isPenny()) {
      buzz(Date.now());
      grows(Date.now());
    }
    render();
    // у малыша и подростка темп тот же, что у взрослой (sprite-young.test.ts)
    timer = setTimeout(loop, animDelay());
  }

  /** Какая стадия на экране сейчас. */
  function stageNow(now: number): growing.Stage {
    return growAt ? growing.momentAt(growPath, now - growAt) : growing.shown(growth, stats.together, form);
  }

  /** Начать момент роста: сидит, мерцает между стадиями, звёздочки; облачко — когда «вытянулась». */
  function startGrow(now: number, kind: growing.Moment, path: growing.Stage[]) {
    growAt = now;
    growKind = kind;
    growPath = path;
    growSaid = false;
    clearTimeout(timer);
    timer = setTimeout(loop, GROW_TICK_MS);
  }

  /**
   * Момент роста идёт: доиграл — запомнить, что человек его видел. Взяли на руки, погладили,
   * спрятали «боссом» — момент не засчитан, покажется в другой свободный раз.
   */
  function grows(now: number) {
    if (!growAt) return;
    const el = now - growAt;
    if (bossed || !free() || now < pettedUntil) {
      if (growSaid && speakingUntil) hush();
      growAt = 0;
      return;
    }
    if (!growSaid && el >= growing.momentMs(growPath)) {
      growSaid = true;
      speak(
        growKind === 'power'
          ? t('Смотри, что я теперь умею! Форму можно выбрать в настройках.', 'Look what I can do now! You can pick my form in the settings.')
          : t('Смотри, я подросла!', "Look, I've grown!"),
        now,
      );
    }
    if (el < growing.totalMs(growPath)) return;
    growAt = 0;
    growth = growing.apply(growth, stats.together, growKind);
    persist(now);
    // открытое окно настроек меняет подпись «откроется через…» на ползунок
    if (growth.power) emitTo('settings', 'growth', { growth: growing.save(growth), together: stats.together }).catch(console.error);
  }

  /**
   * Клик по кошке гладит, по миске в её кадре — то же, что клик по окну миски.
   * Потянули с зажатой ЛКМ — берут за шкирку и несут; отпустили — падает на то, что под ней.
   * Пока ест, ЛКМ по ней ничего не делает.
   */
  async function poke(e: PointerEvent) {
    if (gameHidden || fullscreen() || cursorRun) return;
    const r = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * SIZE);
    const y = Math.floor(((e.clientY - r.top) / r.height) * SIZE);
    if (irisRendered) {
      const pixel = irisRendered[y]?.[x];
      if (e.button === 0 && pixel && pixel !== '.') await openIrisGift();
      return;
    }
    if (pet && pet.move !== 'still' && !e.shiftKey) return;
    if (onBowl(frame, x, y)) return bowlClick(e.button, Date.now());
    if (e.button === 2) return void showMenu();
    if (e.button !== 0 || holding) return;
    // ест — не трогать: ни погладить, ни унести от миски недоевшей
    if (Date.now() < eatUntil) return;
    holding = true;
    // шкирка — в CSS px от угла окна: Rust подвинет окно так, чтобы она оказалась под курсором
    const cell = r.width / SIZE;
    const scruff = isPenny() ? PENNY_SCRUFF_AT : SCRUFF_AT;
    const grab = [r.left + scruff[0] * cell, r.top + scruff[1] * cell];
    let drop: { x: number; bottom: number } | null = null;
    try {
      drop = await invoke<{ x: number; bottom: number } | null>('drag_window', { grab });
    } catch (err) {
      console.error(err);
    }
    holding = false;
    const now = Date.now();
    // drop без carried — drag-start обогнал ответ команды; окно всё равно уехало
    if (carried || drop) {
      carried = false;
      lastPlace = '';
      if (drop && pet && world) {
        if (isPenny()) {
          edgeRun = null;
          windowRun = null;
          edgeTurn = 0;
          hunted = false;
        }
        const released = roam.release(pet, world, drop.x, drop.bottom);
        // Первый кадр падения рисуем сразу после отпускания мыши.
        pet = isPenny() ? roam.step(released, world, MOVE_MS)[0] : released;
      }
      // посреди фильма перенесли на другой монитор — значит, кино там
      if (film.active && pet && world) filmScreen = movie.petScreen(world, pet);
      lastMove = now;
      persist(now);
    } else if (focus && pomodoro.focusing(focus)) {
      // спит на таймере: не просыпается и не мурчит — говорит, сколько осталось, тычком это не считается
      forced = true;
      talk = { ...talk, spoke: now };
      speak(pomodoro.leftLine(focus, now), now);
    } else if (!disturb(now)) {
      pettedUntil = now + PETTED_MS;
      stats.petted++;
      // гладят без передышки — это уже тычки (revenge.PESTER_CLICKS)
      if (!isPenny() || settings.pennyCursor) grudge = revenge.poked(grudge, now, Math.random, grudgeMode(), trait().touchy);
      talk = chatter.liked(talk, now);
    }
    render();
  }

  /** Rust сообщил, что кошку потянули: всё, чем была занята, бросает, спящая просыпается. */
  function pickUp() {
    if (!holding) return;
    carried = true;
    stats.carried++;
    eatUntil = groomUntil = pettedUntil = bonkUntil = 0;
    groomOnArrival = false;
    if (hunted && pet) pet = roam.endChase(pet);
    hunted = false;
    disturb(Date.now());
    render();
  }

  /** Настройки сменились здесь или в окне настроек — кошка и миска подстраиваются сразу. */
  function applySettings(s: Settings) {
    const previous = settings;
    settings = s;
    const rat = isPenny();
    feederOn = !rat && s.feeder;
    bedOn = !rat && s.bed;
    // лоток так же: включили — первый поход не сразу; выключили — поход бросит сам (move: canPotty)
    if (s.litter && !litterOn) nextPotty = Date.now() + litter.gap(Math.random);
    litterOn = !rat && s.litter;
    // включили — первая мышь не сразу; выключили — мышь удерёт сама (move: canHunt)
    if (s.hunter && !hunterOn) nextHunt = Date.now() + huntGap();
    hunterOn = !rat && s.hunter;
    hunterArea = s.hunterArea;
    // клубок так же: включили — не сразу, выключили — укатится сам (move: canYarn)
    if (s.yarn && !yarnOn) nextYarn = Date.now() + yarnGap();
    yarnOn = !rat && s.yarn;
    mode = rat ? 'calm' : s.mode;
    if (rat) {
      const now = Date.now();
      if (s.pennyPlay !== previous.pennyPlay) nextPaper = penny.playAt(now, s.pennyPlay, Math.random());
      if (!bowlOn()) mealPending = false;
      if (s.pennyBottle && !previous.pennyBottle) nextDrink = now + 4 * 60_000;
      if (s.pennyNibble && !previous.pennyNibble) nextNibble = now + 8 * 60_000;
      if (s.pennyCursor !== previous.pennyCursor) {
        nextCursor = s.pennyCursor ? now + pennyCursor.gap(Math.random()) : Infinity;
        if (!s.pennyCursor) {
          grudge = { ...revenge.fresh(), last: grudge.last };
          stopPennyCursor();
        }
      }
      refreshPennyHome();
    }
    // новая тема — первый факт или новость про неё скоро, а не через час-три
    if (s.topics.some((x) => !topics.includes(x))) talk = chatter.topicAdded(talk, new Date(), Math.random);
    topics = s.topics;
    // трей и его подсказка тоже зовут питомца по имени
    if (nameOf(s) !== petName) invoke('name_pet', { name: nameOf(s), penny: rat }).catch(console.error);
    petName = nameOf(s);
    reviewsOn = s.reviews;
    form = rat ? 'adult' : s.form;
    gameWindow = s.gameWindow;
    syncGameVisibility();
    applyScale(rat ? 100 : s.spriteScale);
    tellUpdates(s.updates);
    // ленты новых тем качаются сразу, а не когда кошка соберётся рассказать
    invoke('news_topics', { topics: [...topics] }).catch(console.error);
    // игры и серии: Rust сам решает, что качать; выключили — отложенное про запас не скажем
    const releases = releasesSetup(s);
    releasesOn = releases.steam || releases.anime !== '';
    if (held?.link && !(held.topic === 'игры' ? releases.steam : releases.anime)) held = null;
    invoke('releases_setup', releases).catch(console.error);
    if (s.chatter !== chatterLevel || s.breed !== breed) {
      chatterLevel = s.chatter;
      setBreed(s.breed);
      talk = chatter.retime(talk, chatterLevel, Date.now(), Math.random, trait().talky);
    }
    invoke('set_capture_hidden', { hidden: s.hideFromCapture }).catch(console.error);
    tellBowl();
    tellBed();
    tellLitter();
  }

  function syncSettings(s: Settings) {
    if (!loaded || switching) {
      switchPending = s;
      return;
    }
    if (frozen) return;
    if (s.pet === settings.pet) {
      applySettings(s);
      render();
    } else void swapPet(s);
  }

  async function swapPet(next: Settings) {
    switching = true;
    persist(Date.now());
    frozen = true;
    stopPennyCursor();
    if (speakingUntil) hush();
    await store.flush();
    const selected = switchPending ?? next;
    switchPending = null;
    if (selected.pet === settings.pet) {
      switching = frozen = false;
      syncSettings(selected);
      return;
    }
    try {
      sessionStorage.setItem('deskpartner-pet-swap', JSON.stringify({ focus, bossed }));
    } catch { /* The current timer is transient if the webview has disabled local storage. */ }
    if (isPenny()) {
      await propsOpening?.catch(console.error);
      await invoke('close_penny_props').catch(console.error);
    }
    await Promise.all(['stats', 'guide', 'whats-new'].map((label) =>
      emitTo(label, 'pet-changed').catch(console.error),
    ));
    window.location.reload();
  }

  function restoreSwap() {
    try {
      const key = 'deskpartner-pet-swap';
      const raw = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (!raw) return;
      const state = JSON.parse(raw) as { focus: pomodoro.Pomodoro | null; bossed: boolean };
      focus = state.focus;
      bossed = state.bossed;
    } catch { /* Startup also works without a previous webview session. */ }
  }

  async function openProfile(): Promise<Store> {
    for (;;) {
      const raw = await invoke<string | null>('load_state', { key: 'settings' }).catch(() => null);
      const selected = parse(raw).pet;
      const opened = await open(tauriBackend(invoke, selected), selected === 'cat' ? localLegacy() : undefined);
      if (parse(opened.get('settings')).pet === selected) return opened;
    }
  }

  async function updateSettings(patch: Partial<Settings>) {
    try {
      const s = parse(await invoke<string>('update_settings', { patch }));
      syncSettings(s);
      await emitTo('settings', 'settings', s);
    } catch (error) {
      console.error(error);
    }
  }

  /** Сменили окрас: палитра считается один раз здесь, а не на каждом кадре. */
  function setBreed(b: Breed) {
    breed = b;
    coat = palette(b);
  }

  /** Галочка «проверять обновления» — в update.rs; в ответ уже найденная версия, если есть. */
  function tellUpdates(on: boolean) {
    invoke<string | null>('set_updates', { on })
      .then((v) => {
        if (v) updateTo = v;
      })
      .catch(console.error);
  }

  /**
   * Поставить обновление (пункт в меню кошки или в трее): дописать всё на диск, как перед переносом
   * папки, и отдать Rust. Установщик закроет программу и сам откроет новую версию.
   */
  async function installUpdate() {
    if (frozen || !updateTo) return;
    persist(Date.now());
    frozen = true;
    stopPennyCursor();
    await store.flush();
    invoke('install_update').catch((e) => {
      console.error(e);
      frozen = false;
      speak(t('Обновиться не вышло, попробуй позже.', "The update didn't work, try again later."), Date.now());
    });
  }

  /** Галочка в ПКМ-меню: сохранить, применить и показать открытому окну настроек. */
  function toggle(field: 'feeder' | 'bed' | 'litter' | 'hideFromCapture' | 'hunter' | 'hunterArea' | 'yarn' | 'pennyBowl' | 'pennyHouse' | 'pennyBottle' | 'pennyHammock' | 'pennyNibble') {
    if (frozen) return;
    const value = field === 'hunterArea' ? settings.hunterArea === 'screen' ? 'taskbar' : 'screen' : !settings[field];
    void updateSettings({ [field]: value });
  }

  /** ПКМ по кошке — своё меню (menu.rs): фокус у человека не забирает, выбор приходит событием menu-pick. */
  function showMenu() {
    if (gameHidden || fullscreen()) return;
    const s = settings;
    const known = tally.days(stats.since, Date.now());
    const items = [
      // шапка с именем: назвали — ведёт в статистику, нет — в настройки, где имя и дают
      petName
        ? { id: 'about', text: petName, hint: t(`знакомы ${count(known, ['день', 'дня', 'дней'], ['day', 'days'])}`, `friends for ${count(known, ['день', 'дня', 'дней'], ['day', 'days'])}`) }
        : { id: 'about', text: t('Без имени', 'No name'), hint: t('назвать — в настройках', 'name her in settings') },
      { separator: true },
      ...(updateTo
        ? [{ id: 'update', text: t(`Обновить до ${updateTo}`, `Update to ${updateTo}`), hint: t('перезапустится сама', 'restarts by itself') }, { separator: true }]
        : []),
      {
        id: 'news',
        text: t('Расскажи новость', 'Tell me the news'),
        hint: topics.length ? t('по выбранным темам', 'on your topics') : t('сначала выбери темы', 'pick topics first'),
      },
      // «Фокус N минут» с ползунком «Таймер» под ним, а пока идёт — «Отменить фокус» с остатком минут
      pomodoro.menuEntry(focus, Date.now(), s.focusMin),
      { separator: true },
      ...(isPenny() ? [
        { id: 'penny-call', text: t('Пенни!', 'Penny!'), hint: t('позови три раза', 'call three times') },
        { id: 'penny-paper', text: t('Пошуршать бумажкой', 'Rustle some paper') },
        { id: 'penny-treat', text: t('Угостить', 'Offer a treat') },
        { id: 'penny-frame', text: t('Дать погрызть', 'Give her something to nibble') },
      ] : [{
        id: 'feeder',
        text: t('Кормушка', 'Feeder'),
        checked: s.feeder,
        hint: s.feeder ? t('клик по миске — про запас', 'click the bowl to stock up') : t('клик по миске — покормить сейчас', 'click the bowl to feed now'),
      },
      { id: 'bed', text: t('Лежак', 'Bed'), checked: s.bed, hint: t('тащи мышью, как и миску', 'drag it like the bowl') },
      { id: 'litter', text: t('Лоток', 'Litter box'), checked: s.litter, hint: t('ПКМ по лотку — убрать или поменять', 'right-click it to scoop or change') },
      { id: 'hunter', text: t('Охотник', 'Hunter'), checked: s.hunter, hint: t('иногда пробегает мышь', 'a mouse runs by now and then') },
      // в меню нет радиокнопок: область — галочкой, снятая — панель задач
      { id: 'hunterArea', text: t('Мышь по всему экрану', 'Mouse on the whole screen'), checked: s.hunterArea === 'screen', hint: t('иначе — по панели задач', 'otherwise along the taskbar') },
      { id: 'yarn', text: t('Клубок', 'Yarn'), checked: s.yarn, hint: t('раз в час-два катает по панели задач', 'rolls it along the taskbar every hour or two') },
      ]),
      { id: 'hideFromCapture', text: t('Прятать от записи экрана', 'Hide from screen capture'), checked: s.hideFromCapture },
      { id: 'laser', text: isPenny() ? t('Лакомство на курсоре', 'Treat on the pointer') : t('Лазерная указка', 'Laser pointer'), checked: dot !== null, hint: t('или зажать Ctrl, Esc выключает', 'or hold Ctrl, Esc turns it off') },
      { separator: true },
      ...(irisStatus === 'opened' ? [{
        id: 'iris',
        text: irisHasPhoto ? t('Портрет от IRIS…', 'Portrait from IRIS…') : t('Добавить радужку…', 'Add an iris photo…'),
      }] : []),
      { id: 'stats', text: t('Статистика…', 'Stats…') },
      { id: 'settings', text: t('Настройки…', 'Settings…') },
    ];
    invoke('open_menu', { owner: 'pet', items }).catch(console.error);
  }

  function menuPick(pick: string) {
    // у пункта с ползунком выбор приходит с числом: «focus:40» — фокус на 40 минут
    const [id, n] = picked(pick);
    if (id === 'feeder' || id === 'bed' || id === 'litter' || id === 'hideFromCapture' || id === 'hunter' || id === 'hunterArea' || id === 'yarn') toggle(id);
    else if (id === 'penny-paper') requestPenny('paper');
    else if (id === 'penny-frame') requestPenny('frame');
    else if (id === 'penny-treat') requestPenny(settings.pennyStash && Math.random() < 0.45 ? 'stash' : 'treat');
    else if (id === 'penny-call') callPenny();
    else if (id === 'laser') invoke('set_laser', { on: dot === null }).catch(console.error);
    else if (id === 'settings') invoke('open_settings').catch(console.error);
    else if (id === 'stats') invoke('open_stats').catch(console.error);
    else if (id === 'iris') invoke('show_iris_portrait').catch(console.error);
    else if (id === 'update') installUpdate();
    // без тем рассказывать нечего — ведём туда, где их выбирают
    else if (id === 'news' && topics.length) newsNow();
    else if (id === 'news') invoke('open_settings').catch(console.error);
    else if (id === 'about') invoke(petName ? 'open_stats' : 'open_settings').catch(console.error);
    else if (id === 'focus') startFocus(n);
    else if (id === 'focus-cancel') cancelFocus();
  }

  function callPenny() {
    const now = Date.now();
    if (!isPenny() || !pet || !world || !free() || pennyBlocked(now, false)) return;
    if (now - lastCalled > 20_000) callCount = 0;
    lastCalled = now;
    if (++callCount < 3) return;
    callCount = 0;
    const surface = roam.surfaces(world).find((s) => s.id === pet?.on);
    const cursor = world.cursor;
    if (!surface || !cursor || surface.strip) return;
    const margin = roam.side(world.monitors[surface.monitor]) / 2 + roam.EDGE_GAP;
    const min = surface.left + margin;
    const max = surface.right - margin;
    if (max < min) return;
    const x = Math.max(min, Math.min(cursor.x, max));
    pet = roam.goTo(pet, world, { surface: surface.id, x });
  }

  /**
   * «Фокус N минут» из меню кошки или трея: всё бросает и засыпает на таймере (live), облачко
   * убирает сразу. `minutes` — с ползунка; нет — прошлая длина из настроек. Новая длина
   * запоминается (как галочка в меню — с окном настроек заодно), трею — срок и длина, чтобы
   * пункт стал «Отменить фокус» с остатком минут, а после — «Фокус N минут» с этой же длиной.
   */
  function startFocus(minutes?: unknown) {
    if (frozen) return;
    const m = minutes === undefined || minutes === null ? settings.focusMin : pomodoro.focusMinutes(minutes);
    if (m !== settings.focusMin) void updateSettings({ focusMin: m });
    focus = pomodoro.start(Date.now(), m);
    pettedUntil = 0;
    if (speakingUntil) hush();
    invoke('set_focus', { until: focus.until, minutes: m }).catch(console.error);
    render();
  }

  /** «Отменить фокус»: просыпается без обид, как после разблокировки экрана; фокус не засчитан. */
  function cancelFocus() {
    if (!pomodoro.focusing(focus)) return;
    focus = null;
    invoke('set_focus', { until: 0 }).catch(console.error);
    if (sleepy.mood(nap) === 'asleep' && !carried) {
      nap = sleepy.stir(nap);
      sleepPose = null;
    }
    if (speakingUntil) hush();
    persist(Date.now());
    render();
  }

  /** Облачко «Перерыв!» висит 5 с: позвала и ушла, перерыв (breakMs) идёт дальше без него. */
  const OFFER_MS = 5_000;

  /**
   * Облачко «Перерыв! Поиграем?» с кнопкой «Лазер». Ждёт, пока человеку можно мешать: созвон, игра
   * на весь экран, «не мешать», экран заблокирован — не сейчас; не дождалось за OFFER_WAIT_MS —
   * перерыв кончается молча (pomodoro.step). Голодная сначала просит покормить.
   */
  function breakTime(now: number) {
    if (!focus || !pomodoro.offerDue(focus) || frozen || bossed || carried || !head || away() || onCall()) return;
    if ((senses?.quiet ?? 'no') !== 'no' || sleepy.mood(nap) !== 'awake') return;
    forced = true;
    // после облачка — обычная тишина, чтобы следом не заговорила сама
    talk = { ...talk, spoke: now };
    speak(pomodoro.offerLine(bowlOn() && (isHungry(belly) || mealPending)), now, null, OFFER_MS,
      isPenny() ? t('Лакомство', 'Treat') : pomodoro.offerAct());
    focus = pomodoro.offered(focus, now);
  }

  /** Разблокировали экран: спала, пока человека не было, — просыпается без обид и радуется. */
  function unlocked(now: number) {
    const long = now - lockedAt >= LOCK_JOY_MS;
    lockedAt = 0;
    graceUntil = now + UNLOCK_GRACE_MS;
    if (carried || sleepy.mood(nap) !== 'asleep' || pomodoro.focusing(focus)) return;
    nap = sleepy.stir(nap);
    sleepPose = null;
    if (long) pettedUntil = now + JOY_MS;
    persist(now);
  }

  async function sense() {
    try {
      // До первого движения мыши трекер считает человека отошедшим, а сон липкий: без этого
      // кошка засыпала бы на NAP_MS прямо на старте. Скучать начинает, только увидев человека.
      senses = await invoke<Senses>('senses');
      seenHuman ||= !senses.idle;
      if (loaded && senses.input) {
        stats = tally.absorb(stats, lastInput, senses.input);
        lastInput = senses.input;
      }
      watch(Date.now(), senses);
      syncGameVisibility();
      const locked = senses.quiet === 'away';
      if (locked && !lockedAt) lockedAt = Date.now();
      if (!locked && lockedAt) unlocked(Date.now());
      // заблокировал экран — точно отошёл, кошка засыпает сразу; за фильмом человек не трогает мышь — это не «отошёл»
      humanIdle = locked || (seenHuman && senses.idle && !film.active && Date.now() >= graceUntil);
      const hid = calls.onCall(hide);
      hide = calls.step(hide, senses.call ?? false, Date.now());
      if (calls.onCall(hide) && !hid) stats.calls++;
      // созвон начался — облачко убрать сразу, даже проверочное из трея
      if (onCall() && speakingUntil) hush();
      // важная программа дня нужна, только пока кошка в обиде
      if (!isPenny() && revenge.holds(grudge, Date.now())) topApp = await invoke<string | null>('top_app');
    } catch (e) {
      console.error(e);
    }
    breakTime(Date.now());
    party(Date.now());
    if (!isPenny()) {
      boast(Date.now());
      flyBy(Date.now());
    }
    chat(Date.now());
  }

  /** Окну статистики — достижения: полученные, ближайшие и наряд. Окно закрыто — событие никуда не уйдёт. */
  function sendAwards() {
    emitTo('stats', 'awards', prize).catch(console.error);
  }

  /** Окну статистики — подарок, как в файле: есть ли трофей и спрятан ли (кнопка «Показать/Спрятать»). */
  function sendGift() {
    emitTo('stats', 'gift', gift.save(present)).catch(console.error);
  }

  /**
   * Новое достижение: сверить со статистикой и сказать одним облачком — в общем лимите, как
   * обычные реплики: пауза в работе, кошка свободна, после прошлого облачка прошло GAP_MS.
   * Не вышло — достижение ждёт в prize.unsaid, а не теряется.
   */
  function boast(now: number) {
    if (!loaded) return;
    const was = prize;
    prize = awards.check(prize, stats, now);
    if (prize !== was) {
      sendAwards();
      persist(now);
    }
    if (!prize.unsaid.length || frozen || bossed || speakingUntil || flyAt || film.active || !senses || !head) return;
    const pause = !senses.idle && !senses.typing && (senses.quiet ?? 'no') === 'no';
    if (!pause || now - talk.spoke < chatter.GAP_MS || !free() || !unbothered()) return;
    const due = awards.herald(prize);
    if (!due) return;
    prize = due[0];
    talk = { ...talk, spoke: now };
    speak(due[1], now);
  }

  function appearance(): cards.Appearance { return { name: petName, breed, form, growth }; }

  function sendCards() {
    const recap = cardsRequested ? wrapped.week(pages, cardsRequested, Date.now()) : null;
    const card = recap ? cards.weekCard(cards.snapshot(appearance(), stats, prize, Date.now()), recap) : null;
    emitTo('stats', 'cards', { appearance: appearance(), celebrations: festivities, open: cardsRequested !== null, card }).catch(console.error);
    cardsRequested = null;
  }

  function cancelInvitation(now: number) {
    if (invitation?.kind === 'anniversary') {
      festivities = celebrations.defer(festivities, now);
      store.set('celebrations', celebrations.save(festivities));
    }
    invitation = null;
  }

  /** Для начала нужна пауза с человеком. Начавшуюся сценку не прерываем лишь из-за idle. */
  function partyQuiet(start = true): boolean {
    return !!senses && celebrations.quiet({ loaded: loaded && !frozen, free: free(), hidden: bossed,
      focus: onTimer(), film: filming(), call: onCall(), game: !!senses.game, typing: senses.typing,
      idle: start && senses.idle, quiet: quietNow() });
  }

  function answerInvitation(answer: { id: string; accept: boolean }) {
    const now = Date.now();
    if (!celebrations.matches(invitation, answer?.id, now)) return;
    const offer = invitation;
    invitation = null;
    speakingUntil = 0; forced = false; voteFor = null;
    if (!answer.accept) {
      hush();
      if (offer.kind === 'anniversary') festivities = celebrations.defer(festivities, now);
      persist(now);
      return;
    }
    if (offer.kind === 'laser') { hush(); invoke('set_laser', { on: true }).catch(console.error); return; }
    if (offer.kind === 'iris') { hush(); invoke('show_iris_portrait').catch(console.error); return; }
    if (isPenny()) return;
    if (offer.kind === 'week') {
      hush();
      cardsRequested = String(offer.value);
      invoke('open_stats').catch(console.error);
      return;
    }
    if (!partyQuiet(false)) { hush(); festivities = celebrations.defer(festivities, now); persist(now); return; }
    const accepted = celebrations.accept(festivities, stats, offer, answer.id, now, cards.snapshot(appearance(), stats, prize, now));
    if (!accepted) { hush(); return; }
    [festivities, stats] = accepted;
    fireworksAt = now;
    cakeUntil = now + celebrations.FIREWORK_MS;
    talk = { ...talk, spoke: now };
    speak(t('С годовщиной! Мой подарок — в «Статистика → Открытки». Спасибо, что ты рядом. Мур.', 'Happy anniversary! My gift is in Stats → Cards. Thank you for being here. Purr.'), now);
    persist(now);
    sendCards();
    render();
  }

  /** Праздники и итоги ждут спокойной паузы; начавшаяся работа сразу убирает сценку. */
  function party(now: number) {
    if (isPenny()) return;
    const invited = invitation?.kind === 'week' || invitation?.kind === 'anniversary';
    if ((invited || now < cakeUntil || fireworksAt) && !partyQuiet(false)) {
      if (speakingUntil) hush();
      cakeUntil = 0; fireworksAt = 0;
      render();
    }
    if (fireworksAt && now - fireworksAt >= celebrations.FIREWORK_MS) fireworksAt = 0;
    if (speakingUntil || flyAt || growAt || now < cakeUntil || !head || !partyQuiet() || now - talk.spoke < chatter.GAP_MS) return;
    const year = celebrations.due(festivities, stats, now);
    if (year !== null) {
      // Даже перезапуск посреди неотвеченного приглашения не повторит его в тот же день.
      festivities = celebrations.defer(festivities, now);
      talk = { ...talk, spoke: now };
      persist(now);
      speak(t('Ты тут? У нас уже годовщина. У меня есть кое-что для тебя.', 'Are you here? It is our anniversary. I have something for you.'), now, null, celebrations.INVITE_MS, t('Я тут', 'I am here'), { kind: 'anniversary', value: year });
      return;
    }
    const due = holidays.celebrate(stats, now, false);
    if (due) {
      [stats] = due;
      cakeUntil = now + CAKE_MS;
      talk = { ...talk, spoke: now };
      speak(due[1], now);
      persist(now);
      return;
    }
    // Рост сохраняет прежнюю демонстрацию, но тоже ждёт спокойного момента.
    const m = growing.due(growth, stats.together);
    if (m) { startGrow(now, m, growing.steps(growth, stats.together, m)); return; }
    const week = wrapped.latest(pages, now);
    if (week && week.start > festivities.weekly) {
      festivities = { ...festivities, weekly: week.start };
      talk = { ...talk, spoke: now };
      persist(now);
      speak(t('Я собрала нашу неделю в открытку. Посмотрим?', 'I made a card of our week. Shall we look?'), now, null, celebrations.INVITE_MS, t('Посмотрим', 'Show me'), { kind: 'week', value: week.start });
    }
  }

  onMount(() => {
    let alive = true;
    const win = getCurrentWebviewWindow();
    restoreSwap();
    let moving: ReturnType<typeof setInterval> | undefined;
    // Сначала память и мир, потом первый кадр: иначе кошка мелькнёт там, где окно поставил Rust, и перепрыгнет.
    // Ставим туда, где оставили; запустили, пока она в отлучке или в обиде, — она сразу за краем.
    // Старые записи из localStorage переезжают в папку данных один раз, при первом открытии.
    const uniris = win.listen('iris-gift-ready', () => void refreshIrisGift());
    const unirisPhoto = win.listen('iris-photo-saved', () => {
      irisHasPhoto = true;
      void showIrisFrame(true).catch(console.error);
    });
    const unirisRemoved = win.listen('iris-photo-removed', () => { irisHasPhoto = false; });
    const unirisFrame = win.listen('iris-frame-enabled', () => void showIrisFrame().catch(console.error));
    const irisLoaded = uniris.then(refreshIrisGift, refreshIrisGift);
    const profile = openProfile();
    const unprops = win.listen<PropLabel>('penny-prop-ready', (e) => {
      if (!propLabels.includes(e.payload)) return;
      propValues.delete(e.payload);
      if (loaded) tellPenny(Date.now());
    });
    const unpropDrop = win.listen<{ kind: penny.Decor; x: number; bottom: number }>('penny-prop-drop', ({ payload }) =>
      dropPennyDecor(payload.kind, payload.x, payload.bottom),
    );
    const unpropGrab = win.listen<penny.Decor>('penny-prop-grab', ({ payload }) => grabPennyDecor(payload));
    Promise.all([profile, survey(), irisLoaded, unprops]).then(([opened]) => {
      if (!alive) return;
      store = opened;
      const initial = parse(store.get('settings'));
      nextPotty = Date.now() + litter.gap(Math.random);
      applySettings(initial);
      applyScale(isPenny() ? 100 : settings.spriteScale, true);
      nextHunt = Date.now() + huntGap();
      nextYarn = Date.now() + yarnGap();
      // имя — репликам и трею; иначе после перезапуска кошка безымянная, пока не тронешь настройки
      invoke('name_pet', { name: petName, penny: isPenny() }).catch(console.error);
      // трей показывает «Фокус N минут» с прошлой длиной, а не с 25 по умолчанию
      invoke('set_focus', { until: pomodoro.focusing(focus) ? focus!.until : 0, minutes: settings.focusMin }).catch(console.error);
      if (isPenny()) {
        propsRequested = true;
        propsOpening = invoke('open_penny_props', { captureHidden: settings.hideFromCapture });
        void propsOpening.then(() => {
          if (alive) tellPenny(Date.now());
        }).catch(console.error);
        const now = Date.now();
        nextPaper = penny.playAt(now, settings.pennyPlay, Math.random());
        nextDrink = now + 4 * 60_000;
        nextNibble = now + 8 * 60_000;
        idleLookAt = now + 2500;
        stash = penny.readStash(store.get('stash'));
        decorPlaces = penny.readDecor(store.get('decor'));
        refreshPennyHome();
      }
      talk = chatter.load(store.get('talk'), Date.now(), chatterLevel, Math.random, trait().talky);
      bowlPlace = loadPlace('bowl');
      bedPlace = loadPlace('bed');
      litterPlace = loadPlace('litter');
      box = litter.loadBox(store.get('litter'));
      present = gift.load(isPenny() ? null : store.get('gift'));
      // Rust создаёт окна спрятанными от записи экрана; выключил человек галочку — показываемся
      invoke('set_capture_hidden', { hidden: settings.hideFromCapture }).catch(console.error);
      const savedBelly = store.get('belly');
      belly = isPenny() && !savedBelly ? { ...fresh(), sinceMeal: 0 } : load(savedBelly);
      nap = sleepy.load(store.get('sleep'));
      stats = tally.load(store.get('stats'), Date.now());
      prize = awards.load(store.get('awards'));
      loaded = true;
      // записи о росте нет, а статистика или сытость есть — обновились со старой версии: кошка взрослая
      growth = growing.load(store.get('growth'), store.get('stats') !== null || store.get('belly') !== null);
      if (!isPenny()) festivities = celebrations.load(store.get('celebrations'));
      grudge = revenge.load(store.get('revenge'), Date.now());
      if (world) pet = roam.restore(world, loadSpot(), away());
      // дневник: вчерашний день, если программу закрыли до полуночи, запишется прямо сейчас
      today = diary.load(store.get('day'), chatter.dayKey(new Date()), stats);
      pages = diary.loadList(store.get('diary'));
      turnPage(Date.now());
      lastMove = Date.now();
      render();
      if (irisStatus === 'opened') {
        void invoke<boolean>('iris_has_photo').then((hasPhoto) => {
          irisHasPhoto = hasPhoto;
          if (hasPhoto) return showIrisFrame();
        }).catch(console.error);
      }
      timer = setTimeout(loop, animDelay());
      moving = setInterval(move, MOVE_MS);
      if (switchPending) {
        const queued = switchPending;
        switchPending = null;
        syncSettings(queued);
      }
    }).catch(console.error);
    sense();
    const id = setInterval(sense, SENSES_MS);
    // «Новый котик» в трее: только взамен сбежавшего, живую кошку не подменяет; статистика остаётся
    const unlisten = listen('adopt', () => {
      if (isPenny() || frozen || !belly.gone) return;
      belly = fresh();
      nap = sleepy.fresh();
      // новый котик — снова малыш, счёт с нынешнего общего времени; форма — снова своя
      growth = growing.fresh(stats.together);
      growAt = 0;
      if (settings.form !== 'adult') void updateSettings({ form: 'adult' });
      comeBack(Date.now());
      persist(Date.now());
      render();
    });
    // Rust заметил, что курсором трясут над кошкой: будит так же, как клик, но не гладит
    const unshake = listen('shake', () => {
      if (!cursorRun && disturb(Date.now())) render();
    });
    const unclick = win.listen<{ button: number }>('bowl-click', (e) => bowlClick(e.payload.button, Date.now()));
    // окна миски и лежака открылись позже кошки — расскажем им всё ещё раз
    const unhello = win.listen('bowl-hello', () => {
      lastBowl = '';
      tellBowl();
    });
    const unbedHello = listen('bed-hello', () => {
      lastBed = '';
      tellBed();
    });
    const unbowlDrop = win.listen<{ x: number; bottom: number }>('bowl-drop', (e) => putDown('bowl', e.payload.x, e.payload.bottom));
    const unbedDrop = listen<{ x: number; bottom: number }>('bed-drop', (e) => putDown('bed', e.payload.x, e.payload.bottom));
    // лежак потащили из-под спящей кошки — будит, как клик
    const unbedGrab = listen('bed-grab', () => {
      if (pet && world && roam.atBed(pet, world, bedPlace) && disturb(Date.now())) render();
    });
    // окно лотка — так же, как лежака
    const unlitterHello = listen('litter-hello', () => {
      lastLitter = '';
      tellLitter();
    });
    const unlitterDrop = listen<{ x: number; bottom: number }>('litter-drop', (e) => putDown('litter', e.payload.x, e.payload.bottom));
    // лоток выдернули из-под кошки — передумала; по дороге к нему — пойдёт туда, где бросят
    const unlitterGrab = listen('litter-grab', () => {
      if (!potty || !litter.owns(potty) || !pet || !world || !roam.atLitter(pet, world, litterPlace)) return;
      potty = litter.drop(potty);
      render();
    });
    // ПКМ по лотку (Thing.svelte): «Убрать» — комочки, «Поменять» — весь наполнитель
    const unscoop = listen('litter-scoop', () => {
      box = litter.scoop(box);
      persist(Date.now());
      tellLitter();
    });
    const unchange = listen('litter-change', () => {
      box = litter.change();
      persist(Date.now());
      tellLitter();
    });
    // окно подарка — так же, как лотка
    const ungiftHello = listen('gift-hello', () => {
      lastGift = '';
      tellGift();
    });
    const ungiftDrop = listen<{ x: number; bottom: number }>('gift-drop', (e) => putDown('gift', e.payload.x, e.payload.bottom));
    // ПКМ по подарку (Thing.svelte): «Принять» — мурлычет, мышка остаётся трофеем. Занята или спит —
    // просто трофей, без мурлыканья
    const unaccept = listen('gift-accept', () => {
      const now = Date.now();
      if (present.state !== 'given' || taking()) return;
      present = gift.accept(present);
      if (giving?.phase === 'wait') giving = null;
      if (!giving && pet && (pet.move === 'still' || pet.move === 'walk') && canGift(now)) {
        [giving, pet] = gift.thank(pet, now);
        giftSay(gift.purrLine(), now);
      }
      persist(now);
      render();
    });
    // «Спрятать подарок» (ПКМ по трофею, окно статистики) и «Показать подарок» (окно статистики): без
    // обиды, место помнится; показанный встаёт на свою опору, а нет её — падает ниже
    const setGift = (next: gift.Gift) => {
      if (next === present) return;
      present = next;
      resettle();
      lastGift = '';
      persist(Date.now());
      sendGift();
      render();
    };
    const ungiftHide = listen('gift-hide', () => setGift(gift.hide(present)));
    const ungiftShow = listen('gift-show', () => setGift(gift.show(present)));
    // «Убрать»: ждущий подарок — обижается, уносит мышь за край, ест там и спит. Не может пойти (спит,
    // за краем, занята) — подарок просто пропадает. Трофей навсегда не убирают — он прячется, без обиды
    const unremove = listen('gift-remove', () => {
      const now = Date.now();
      if (!gift.lying(present) || taking()) return;
      const [next, hurt] = gift.refuse(present);
      if (!hurt) return setGift(next);
      if (giving?.phase === 'wait') giving = null;
      const back = !giving && pet && world && canGift(now) ? gift.takeBack(world, pet, present.place, now) : null;
      if (back) {
        [giving, pet] = back;
        giftSay(gift.hurtLine(), now);
      } else present = next;
      persist(now);
      render();
    });
    // «Позвать питомца» в трее. Досыпает за краем в обиде — прощает и приходит оттуда же
    // (вход сделает live()); ушедшую за едой и пропавшую зов не вернёт. Дома зов ничего не
    // делает: позвали дважды — не телепортируется; с отключённого монитора и так снимет roam.
    const uncall = listen('call', () => {
      if (isPenny() && sleepy.mood(nap) !== 'away') {
        callPenny();
        return;
      }
      if (sleepy.mood(nap) !== 'away') return;
      nap = sleepy.call(nap);
      sleepPose = null;
      persist(Date.now());
      render();
    });
    // пункт есть только в трее dev-сборки (lib.rs, debug_assertions)
    const unsay = listen('dev-say', sayNow);
    const unpenny = import.meta.env.DEV ? win.listen<penny.SceneKind | 'cursor'>('dev-penny', ({ payload }) => {
      if (!isPenny()) return;
      if (payload === 'cursor') {
        if (cursorRun) return void reportScene('cursor', 'running');
        cursorDevUntil = Date.now() + 20_000;
        cursorRetryAt = 0;
        if (cursorApproach) cursorApproach.forced = true;
        reportScene('cursor', cursorApproach ? 'approaching' : 'queued');
        if (sleepy.mood(nap) === 'asleep') {
          nap = sleepy.stir(nap);
          sleepPose = null;
          render();
        }
      } else if (penny.SCENES.includes(payload)) requestPenny(payload, true);
    }) : null;
    // «Проголодаться» оттуда же: к миске она пойдёт сама, как проголодавшаяся по часам, — спящая после пробуждения
    const unhungry = listen('dev-hungry', () => {
      belly = starve(belly);
      persist(Date.now());
      render();
    });
    // «Охотник» оттуда же: выключен — включает; мышь выбегает сразу, спящую кошку — дождётся
    const unhunter = listen('dev-hunter', () => {
      if (!hunterOn) toggle('hunter');
      nextHunt = 0;
      huntNow = true;
    });
    // «Клубок» из трея dev-сборки: выключен — включает; выносит сразу, как кошка свободна
    const unyarn = listen('dev-yarn', () => {
      if (!yarnOn) toggle('yarn');
      nextYarn = 0;
      yarnNow = true;
    });
    const unnews = listen('dev-news', newsNow);
    // «Лоток» оттуда же: выключен — включает; идёт в него, как только свободна
    // «Муха» оттуда же: сразу, мимо редкости и паузы человека — была бы кошка свободна
    const unfly = listen('dev-fly', () => {
      if (!bossed && !flyAt && free()) startFly(Date.now());
    });
    // «Подарок» оттуда же: заново, мимо 2400 часов и «раз за жизнь»; пока мышка лежит — не дарит.
    // Трофей на виду — гордо пройдётся у него, как только будет свободна
    const ungift = listen('dev-gift', () => {
      if (giving) return;
      if (present.state === 'kept' && gift.shown(present)) nextProud = 0;
      if (gift.lying(present)) return;
      present = gift.fresh();
      giftNow = true;
    });
    // «Рост» оттуда же: момент, который пора показать; не пора — просто показать малыша, подростка и взрослую
    const ungrow = listen('dev-grow', () => {
      if (bossed || growAt || !free()) return;
      const m = growing.due(growth, stats.together);
      startGrow(Date.now(), m ?? 'grow', m ? growing.steps(growth, stats.together, m) : [0, 1, 2]);
    });
    const unlitter = listen('dev-litter', () => {
      if (!litterOn) toggle('litter');
      nextPotty = 0;
      pottyNow = true;
    });
    // «Месть» оттуда же: обида сразу, мимо режима, шанса и перезарядки; «не мешать» и созвон — не мимо
    const unrevenge = listen('dev-revenge', () => {
      grudge = revenge.dare(grudge, Date.now());
      revengeNow = true;
    });
    // нашлась версия новее (update.rs): пункт в меню; ставить зовут и из трея
    // «Фокус N минут» и «Отменить фокус» из трея (lib.rs) — то же, что в меню кошки; длину трей
    // шлёт с ползунка своего меню
    const unfocus = listen<number>('focus', (e) => startFocus(e.payload));
    const unfocusCancel = listen('focus-cancel', cancelFocus);
    const unupdate = listen<string>('update', (e) => {
      updateTo = e.payload;
    });
    const uninstall = listen('update-install', installUpdate);
    // окно настроек уже сохранило файл; кеш обновляем, чтобы следующая галочка в меню не затёрла его старьём
    // Слушаем своим окном: глобальный listen поймал бы и наш же emitTo('settings', 'settings').
    const unsettings = win.listen<Settings>('settings', (e) => {
      syncSettings(e.payload);
    });
    // Перед переносом папки: дописать всё и замолчать. Удачный перенос перезапустит программу,
    // неудачный пришлёт thaw.
    const unfreeze = win.listen('freeze', async () => {
      persist(Date.now());
      frozen = true;
      stopPennyCursor();
      await store.flush();
      emitTo('settings', 'frozen').catch(console.error);
    });
    const unthaw = win.listen('thaw', () => {
      frozen = false;
    });
    const unpick = win.listen<{ id: string }>('menu-pick', (e) => menuPick(e.payload.id));
    // окно «Статистика» спрашивает свежие цифры: в файле они догоняют только при сохранении
    const unstats = win.listen('stats-ask', () => {
      if (!loaded || switching) return;
      emitTo('stats', 'stats', stats).catch(console.error);
      emitTo('stats', 'diary', { today: today && diary.facts(today, stats), pages }).catch(console.error);
      if (isPenny()) emitTo('stats', 'penny-stash', stash).catch(console.error);
      else {
        sendAwards();
        sendGift();
        sendCards();
      }
    });
    // наряд выбрали в окне статистики: наряд, «без наряда» или «сама»
    const unwear = win.listen<unknown>('wear', (e) => {
      if (isPenny() || switching) return;
      prize = awards.choose(prize, e.payload);
      persist(Date.now());
      sendAwards();
      render();
    });
    // своим окном: такое же событие Rust шлёт и окнам миски и лежака
    const undrag = win.listen('drag-start', pickUp);
    // лазер: Rust шлёт курсор, пока указка включена, — охоту ведёт move()
    const unlaser = win.listen<roam.Dot>('laser', (e) => {
      if (dot === null) dotSince = Date.now();
      dot = e.payload;
    });
    const unlaserOff = win.listen('laser-off', () => {
      dot = null;
    });
    // облачко смахнули кликом: окно уже спряталось само, кошка запоминает и болтает реже
    const unboss = win.listen<boolean>('boss', (e) => {
      bossed = e.payload;
      if (bossed && speakingUntil) hush();
    });
    // снимают экран: свободная кошка позирует; занятая своим делом не отвлекается
    const unshot = win.listen('shot', () => {
      if (!bossed && free()) poseUntil = Date.now() + POSE_MS;
    });
    // очистили корзину: свободная кошка хрумкает выброшенным
    const uncrunch = win.listen('crunch', () => {
      if (!bossed && free()) crunchUntil = Date.now() + CRUNCH_MS;
    });
    const unshoo = win.listen('bubble-shoo', () => {
      speakingUntil = 0;
      voteFor = null;
      // проверочное облачко смахнули — кошке не в укор
      if (forced) {
        forced = false;
        return;
      }
      talk = chatter.shoo(talk, chatterLevel, Math.random, trait().talky);
      persist(Date.now());
    });
    // лайк/диз под новостью: окно уже спряталось; тема и источник — чаще или реже, болтать реже не станет.
    // Под патчем или серией — «Глянем» (open) открывает ссылку, «Мимо» просто убирает; вкусов не трогаем
    const unvote = win.listen<{ up: boolean; open?: boolean }>('bubble-vote', (e) => {
      const about = voteFor;
      speakingUntil = 0;
      forced = false;
      voteFor = null;
      if (!about) return;
      if (about.link) {
        if (e.payload.open) invoke('open_link', { url: about.link }).catch(console.error);
        return;
      }
      talk = chatter.vote(talk, about.topic, e.payload.up);
      invoke('news_vote', { source: about.source, up: e.payload.up }).catch(console.error);
      persist(Date.now());
    });
    // кнопка «Лазер» в облачке «Перерыв!»: облачко уже спряталось само, указку включает Rust
    const unact = win.listen<{ id: string; accept: boolean }>('bubble-act', (e) => answerInvitation(e.payload));
    return () => {
      alive = false;
      persist(Date.now());
      clearTimeout(timer);
      clearInterval(moving);
      frozen = true;
      stopPennyCursor();
      clearInterval(id);
      const offs = [unlisten, unshake, unclick, unhello, unbedHello, unbowlDrop, unbedDrop, unbedGrab, uncall, unsay, unhungry, unhunter, unyarn, unnews, unrevenge, unupdate, uninstall];
      offs.push(unlitterHello, unlitterDrop, unlitterGrab, unscoop, unchange, unlitter, unfly, unfocus, unfocusCancel, ungrow, unprops, unpropDrop, unpropGrab);
      if (unpenny) offs.push(unpenny);
      offs.push(ungiftHello, ungiftDrop, unaccept, unremove, ungift, ungiftHide, ungiftShow, uniris, unirisPhoto, unirisRemoved, unirisFrame);
      for (const off of [...offs, unsettings, unfreeze, unthaw, unpick, unstats, unwear, undrag, unlaser, unlaserOff, unshoo, unvote, unact, unboss, unshot, uncrunch]) off.then((f) => f());
    };
  });
</script>

<!-- Встроенное меню WebView2 («Назад», «Обновить», «Проверить») питомцу ни к чему; своё — в showMenu. -->
<svelte:window oncontextmenu={(e) => e.preventDefault()} />

<canvas bind:this={canvas} width={SIZE} height={SIZE} onpointerdown={poke}></canvas>

<style>
  /* Квадрат по центру окна: окно может оказаться шире спрайта (минимальная ширина окна в Windows),
     и тянуть кошку вслед за ним нельзя. Rust считает попадание курсора по той же геометрии. */
  canvas {
    position: absolute;
    inset: 0;
    margin: auto;
    width: min(100vw, 100vh);
    height: min(100vw, 100vh);
    image-rendering: pixelated;
  }
</style>
