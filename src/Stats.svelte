<script lang="ts">
  // Показываем цифры и дневник выбранного питомца из файла и запрашиваем свежие значения,
  // пока окно статистики открыто. Свежие записи дневника лежат сверху.
  import { invoke } from '@tauri-apps/api/core';
  import { emitTo } from '@tauri-apps/api/event';
  import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
  import { onMount } from 'svelte';
  import { dayKey } from './lib/chatter';
  import * as diary from './lib/diary';
  import * as awards from './lib/awards';
  import * as gift from './lib/gift';
  import { giftFrame } from './lib/giftArt';
  import * as holidays from './lib/holidays';
  import { t } from './lib/i18n';
  import { readStash, type Stash } from './lib/pennyScenes';
  import { parse, PETS, type Pet } from './lib/settings';
  import { ANIMS, draw, dress, type Frame } from './lib/sprite';
  import * as tally from './lib/stats';
  import { tauriBackend, type Key } from './lib/store';
  import * as cards from './lib/cards';
  import * as growing from './lib/growth';
  import * as celebrations from './lib/celebrations';
  import Cards from './Cards.svelte';
  import CardExport from './CardExport.svelte';
  import type { Wear } from './lib/wardrobe';
  import { Button, Check, Dialog, Hint, Icon, Radio, Section } from './ui';

  /** Как часто запрашивать свежую статистику, пока окно открыто. */
  const ASK_MS = 2000;
  const DAY_MS = 86_400_000;

  const win = getCurrentWebviewWindow();

  interface Profile {
    stats: tally.Stats | null;
    pages: diary.Facts[];
    draft: diary.Facts | null;
    ready: boolean;
  }
  const empty = (): Profile => ({ stats: null, pages: [], draft: null, ready: false });
  const profiles = $state<Record<Pet, Profile>>({ cat: empty(), penny: empty() });
  let now = $state(Date.now());
  let activePet = $state<Pet | null>(null);
  let catName = $state('');
  let pet = $state<Pet>('cat');
  let petTabs = $state<Partial<Record<Pet, HTMLButtonElement>>>({});
  let tab = $state<'stats' | 'diary' | 'cards'>('stats');
  const { stats, pages, draft, ready } = $derived(profiles[pet]);
  const names = $derived({ cat: catName || t('Кошка', 'Cat'), penny: t('Пенни', 'Penny') });
  const name = $derived(activePet ? names[pet] : '');
  const canEditCat = $derived(activePet === 'cat' && pet === 'cat');
  const defaults = parse(null);
  let appearance = $state<cards.Appearance>({ name: defaults.name, breed: defaults.breed, form: defaults.form, growth: growing.legacy() });
  let festivities = $state(celebrations.fresh());
  let requestedCard = $state<cards.Card | null>(null);
  let cardsLive = false;
  let diaryPage = $state<diary.Facts | null>(null);
  let diaryPet = $state<cards.Snapshot | null>(null);
  let includeApp = $state(false);
  const diaryImage = $derived(diaryPage && diaryPet ? cards.diaryCard(diaryPet, diaryPage, includeApp) : null);
  function exportDiary() {
    if (!page || !stats || !prize) return;
    diaryPage = { ...page };
    diaryPet = cards.snapshot(appearance, stats, prize, Date.now());
    includeApp = false;
  }
  /** Какую запись листаем: 0 — самая свежая. */
  let at = $state(0);
  const groups = $derived(stats ? tally.groups(stats, now, pet) : []);
  const todayKey = $derived(dayKey(new Date(now)));
  // Сегодняшняя запись видна вечером, а пока записей нет совсем — сразу: видно, что дневник ведётся
  const shown = $derived.by(() => {
    const evening = new Date(now).getHours() >= diary.EVENING || pages.length === 0;
    const past = pages.filter((p) => p.day !== todayKey);
    if (!draft || !diary.worth(draft)) return past;
    if (draft.day === todayKey) return evening ? [draft, ...past] : past;
    return diary.push(past, draft);
  });
  const page = $derived(shown[Math.min(at, shown.length - 1)] ?? null);

  function when(day: string): string {
    if (day === todayKey) return t('Сегодня · ещё пишется', 'Today · still writing');
    if (day === dayKey(new Date(now - DAY_MS))) return t('Вчера', 'Yesterday');
    return diary.title(day, todayKey);
  }

  function selectPet(next: Pet) {
    if (next === pet) return;
    pet = next;
    at = 0;
    diaryPage = diaryPet = null;
    if (next === 'penny' && tab === 'cards') tab = 'stats';
  }

  function petTabKeys(e: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 'cat' : e.key === 'End' ? 'penny' : pet === 'cat' ? 'penny' : 'cat';
    selectPet(next);
    petTabs[next]?.focus();
  }

  /** Достижения: из файла, потом от кошки вместе со статистикой. */
  let prize = $state<awards.Prize | null>(null);
  const board = $derived(pet === 'cat' && stats && prize ? awards.board(prize, stats, now) : null);
  const own = $derived(prize ? awards.wardrobe(prize) : []);
  /** В радиокнопках «сама» — строка: null в group не положить. */
  let choice = $state<Wear | 'none' | 'auto'>('auto');
  /** Праздничный наряд сейчас важнее выбранного — сказать об этом под выбором. */
  const holiday = $derived(holidays.outfit(new Date(now)) !== null);

  const SIT: Frame = ANIMS[0].sit.frames[0];
  /** Мышка-трофей без пустого неба над ней: в кадре окна подарка она лежит в нижних рядах. */
  const PREY: Frame = giftFrame().slice(22);

  /** Подарок на 100 дней: из файла, потом от кошки. Трофей можно прятать и показывать без обиды. */
  let present = $state<gift.Gift | null>(null);

  let stash = $state(readStash(null));

  function toggleGift() {
    if (!canEditCat || !present) return;
    const next = gift.toggle(present);
    emitTo('pet', next.hidden ? 'gift-hide' : 'gift-show').catch(console.error);
    present = next;
  }

  /** Кошка в наряде на маленьком холсте: пиксели 1:1, увеличивает CSS. */
  function paint(canvas: HTMLCanvasElement, frame: Frame) {
    const put = (f: Frame) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      draw(ctx, f);
    };
    put(frame);
    return { update: put };
  }

  function wear() {
    if (!canEditCat || !prize) return;
    const c = choice === 'auto' ? null : choice;
    prize = awards.choose(prize, c);
    emitTo('pet', 'wear', c).catch(console.error);
  }

  function takePrize(p: awards.Prize) {
    prize = p;
    choice = p.wear ?? 'auto';
  }

  onMount(() => {
    let disposed = false;
    let ticker: ReturnType<typeof setInterval> | undefined;
    let statsLive = false;
    let diaryLive = false;
    let giftLive = false;
    let stashLive = false;
    const listeners = [win.listen('pet-changed', () => window.location.reload())];

    const start = async () => {
      const settings = parse(await tauriBackend(invoke).load('settings'));
      if (disposed) return;
      const current = settings.pet;
      catName = settings.name;
      appearance = { ...appearance, name: settings.name, breed: settings.breed, form: settings.form };
      activePet = current;
      selectPet(current);

      // События приходят от активного питомца, даже когда открыта вкладка другого.
      listeners.push(
        win.listen<tally.Stats>('stats', ({ payload }) => {
          statsLive = true;
          now = Date.now();
          profiles[current].stats = tally.load(JSON.stringify(payload), now);
        }),
        win.listen<{ today: unknown; pages: unknown }>('diary', ({ payload }) => {
          diaryLive = true;
          profiles[current].draft = diary.clean(payload.today);
          profiles[current].pages = diary.loadList(JSON.stringify(payload.pages));
        }),
      );

      if (current === 'penny') {
        listeners.push(win.listen<Stash>('penny-stash', ({ payload }) => {
          stashLive = true;
          stash = readStash(JSON.stringify(payload));
        }));
      } else {
        listeners.push(
          win.listen<{ appearance: cards.Appearance; celebrations: celebrations.Celebrations; open: boolean; card?: cards.Card | null }>('cards', ({ payload }) => {
            cardsLive = true;
            appearance = payload.appearance;
            catName = appearance.name;
            festivities = celebrations.load(JSON.stringify(payload.celebrations));
            if (payload.open) {
              selectPet('cat');
              requestedCard = payload.card ?? null;
              tab = 'cards';
            }
          }),
          win.listen<awards.Prize>('awards', ({ payload }) => takePrize(awards.load(JSON.stringify(payload)))),
          win.listen<string>('gift', ({ payload }) => {
            giftLive = true;
            present = gift.load(payload);
          }),
        );
      }

      const loadProfile = async (kind: Pet) => {
        const backend = tauriBackend(invoke, kind);
        const load = (key: Key) => backend.load(key).catch((err) => {
          console.error(err);
          return null;
        });
        const [savedStats, savedPages, savedDay] = await Promise.all([load('stats'), load('diary'), load('day')]);
        if (disposed) return;
        const profile = profiles[kind];
        const stamp = Date.now();
        if (kind !== current || !statsLive) profile.stats = kind === current || savedStats ? tally.load(savedStats, stamp) : null;
        if (kind !== current || !diaryLive) {
          profile.pages = diary.loadList(savedPages);
          if (savedDay && profile.stats) {
            profile.draft = diary.facts(diary.load(savedDay, dayKey(new Date(stamp)), profile.stats), profile.stats);
          }
        }
        profile.ready = true;
        if (kind === 'penny') {
          const raw = await load('stash');
          if (!disposed && !stashLive) stash = readStash(raw);
        } else {
          const [savedPrize, savedGift, savedGrowth, savedCelebrations] = await Promise.all([
            load('awards'), load('gift'), load('growth'), load('celebrations'),
          ]);
          if (!disposed && !cardsLive) {
            appearance = { ...appearance, growth: growing.load(savedGrowth, savedStats !== null) };
            festivities = celebrations.load(savedCelebrations);
          }
          if (!disposed && !prize) takePrize(awards.load(savedPrize));
          if (!disposed && !giftLive) present = gift.load(savedGift);
        }
      };
      for (const kind of PETS) void loadProfile(kind).catch(console.error);

      await Promise.all(listeners);
      if (disposed) return;
      const ask = () => emitTo('pet', 'stats-ask').catch(console.error);
      void ask();
      ticker = setInterval(ask, ASK_MS);
    };
    void start().catch(console.error);
    return () => {
      disposed = true;
      clearInterval(ticker);
      for (const off of listeners) void off.then((f) => f()).catch(console.error);
    };
  });
