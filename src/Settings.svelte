<script lang="ts">
  // Окно настроек. Кнопки «Сохранить» нет: каждое изменение сразу пишется на диск и уходит питомцу.
  // Общие поля также используются в мастере первого запуска (SettingsFields).
  import { invoke } from '@tauri-apps/api/core';
  import { emitTo } from '@tauri-apps/api/event';
  import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
  import { open } from '@tauri-apps/plugin-dialog';
  import { onMount, tick } from 'svelte';
  import { LANG_PREFS, t, type LangPref } from './lib/i18n';
  import { defaults, parse, serialize, type Pet, type Settings } from './lib/settings';
  import { dirHint, errorText, isDriveRoot, pickDir, samePath } from './lib/setup';
  import BreedPreview from './BreedPreview.svelte';
  import PennyPreview from './PennyPreview.svelte';
  import PennyDev from './PennyDev.svelte';
  import FormSlider from './FormSlider.svelte';
  import NewsFeeds from './NewsFeeds.svelte';
  import SettingsFields from './SettingsFields.svelte';
  import { Button, Check, Dialog, Group, Hint, Radio, Section, Slider, TextInput } from './ui';

  /** Сколько ждать, пока питомец допишет файлы перед переносом. Не ответил — переносим всё равно. */
  const FREEZE_WAIT_MS = 3000;
  /** Ключ TMDB сохраняем, когда человек перестал печатать: change приходит только по уходу с поля. */
  const KEY_SAVE_MS = 600;
  /** Сколько окно ждёт последнего сохранения при закрытии. Диск завис — закрываемся всё равно. */
  const CLOSE_WAIT_MS = 2000;

  // Свой listen, а не глобальный: глобальный ловит событие с этим именем для любого окна,
  // то есть и наш собственный emitTo('pet', 'settings').
  const win = getCurrentWebviewWindow();

  let settings = $state(defaults());
  let petTab = $state<Pet>('cat');
  let switching = $state(false);
  let catTab = $state<HTMLButtonElement>();
  let pennyTab = $state<HTMLButtonElement>();
  // Снимок последнего принятого состояния или правки, уже поставленной в очередь.
  let baseline = defaults();
  let queuedEdits = 0;
  let failedPatch: Partial<Settings> = {};
  /** Пока настройки не прочитаны, поля выключены: иначе первое касание затёрло бы файл умолчаниями. */
  let loaded = $state(false);
  let saveError = $state('');
  let saved = $state(false);

  let current = $state('');
  let suggested = $state<string[]>([]);
  let dir = $state('');
  let rootPicked = $state<string | null>(null);
  let keepRoot = $state<string | null>(null);
  let moving = $state(false);
  let moveError = $state('');
  let dirInput = $state<HTMLInputElement>();

  /** Сохранения по очереди: две быстрые галочки не должны прийти на диск в обратном порядке. */
  let queue: Promise<void> = Promise.resolve();
  /** Питомец успел прислать свои настройки раньше, чем дочитался файл, — они свежее. */
  let fromPet = false;
  /** Ключ печатают, а сохранение ещё не ушло. */
  let keyTimer: ReturnType<typeof setTimeout> | undefined;
  /** Язык, с которым программа запущена: выбрали другой — после сохранения перезапуск. */
  let startLang: LangPref | null = null;
  let relaunching = $state(false);
  let autostart = $state(false);
  let autostartReady = $state(false);
  let startupError = $state('');

  async function changeAutostart(on: boolean) {
    autostartReady = false;
    startupError = '';
    try {
      await invoke('set_autostart', { on });
      autostart = on;
    } catch (e) {
      startupError = errorText(e);
    } finally {
      autostartReady = true;
    }
  }

  /** Названия языков — каждый на себе: заблудившийся в чужом языке найдёт свой. */
  const LANG_NAMES: Record<LangPref, string> = { auto: '', ru: 'Русский', en: 'English' };

  onMount(() => {
    load();
    const off = win.listen<Settings>('settings', (e) => {
      if (queuedEdits > 0 || switching) return;
      fromPet = true;
      applySettings(parse(serialize(e.payload)));
    });
    // Закрыли окно, пока фокус в поле ключа: change уже не придёт — дописываем сами
    const offClose = win.onCloseRequested(async () => {
      if (keyTimer !== undefined) save();
      await Promise.race([queue, new Promise((r) => setTimeout(r, CLOSE_WAIT_MS))]);
    });
    return () => {
      off.then((f) => f());
      offClose.then((f) => f());
    };
  });

  async function load() {
    invoke<boolean>('is_autostart').then((on) => {
      autostart = on;
      autostartReady = true;
    }).catch((e) => (startupError = errorText(e)));
    try {
      const [raw, dataDir] = await Promise.all([
        invoke<string | null>('load_state', { key: 'settings' }),
        invoke<string | null>('data_dir'),
      ]);
      if (!fromPet) applySettings(parse(raw));
      petTab = settings.pet;
      startLang = settings.lang;
      current = dataDir ?? '';
      loaded = true;
    } catch (e) {
      saveError = `${t('Не удалось прочитать настройки', "Couldn't read the settings")}: ${errorText(e)}`;
    }
    try {
      suggested = await invoke<string[]>('suggest_dirs');
    } catch {
      // без подсказок папку всё равно можно вписать или выбрать
    }
  }

  /** Любое поле поменялось (change всплывает из SettingsFields). Ключ TMDB приходит сюда по уходу с поля. */
  function changed() {
    settings.tmdbKey = settings.tmdbKey.trim();
    settings.animeTitles = settings.animeTitles.trim();
    save();
  }

  /** Ключ печатают: сохранить, когда пальцы остановятся. Само поле не трогаем — каретка не прыгнет. */
  function typed(e: Event) {
    const id = (e.target as HTMLElement | null)?.id;
    // форму — сразу, пока тянут ползунок: питомец меняется под ним
    if (id === 'form') return save();
    if (id !== 'tmdb' && id !== 'anime') return;
    clearTimeout(keyTimer);
    keyTimer = setTimeout(save, KEY_SAVE_MS);
  }

  function applySettings(s: Settings) {
    const focus = document.activeElement?.id;
    const name = focus === 'name' ? settings.name : s.name;
    const key = focus === 'tmdb' ? settings.tmdbKey : s.tmdbKey;
    const titles = focus === 'anime' ? settings.animeTitles : s.animeTitles;
    baseline = s;
    Object.assign(settings, s, { name, tmdbKey: key, animeTitles: titles });
  }

  function save() {
    clearTimeout(keyTimer);
    keyTimer = undefined;
    const s: Settings = { ...$state.snapshot(settings), tmdbKey: settings.tmdbKey.trim(), animeTitles: settings.animeTitles.trim() };
    const before = baseline;
    const patch: Partial<Settings> = Object.fromEntries(
      (Object.keys(s) as (keyof Settings)[]).filter((key) =>
        JSON.stringify(s[key]) !== JSON.stringify(before[key]),
      ).map((key) => [key, s[key]]),
    );
    baseline = s;
    queuedEdits++;
    queue = queue.then(async () => {
      // После сбоя следующая правка повторит запись с последними значениями полей.
      const edits = { ...failedPatch, ...patch };
      const updated = await persist(edits);
      failedPatch = updated ? {} : edits;
      if (--queuedEdits === 0 && updated) applySettings(updated);
    });
  }

  async function selectPet(pet: Pet) {
    if (!loaded || moving || relaunching || switching || settings.pet === pet) return;
    switching = true;
    // Сначала сохранить поле, из которого человек мог перейти на карточку.
    save();
    queue = queue.then(async () => {
      const s = await persist({ ...failedPatch, pet });
      if (s) {
        failedPatch = {};
        applySettings(s);
      }
      switching = false;
    });
    await queue;
  }

  function tabKeys(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    petTab = e.key === 'Home' ? 'cat' : e.key === 'End' ? 'penny' : petTab === 'cat' ? 'penny' : 'cat';
    (petTab === 'cat' ? catTab : pennyTab)?.focus();
  }

  async function persist(patch: Partial<Settings>): Promise<Settings | null> {
    if (Object.keys(patch).length === 0) return null;
    let s: Settings;
    try {
      s = parse(await invoke<string>('update_settings', { patch }));
    } catch (e) {
      saveError = `${t('Не удалось сохранить', "Couldn't save")}: ${errorText(e)}`;
      saved = false;
      return null;
    }
    saveError = '';
    saved = true;
    try {
      await emitTo('pet', 'settings', s);
      if (patch.hideFromCapture !== undefined) await invoke<void>('set_capture_hidden', { hidden: s.hideFromCapture });
    } catch (e) {
      saveError = errorText(e);
    }
    if (startLang !== null && s.lang !== startLang && !relaunching) {
      relaunching = true;
      await invoke<void>('relaunch').catch((e) => {
        relaunching = false;
        saveError = errorText(e);
      });
    }
    return s;
  }

  function take(path: string) {
    ({ dir, root: rootPicked } = pickDir(path, keepRoot));
  }

  function useRoot() {
    if (rootPicked === null) return;
    keepRoot = rootPicked;
    dir = rootPicked;
    rootPicked = null;
  }

  async function browse() {
    moveError = '';
    try {
      const picked = await open({ directory: true, title: t('Новая папка для данных питомца', 'New folder for pet data'), defaultPath: dir || current || undefined });
      if (typeof picked === 'string') take(picked);
    } catch (e) {
      moveError = `${t('Не удалось открыть выбор папки', "Couldn't open the folder picker")}: ${errorText(e)}`;
    }
  }

  /** Попросить питомца дописать всё и замолчать; ждём ответа не дольше FREEZE_WAIT_MS. */
  async function freezePet() {
    let done = () => {};
    const frozen = new Promise<void>((r) => (done = r));
    let off: (() => void) | undefined;
    try {
      off = await win.listen('frozen', () => done());
      await emitTo('pet', 'freeze');
      await Promise.race([frozen, new Promise((r) => setTimeout(r, FREEZE_WAIT_MS))]);
    } catch (e) {
      console.error(e);
    } finally {
      off?.();
    }
  }

  async function refocus(el: HTMLElement | undefined) {
    await tick();
    el?.focus();
  }

  async function move() {
    if (moving || switching) return;
    const path = dir.trim();
    moveError = '';
    if (!path) {
      moveError = t('Выбери новую папку.', 'Pick a new folder.');
      return refocus(dirInput);
    }
    // как в мастере: вписали корень руками — сначала показать подпапку, а не молча её создать
    if (isDriveRoot(path) && path !== keepRoot) return take(path);
    if (samePath(path, current)) {
      moveError = t('Данные уже лежат в этой папке.', 'The data is already in this folder.');
      return refocus(dirInput);
    }
    moving = true;
    // недопечатанный ключ — на диск до переезда, а не в старую папку посреди него
    if (keyTimer !== undefined) save();
    await queue;
    await freezePet();
    try {
      await invoke<void>('move_data_dir', { dir: path });
      // Успех: программа перезапускается сама, это окно закроется вместе с ней
    } catch (e) {
      emitTo('pet', 'thaw').catch(console.error);
      moveError = errorText(e);
      moving = false;
      await refocus(dirInput);
    }
  }
</script>

<Dialog title="DeskPartner" busy={moving || relaunching || switching}>
  {#snippet header()}
    <h1>{t('Настройки', 'Settings')}</h1>
  {/snippet}

  <!-- change всплывает от любого поля: так автосохранению не нужно знать, какие поля есть.
       input — ради ключа TMDB и ползунка формы, см. typed -->
  <div onchange={changed} oninput={typed}>
    <Section title={t('Язык · Language', 'Language · Язык')}>
      <Group legend={t('Язык интерфейса', 'Interface language')}>
        {#each LANG_PREFS as l}
          <Radio name="lang" value={l} bind:group={settings.lang} disabled={!loaded || moving || relaunching || switching}>
            {LANG_NAMES[l] || t('Как в Windows', 'Same as Windows')}
          </Radio>
        {/each}
      </Group>
      <Hint>
        {relaunching
          ? t('Перезапускаемся…', 'Restarting…')
          : t('Питомец перезапустится на выбранном языке.', 'The pet restarts in the chosen language.')}
      </Hint>
    </Section>

    <Section title={t('Выбор питомца', 'Choose a pet')} rule>
      <div class="pet-tabs" role="tablist" aria-label={t('Категории питомцев', 'Pet categories')}>
        <Button bind:el={catTab} id="pets-tab" role="tab" onkeydown={tabKeys} aria-controls="pets-panel" aria-selected={petTab === 'cat'}
          tabindex={petTab === 'cat' ? 0 : -1} variant={petTab === 'cat' ? 'primary' : 'secondary'} onclick={() => (petTab = 'cat')}>
          {t('Питомцы', 'Pets')}
        </Button>
        <Button bind:el={pennyTab} id="special-tab" role="tab" onkeydown={tabKeys} aria-controls="special-panel" aria-selected={petTab === 'penny'}
          tabindex={petTab === 'penny' ? 0 : -1} variant={petTab === 'penny' ? 'primary' : 'secondary'} onclick={() => (petTab = 'penny')}>
          {t('Особенные', 'Special')}
        </Button>
      </div>

      <div id="pets-panel" role="tabpanel" aria-labelledby="pets-tab" hidden={petTab !== 'cat'}>
        <div class="pet-card">
          <BreedPreview breed={settings.breed} />
          <div class="pet-copy"><strong>{t('Кошка', 'Cat')}</strong></div>
          <Button onclick={() => selectPet('cat')} disabled={!loaded || moving || relaunching || switching || settings.pet === 'cat'}>
            {settings.pet === 'cat' ? t('Выбрана', 'Selected') : t('Выбрать', 'Choose')}
          </Button>
        </div>
      </div>

      <div id="special-panel" role="tabpanel" aria-labelledby="special-tab" hidden={petTab !== 'penny'}>
        <div class="pet-card">
          <PennyPreview />
          <div class="pet-copy">
            <strong>{t('Пенни', 'Penny')}</strong>
            <span>{t('В память о Пенни', 'In memory of Penny')}</span>
            <span>{t('Автор', 'By')} <Button variant="link" onclick={() => invoke('open_link', { url: 'https://github.com/makedev102/DeskRat' }).catch(console.error)}>makedev102 · DeskRat</Button></span>
          </div>
          <Button onclick={() => selectPet('penny')} disabled={!loaded || moving || relaunching || switching || settings.pet === 'penny'}>
            {settings.pet === 'penny' ? t('Выбрана', 'Selected') : t('Выбрать', 'Choose')}
          </Button>
        </div>
      </div>
      {#if import.meta.env.DEV && settings.pet === 'penny'}<PennyDev />{/if}
    </Section>

    <Section title={t('Питомец и темы', 'Pet and topics')} rule>
      <SettingsFields bind:settings part="pet" disabled={!loaded || moving || switching} onedit={changed} />
      {#if settings.pet === 'cat'}
        <FormSlider bind:form={settings.form} disabled={!loaded || moving || switching} />
        <Group legend={t(`Масштаб питомца и предметов · ${settings.spriteScale}%`, `Pet and item size · ${settings.spriteScale}%`)}>
          <Slider bind:value={settings.spriteScale} min={50} max={150} step={25} disabled={!loaded || moving || switching}
            aria-label={t('Масштаб питомца и предметов', 'Pet and item size')} />
        </Group>
      {/if}
    </Section>

    <Section title={t('Главные галочки', 'Main switches')} rule>
      <SettingsFields bind:settings part="toggles" disabled={!loaded || moving || switching} />
    </Section>
  </div>

  <Section title={t('Запуск и помощь', 'Startup and help')} rule>
    <Check bind:checked={() => autostart, changeAutostart} disabled={!autostartReady}>
      {t('Запускать при входе в Windows', 'Start when I sign in to Windows')}
    </Check>
    {#if startupError}<Hint tone="error">{startupError}</Hint>{/if}
    <Button onclick={() => invoke('open_guide').catch(console.error)}>{t('Открыть гайд', 'Open quick guide')}</Button>
  </Section>

  {#if saveError}
    <Hint tone="error">{saveError}</Hint>
  {/if}

  <Section title={t('Новости', 'News')} rule>
    <NewsFeeds />
  </Section>

  <Section title={t('Папка данных', 'Data folder')} rule>
    <p>
      {t('Сейчас', 'Now')}: <span class="ui-mono">{current || t('не выбрана', 'not chosen')}</span>
    </p>

    {#if suggested.length}
      <Group legend={t('Предлагаем', 'Suggested')}>
        {#each suggested as s, i}
          <Radio
            name="dir"
            value={s}
            bind:group={dir}
            onchange={() => take(s)}
            disabled={moving}
            hint="{dirHint(i, suggested.length, s)}{samePath(s, current) ? t(' — сейчас здесь', ' (current)') : ''}"
          >
            <span class="ui-mono">{s}</span>
          </Radio>
        {/each}
      </Group>
    {/if}

    <TextInput
      id="dir"
      label={t('Новая папка', 'New folder')}
      bind:el={dirInput}
      bind:value={dir}
      onchange={() => take(dir)}
      mono
      spellcheck="false"
      autocomplete="off"
      placeholder={t('Например, E:\\DeskPartner', 'For example, E:\\DeskPartner')}
      aria-describedby="move-how"
      disabled={moving}
    >
      <Button onclick={browse} disabled={moving}>{t('Обзор…', 'Browse…')}</Button>
    </TextInput>

    {#if rootPicked}
      <Hint tone="note" role="status">
        <span
          >{t(`Это корень диска ${rootPicked} — сложим всё в отдельную папку`, `${rootPicked} is a drive root, so everything goes into its own folder`)}
          <span class="ui-mono">{dir}</span>.</span
        >
        <Button variant="link" onclick={useRoot}>{t('Нет, прямо в корень', 'No, right in the root')}</Button>
      </Hint>
    {/if}

    <Hint id="move-how">
      {t(
        'Данные переедут в новую папку, и питомец перезапустится. Если там уже лежат данные питомца, будут использованы они, а не нынешние.',
        "The data moves to the new folder and the pet restarts. If that folder already has pet data, that data is used instead of the current one.",
      )}
    </Hint>

    <Button variant="primary" onclick={move} disabled={moving} aria-describedby="move-how">
      {moving ? t('Переносим…', 'Moving…') : t('Перенести', 'Move')}
    </Button>

    {#if moveError}
      <Hint tone="error">{moveError}</Hint>
    {/if}
  </Section>

  {#snippet footer()}
    <span class="saved" role="status">
      {#if switching}
        {t('Переключаем питомца…', 'Switching pets…')}
      {:else}
        {saved ? t('Сохранено.', 'Saved.') : t('Изменения сохраняются сразу.', 'Changes are saved right away.')}
      {/if}
    </span>
  {/snippet}
</Dialog>

<style>
  .pet-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ui-s3);
    padding: 0 0 var(--ui-s3) var(--ui-b);
  }
  .pet-card {
    display: flex;
    align-items: center;
    gap: var(--ui-s3);
    border: var(--ui-b) solid var(--ui-line);
    background: var(--ui-card);
    padding: var(--ui-s2) var(--ui-s3);
  }
  .pet-copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .pet-copy span {
    font-size: 12px;
    color: var(--ui-muted);
  }
  .saved {
    color: var(--ui-muted);
  }
</style>