</script>

{#snippet tabs()}
  {#if activePet}
    <div class="tabs pet-tabs" role="tablist" aria-label={t('Питомцы', 'Pets')}>
      {#each PETS as kind (kind)}
        <button type="button" role="tab" class="tab ui-px" id="stats-pet-{kind}"
          bind:this={petTabs[kind]} aria-selected={pet === kind} aria-controls="stats-pet-panel" tabindex={pet === kind ? 0 : -1}
          onkeydown={petTabKeys} onclick={() => selectPet(kind)}>{names[kind]}</button>
      {/each}
    </div>
  {/if}
  <div class="tabs" role="tablist" aria-label={t('Разделы', 'Sections')}>
    <button type="button" role="tab" class="tab ui-px" aria-selected={tab === 'stats'} onclick={() => (tab = 'stats')}>{t('Цифры', 'Numbers')}</button>
    <button type="button" role="tab" class="tab ui-px" aria-selected={tab === 'diary'} onclick={() => (tab = 'diary')}>{t('Дневник', 'Diary')}</button>
    {#if pet === 'cat' && activePet}
      <button type="button" role="tab" class="tab ui-px" aria-selected={tab === 'cards'} onclick={() => (tab = 'cards')}>{t('Открытки', 'Cards')}</button>
    {/if}
  </div>
{/snippet}

<Dialog title={name ? `${name}: ${t('статистика', 'stats')}` : t('Статистика', 'Stats')} header={tabs}>
  <div id="stats-pet-panel" role="tabpanel" aria-labelledby={activePet ? `stats-pet-${pet}` : undefined}>
  {#if tab === 'diary'}
    {#if page}
      <article class="page ui-px" aria-live="polite">
        <h2>{when(page.day)}</h2>
        <p>{diary.write(page, undefined, pet)}</p>
        <span class="sign"><Icon name="paw" cell={2} />{name || (pet === 'penny' ? t('Пенни', 'Penny') : t('кошка', 'the cat'))}</span>
      </article>
      {#if pet === 'cat'}<Button disabled={!stats || !prize} onclick={exportDiary}>{t('Сохранить запись картинкой…', 'Save this entry as an image…')}</Button>{/if}
      {#if shown.length > 1}
        <nav class="pager" aria-label={t('Листать дневник', 'Turn the pages')}>
          <Button disabled={at >= shown.length - 1} onclick={() => (at = Math.min(at + 1, shown.length - 1))}>‹ {t('Раньше', 'Older')}</Button>
          <span class="count">{t(`${at + 1} из ${shown.length}`, `${at + 1} of ${shown.length}`)}</span>
          <Button disabled={at === 0} onclick={() => (at = Math.max(at - 1, 0))}>{t('Позже', 'Newer')} ›</Button>
        </nav>
      {/if}
    {:else}
      <Hint tone="note">{pet === activePet
        ? t('Первая запись появится вечером.', 'The first entry will appear in the evening.')
        : t('Записей пока нет.', 'There are no entries yet.')}</Hint>
    {/if}
    {#if diaryImage}
      <Section title={t('Превью записи', 'Entry preview')} rule>
        <Check bind:checked={includeApp}>{t('Включить название программы из записи', 'Include the program name from this entry')}</Check>
        <CardExport card={diaryImage} />
      </Section>
    {/if}
    <Hint>
      {t(
        `В дневник попадают только названия программ, без заголовков окон и файлов. Хранятся последние ${diary.KEEP} дней, только на этом компьютере.`,
        `The diary only mentions program names, never window titles or files. The last ${diary.KEEP} days are kept, on this computer only.`,
      )}
    </Hint>
  {:else if tab === 'cards'}
    {#if stats && prize}
      <Cards {stats} {appearance} {prize} {pages} celebrations={festivities} {now} bind:requestedCard />
    {:else}<Hint>{t('Загружаем…', 'Loading…')}</Hint>{/if}
  {:else if stats}
    {#if pet === 'penny'}
      <Section title={t('Нычка', 'Stash')}>
        <dl>
          <div class="cell ui-px">
            <dt>{t('Лакомства', 'Treats')}</dt>
            <dd><span class="value">{stash.treats}</span></dd>
          </div>
          <div class="cell ui-px">
            <dt>{t('Безделушки', 'Trinkets')}</dt>
            <dd><span class="value">{stash.trinkets}</span></dd>
          </div>
        </dl>
        {#if stash.giftGiven}
          <Hint>{t('Пенни принесла тебе подарок из нычки.', 'Penny brought you a gift from her stash.')}</Hint>
        {/if}
      </Section>
    {/if}
    {#each groups as g, i (g.title)}
      <Section title={g.title} rule={i > 0 || pet === 'penny'}>
        <dl>
          {#each g.rows as r (r.label)}
            <div class="cell ui-px">
              <dt>{r.label}</dt>
              <dd>
                <span class="value">{r.value}</span>
                {#if r.meter !== undefined}
                  <span class="meter ui-px" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(r.meter * 100)} aria-label={r.label}>
                    <i style:width="{Math.round(Math.min(Math.max(r.meter, 0), 1) * 100)}%"></i>
                  </span>
                {/if}
                {#if r.hint}<span class="hint">{r.hint}</span>{/if}
              </dd>
            </div>
          {/each}
        </dl>
      </Section>
    {/each}
    {#if board}
      <Section title={t('Достижения', 'Achievements')} rule>
        {#if board.got.length}
          <ul class="awards">
            {#each board.got as a (a.id)}
              <li class="award ui-px">
                <span class="medal ui-px" aria-hidden="true"></span>
                <span class="what">
                  <b>{a.title}</b>
                  <small>{a.about}{#if a.wear} · {awards.wearName(a.wear)}{/if}</small>
                </span>
                <small class="when">{tally.date(a.at)}</small>
              </li>
            {/each}
          </ul>
        {:else}
          <Hint>{t('Пока ни одного — первое совсем близко.', 'None yet, but the first one is close.')}</Hint>
        {/if}
        {#if present && gift.trophy(present)}
          <div class="award trophy ui-px">
            <canvas class="prey" width="32" height={PREY.length} aria-hidden="true" use:paint={PREY}></canvas>
            <span class="what">
              <b>{t('Мышка-трофей', 'Trophy mouse')}</b>
              {#if canEditCat}
                <small>{present.hidden ? t('спрятана, кошка не в обиде', 'tucked away, no hard feelings') : t('лежит на экране', 'on the screen')}</small>
              {/if}
            </span>
            {#if canEditCat}<Button onclick={toggleGift}>{present.hidden ? t('Показать подарок', 'Show gift') : t('Спрятать подарок', 'Hide gift')}</Button>{/if}
          </div>
        {/if}
        {#if board.next.length}
          <h3>{t('Следующие', 'Up next')}</h3>
          <ul class="awards">
            {#each board.next as a (a.id)}
              <li class="award next ui-px">
                <span class="medal ui-px" aria-hidden="true"></span>
                <span class="what">
                  <b>{a.title}</b>
                  <small>{a.about}{#if a.wear} · {awards.wearName(a.wear)}{/if}</small>
                  <span class="meter ui-px" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(a.meter * 100)} aria-label={a.title}>
                    <i style:width="{Math.round(a.meter * 100)}%"></i>
                  </span>
                </span>
                <small class="when">{a.progress}</small>
              </li>
            {/each}
          </ul>
          {#if board.left > 0}
            <Hint>{t(`И ещё ${board.left} впереди.`, `${board.left} more ahead.`)}</Hint>
          {/if}
        {/if}
      </Section>
      {#if own.length}
        <Section title={t('Наряд', 'Outfit')} rule>
          <div class="wardrobe">
            <Radio variant="card" name="wear" value="auto" bind:group={choice} onchange={wear} disabled={!canEditCat} hint={t('последний открытый', 'latest unlocked')}>
              <canvas class="cat" width="32" height="32" use:paint={dress(SIT, prize ? awards.worn({ ...prize, wear: null }) : null)}></canvas>
              {t('Новинка', 'Newest')}
            </Radio>
            <Radio variant="card" name="wear" value="none" bind:group={choice} onchange={wear} disabled={!canEditCat}>
              <canvas class="cat" width="32" height="32" use:paint={SIT}></canvas>
              {t('Без наряда', 'None')}
            </Radio>
            {#each own as w (w)}
              <Radio variant="card" name="wear" value={w} bind:group={choice} onchange={wear} disabled={!canEditCat}>
                <canvas class="cat" width="32" height="32" use:paint={dress(SIT, w)}></canvas>
                {awards.wearName(w)}
              </Radio>
            {/each}
          </div>
          {#if holiday && canEditCat}
            <Hint>{t('Сегодня праздник — кошка в праздничном наряде, выбранный подождёт.', "It's a holiday: the festive outfit comes first, yours will wait.")}</Hint>
          {/if}
        </Section>
      {/if}
    {/if}
    <Hint>{t('Цифры живут только в папке данных на этом компьютере и никуда не отправляются.', 'These numbers live only in the data folder on this computer and are never sent anywhere.')}</Hint>
  {:else if ready}
    <Hint>{t('Статистики пока нет.', 'There are no stats yet.')}</Hint>
  {:else}
    <Hint>{t('Считаем…', 'Counting…')}</Hint>
  {/if}
  </div>
</Dialog>

<style>
  .tabs {
    display: flex;
    gap: calc(var(--ui-s3) + var(--ui-b));
    padding: 0 var(--ui-b);
  }
  .pet-tabs {
    margin-bottom: var(--ui-s3);
  }
  .tab {
    --lift: 0px;
    --edge: var(--ui-line);
    padding: 4px 14px;
    border: 0;
    background: var(--ui-card);
    color: var(--ui-muted);
    font: 700 13px/1.4 var(--ui-font-pixel);
    cursor: pointer;
  }
  .tab[aria-selected='true'] {
    --edge: var(--ui-ink);
    --lift: var(--ui-lift);
    background: var(--ui-accent);
    color: var(--ui-on-accent);
  }
  .tab:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: calc(var(--ui-b) + 3px);
  }

  .page {
    margin: var(--ui-s3) var(--ui-b) var(--ui-s4);
    padding: var(--ui-s3) var(--ui-s4) var(--ui-s4);
    background: var(--ui-card);
    /* тетрадная линейка: строки текста ложатся на неё */
    background-image: repeating-linear-gradient(transparent 0 25px, var(--ui-line) 25px 26px);
    background-position: 0 calc(var(--ui-s3) + 31px);
    user-select: text;
  }
  .page h2 {
    margin: 0 0 var(--ui-s1);
    color: var(--ui-accent-lo);
    font: 700 15px/26px var(--ui-font-pixel);
  }
  .page p {
    margin: 0;
    font-size: 15px;
    line-height: 26px;
  }
  .sign {
    display: flex;
    gap: var(--ui-s2);
    align-items: center;
    justify-content: flex-end;
    color: var(--ui-muted);
    font: 700 13px/26px var(--ui-font-pixel);
  }
  .pager {
    display: flex;
    gap: var(--ui-s3);
    align-items: center;
    justify-content: space-between;
    margin: 0 var(--ui-b) var(--ui-s3);
  }
  .count {
    color: var(--ui-muted);
    font: 700 13px var(--ui-font-pixel);
  }

  dl {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: calc(var(--ui-s3) + var(--ui-b));
    margin: 0 var(--ui-b) var(--ui-s3);
  }
  .cell {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
    gap: var(--ui-s1);
    padding: var(--ui-s2) var(--ui-s3);
    background: var(--ui-card);
  }
  dt {
    color: var(--ui-muted);
    font-size: 12px;
  }
  dd {
    display: flex;
    flex-direction: column;
    margin: 0;
  }
  .value {
    color: var(--ui-accent-lo);
    font: 700 18px/1.2 var(--ui-font-pixel);
  }
  .hint {
    color: var(--ui-muted);
    font-size: 12px;
  }
  .meter {
    display: block;
    height: var(--ui-s2);
    margin: var(--ui-s1) 0;
    background: var(--ui-soft);
  }
  .meter i {
    display: block;
    height: 100%;
    background: var(--ui-accent);
  }
  h3 {
    margin: var(--ui-s3) var(--ui-b) var(--ui-s2);
    color: var(--ui-muted);
    font: 700 12px var(--ui-font-pixel);
  }
  .awards {
    display: flex;
    flex-direction: column;
    gap: calc(var(--ui-s2) + var(--ui-b));
    margin: 0 var(--ui-b) var(--ui-s3);
    padding: 0;
    list-style: none;
  }
  .award {
    display: flex;
    gap: var(--ui-s3);
    align-items: center;
    min-width: 0;
    padding: var(--ui-s2) var(--ui-s3);
    background: var(--ui-card);
  }
  /* пиксельная медалька: полученная — цветом, следующая — пустая */
  .medal {
    --lift: 0px;
    flex: none;
    width: var(--ui-s3);
    height: var(--ui-s3);
    background: var(--ui-accent);
  }
  .next .medal {
    --edge: var(--ui-line);
    background: var(--ui-soft);
  }
  .what {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .what b {
    font: 700 14px var(--ui-font-pixel);
  }
  .what small,
  .when {
    color: var(--ui-muted);
    font-size: 12px;
  }
  .when {
    flex: none;
    text-align: right;
    white-space: nowrap;
  }
  /* трофей: мышка, подпись и кнопка; в узком окне кнопка уходит на свою строку */
  .trophy {
    flex-wrap: wrap;
    margin: 0 var(--ui-b) var(--ui-s3);
  }
  .trophy .what {
    min-width: 120px;
  }
  .trophy :global(.btn) {
    flex: none;
    margin-left: auto;
  }
  .prey {
    flex: none;
    width: 64px;
    height: 20px;
    image-rendering: pixelated;
  }
  .wardrobe {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding: var(--ui-b) calc(var(--ui-b) * 2 + var(--ui-lift)) calc(var(--ui-b) * 2 + var(--ui-lift)) var(--ui-b);
  }
  .wardrobe :global(.card) {
    flex: 0 1 96px;
    min-width: 84px;
  }
  .cat {
    display: block;
    width: 64px;
    height: 64px;
    margin: 0 auto var(--ui-s1);
    image-rendering: pixelated;
  }
  @media (prefers-color-scheme: dark) {
    .value,
    .page h2 {
      color: var(--ui-accent);
    }
  }
</style>
