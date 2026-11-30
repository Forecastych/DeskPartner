<script lang="ts">
  // Поля настроек — одни и те же в мастере первого запуска (по шагу на part) и в окне настроек.
  // Вид — из src/ui; здесь только раскладка.
  import BreedPreview from './BreedPreview.svelte';
  import { breedName, temper } from './lib/breed';
  import { t } from './lib/i18n';
  import { ANIME_TITLES_MAX, BREEDS, CHATTER, HUNTER_AREAS, MODES, NAME_MAX, PENNY_PLAY, TOPICS, suggestName, topicName, type Chatter, type HunterArea, type Mode, type PennyPlay, type Settings, type Topic } from './lib/settings';
  import { Button, Check, Group, Hint, Radio, TextInput } from './ui';

  interface Props {
    settings: Settings;
    /** 'pet' — питомец и темы, 'toggles' — галочки, режим и разговорчивость. */
    part: 'pet' | 'toggles';
    disabled?: boolean;
    onedit?: () => void;
    /** Мастер: приписки «потом можно поменять в настройках» — в самих настройках они лишние. */
    wizard?: boolean;
  }

  let { settings = $bindable(), part, disabled = false, wizard = false, onedit }: Props = $props();

  const MODE_TEXT: Record<Mode, [string, string]> = {
    calm: [t('Спокойный', 'Calm'), t('живёт рядом и не мешает', 'stays close and never gets in the way')],
    pranks: [
      t('Шалости', 'Pranks'),
      t(
        'иногда тянет курсор, только когда мышь стоит; разозлишь — оставит лужу',
        'sometimes drags the cursor, only while the mouse is still; make her angry and she leaves a puddle',
      ),
    ],
  };
  const AREA_TEXT: Record<HunterArea, [string, string]> = {
    taskbar: [t('Нижняя панель', 'Taskbar'), t('мышь бегает по панели задач', 'the mouse runs along the taskbar')],
    screen: [t('Весь экран', 'Whole screen'), t('мышь забегает на окна и прячется в них', 'the mouse runs onto windows and hides in them')],
  };
  const CHATTER_TEXT: Record<Chatter, [string, string]> = {
    quiet: [t('Молчун', 'Quiet'), t('сам не заговаривает', 'never starts talking')],
    sometimes: [t('Иногда', 'Sometimes'), t('облачко раз в 10–30 минут', 'a bubble every 10–30 minutes')],
    often: [t('Часто', 'Often'), t('заговаривает чаще', 'talks more often')],
  };
  const PLAY_TEXT: Record<PennyPlay, string> = {
    manual: t('Только вручную', 'Manual only'),
    rare: t('Редко', 'Rarely'),
    sometimes: t('Иногда', 'Sometimes'),
  };

  // Собака и дракон видны заранее, чтобы было понятно: кошка не единственная навсегда
  const PETS = [
    { id: 'cat', name: t('Кошка', 'Cat'), ready: true },
    { id: 'dog', name: t('Собака', 'Dog'), ready: false },
    { id: 'dragon', name: t('Дракон', 'Dragon'), ready: false },
  ];

  /** Темы держим в порядке списка, как раньше делал bind:group. */
  function setTopic(topic: Topic, on: boolean) {
    settings.topics = TOPICS.filter((x) => (x === topic ? on : settings.topics.includes(x)));
  }
</script>

{#if part === 'pet'}
  {#if wizard}
    <Group legend={t('Питомец', 'Pet')}>
      <div class="pets">
        {#each PETS as p}
          <Radio
            variant="card"
            name="pet"
            value={p.id as Settings['pet']}
            bind:group={settings.pet}
            disabled={!p.ready || disabled}
            hint={p.ready ? undefined : t('скоро', 'soon')}
          >
            {p.name}
          </Radio>
        {/each}
      </div>
    </Group>
  {/if}

  {#if settings.pet === 'cat'}
    <!-- окрас вместе с характером: в карточке — как она выглядит, под рядом — какая она -->
    <Group legend={t('Окрас', 'Coat')}>
      <div class="coats">
        {#each BREEDS as b}
          <Radio variant="card" name="breed" value={b} bind:group={settings.breed} {disabled}>
            <BreedPreview breed={b} />
            <span class="ui-sr">{breedName(b)}</span>
          </Radio>
        {/each}
      </div>
      <Hint><b>{breedName(settings.breed)}</b> — {temper(settings.breed)}</Hint>
    </Group>

    <TextInput id="name" label={t('Как зовут', 'Name')} bind:value={settings.name} maxlength={NAME_MAX} spellcheck="false" autocomplete="off" {disabled}>
      <Button onclick={() => {
        settings.name = suggestName(Math.random, settings.name);
        onedit?.();
      }} {disabled}>{t('Другое', 'Another')}</Button>
    </TextInput>
    {#if !settings.name.trim()}
      <Hint>
        {t(
          'Без имени питомец обойдётся, но с ним веселее: имя будет в меню и в облачках.',
          "Your pet can live without a name, but it's more fun with one: it shows up in the menu and speech bubbles.",
        )}
      </Hint>
    {/if}

  {/if}

  <Group legend={t('О чём рассказывать факты', 'Topics for fun facts')}>
    <Hint>
      {wizard
        ? t('Можно выбрать несколько; список потом меняется в настройках.', 'Pick as many as you like; you can change them later in settings.')
        : t('Можно выбрать несколько.', 'Pick as many as you like.')}
    </Hint>
    <div class="chips">
      {#each TOPICS as topic}
        <Check variant="chip" value={topic} bind:checked={() => settings.topics.includes(topic), (on) => setTopic(topic, on)} {disabled}>
          {topicName(topic)}
        </Check>
      {/each}
    </div>
  </Group>
{:else}
  <div class="toggles">
    <Check
      bind:checked={settings.gameWindow}
      hint={t(
        'По умолчанию питомец и предметы прячутся. В эксклюзивном полноэкранном режиме питомец всегда скрыт.',
        'The pet and items hide by default. The pet always hides in exclusive fullscreen.',
      )}
      {disabled}
    >
      {t('Показывать питомца в полноэкранных играх без рамки', 'Show the pet in borderless fullscreen games')}
    </Check>

    <Check
      bind:checked={settings.sites}
      hint={t(
        'Точнее угадывает интересы: заголовок окна сверяется со списком и не сохраняется.',
        'Guesses your interests better: the window title is checked against a list and never stored.',
      )}
      {disabled}
    >
      {t('Узнавать сайты в браузере', 'Recognize sites in the browser')}
    </Check>

    <Check
      bind:checked={settings.reviews}
      hint={t(
        'Оценки берём из Википедии и Wikidata — наружу уходит только название фильма.',
        'Ratings come from Wikipedia and Wikidata; only the movie title leaves your computer.',
      )}
      {disabled}
    >
      {t('Подтягивать отзывы о фильмах', 'Fetch movie reviews')}
    </Check>

    {#if settings.reviews}
      <div class="sub">
        <!-- id="tmdb" читают окна: настройки по нему узнают, что человек сейчас печатает ключ -->
        <TextInput
          id="tmdb"
          label={t('Ключ TMDB (API Key, по желанию)', 'TMDB key (API Key, optional)')}
          bind:value={settings.tmdbKey}
          mono
          spellcheck="false"
          autocomplete="off"
          aria-describedby="tmdb-how"
          {disabled}
        />
        <ol id="tmdb-how" class="guide">
          <li>{t('Зарегистрируйся на', 'Sign up at')} <span class="ui-mono">themoviedb.org</span>{t(' — это бесплатно.', ', it\'s free.')}</li>
          <li>{t('В профиле открой Settings → API и создай ключ для личного использования.', 'In your profile, open Settings → API and create a key for personal use.')}</li>
          <li>{t('Скопируй строку «API Key» и вставь сюда.', 'Copy the "API Key" line and paste it here.')}</li>
        </ol>
        {#if !settings.tmdbKey.trim()}
          <Hint>
            {t('Ключ не обязателен: без него хватит Википедии.', "The key is optional: Wikipedia is enough without it.")}{wizard
              ? t(' Его можно вставить и позже, в настройках.', ' You can also add it later in settings.')
              : ''}
          </Hint>
        {/if}
      </div>
    {/if}

    <Check
      bind:checked={settings.gameNews}
      hint={t(
        'Пишет, когда в игре, в которую ты играешь, вышел патч. Наружу уходит только номер игры в Steam; анонсы — только на языке программы.',
        "Tells you when a game you play gets a patch. Only the game's Steam number leaves your computer; announcements only in the app's language.",
      )}
      {disabled}
    >
      {t('Новости любимых игр (Steam)', 'News about games you play (Steam)')}
    </Check>

    <Check
      bind:checked={settings.anime}
      hint={t(
        'Скажет, когда вышла новая серия. Расписание — из AniList, наружу уходит только твой список.',
        'Tells you when a new episode is out. The schedule comes from AniList; only your list leaves your computer.',
      )}
      {disabled}
    >
      {t('Новые серии аниме', 'New anime episodes')}
    </Check>

    {#if settings.anime}
      <div class="sub">
        <!-- id="anime" читают окна: пока человек печатает, настройки не сохраняются на каждую букву -->
        <TextInput
          id="anime"
          label={t('Тайтлы через запятую', 'Titles, comma-separated')}
          bind:value={settings.animeTitles}
          maxlength={ANIME_TITLES_MAX}
          spellcheck="false"
          autocomplete="off"
          {disabled}
        />
        <Hint>
          {t(
            'Названия или ссылки на Shikimori, MyAnimeList, AniList — до 10. Ссылка надёжнее: по-русски AniList знает не всё.',
            'Titles or links to Shikimori, MyAnimeList, AniList, up to 10. Links are more reliable than titles.',
          )}
        </Hint>
      </div>
    {/if}

    <Check
      bind:checked={settings.updates}
      hint={t(
        'Раз в несколько часов спрашиваем GitHub, нет ли новой версии. Ставится только по клику в меню.',
        'Every few hours we ask GitHub whether a new version is out. It installs only when you click it in the menu.',
      )}
      {disabled}
    >
      {t('Проверять обновления', 'Check for updates')}
    </Check>

    <Check bind:checked={settings.hideFromCapture} hint={t('Питомца не видно на скриншотах и стримах.', "Your pet won't show up in screenshots or streams.")} {disabled}>
      {t('Прятать от записи экрана', 'Hide from screen capture')}
    </Check>

    {#if settings.pet === 'cat'}
      <Check bind:checked={settings.feeder} hint={t('Насыпал порций — кошка ест сама, когда проголодается.', 'Fill it up and the cat eats on her own when she gets hungry.')} {disabled}>
        {t('Кормушка', 'Feeder')}
      </Check>

      <Check
        bind:checked={settings.bed}
        hint={t(
          'Лежак на полу — кошка чаще спит в нём. Его, как и миску, можно перетащить мышью.',
          'A bed on the floor: the cat sleeps in it more often. You can drag it with the mouse, like the bowl.',
        )}
        {disabled}
      >
        {t('Лежак', 'Bed')}
      </Check>

      <Check
        bind:checked={settings.litter}
        hint={t(
          'Лоток на полу — кошка иногда наведывается в него. ПКМ по лотку — убрать или поменять, а таскать его можно мышью.',
          'A litter box on the floor: the cat visits it now and then. Right-click it to scoop or change it; drag it with the mouse.',
        )}
        {disabled}
      >
        {t('Лоток', 'Litter box')}
      </Check>

      <Check
        bind:checked={settings.hunter}
        hint={t(
          'Иногда по экрану пробегает мышь, кошка гонится за ней 2–4 минуты; на резких разворотах её заносит. Мышь всегда убегает.',
          'Now and then a mouse runs across the screen and the cat chases it for 2–4 minutes, skidding on sharp turns. The mouse always gets away.',
        )}
        {disabled}
      >
        {t('Охотник', 'Hunter')}
      </Check>

      {#if settings.hunter}
        <div class="sub">
          {#each HUNTER_AREAS as a}
            <Radio name="hunterArea" value={a} bind:group={settings.hunterArea} hint={AREA_TEXT[a][1]} {disabled}>
              {AREA_TEXT[a][0]}
            </Radio>
          {/each}
        </div>
      {/if}

      <Check
        bind:checked={settings.yarn}
        hint={t(
          'Раз в час-два кошка выносит из-за края экрана клубок и пару минут катает его по панели задач, а потом укатывает обратно.',
          'Every hour or two the cat brings a ball of yarn from off screen, rolls it along the taskbar for a couple of minutes, then rolls it back.',
        )}
        {disabled}
      >
        {t('Клубок', 'Yarn')}
      </Check>
    {/if}
  </div>

  {#if settings.pet === 'cat'}
    <Group legend={t('Режим', 'Mode')}>
      {#each MODES as m}
        <Radio name="mode" value={m} bind:group={settings.mode} hint={MODE_TEXT[m][1]} {disabled}>
          {MODE_TEXT[m][0]}
        </Radio>
      {/each}
    </Group>

  {:else}
    <Group legend={t('Обустройство', 'Furnishings')}>
      <Check bind:checked={settings.pennyBowl} {disabled}>{t('Миска Пенни', 'Penny’s bowl')}</Check>
      <Check bind:checked={settings.pennyBottle} {disabled}>{t('Поилка', 'Water bottle')}</Check>
      <Check bind:checked={settings.pennyHouse} {disabled}>{t('Домик', 'Hideout')}</Check>
      <Check bind:checked={settings.pennyHammock} {disabled}>{t('Гамачок', 'Hammock')}</Check>
    </Group>

    <Group legend={t('Как часто Пенни сама начинает играть', 'How often Penny starts playing')}>
      {#each PENNY_PLAY as play}
        <Radio name="pennyPlay" value={play} bind:group={settings.pennyPlay} {disabled}>{PLAY_TEXT[play]}</Radio>
      {/each}
    </Group>

    <Check bind:checked={settings.pennyStash} {disabled}
      hint={t('Пенни иногда относит лакомства в нычку.', 'Penny sometimes takes treats to her stash.')}>
      {t('Прятать лакомства', 'Stash treats')}
    </Check>
    <Check bind:checked={settings.pennyNibble} {disabled}
      hint={t('Пенни иногда сама устраивает шуточный укус.', 'Penny occasionally gives a playful nibble on her own.')}>
      {t('Шуточные укусы', 'Playful nibbles')}
    </Check>
    <Check bind:checked={settings.pennyCursor} {disabled}
      hint={t('Редкая шалость или месть. Два клика сразу освобождают курсор.', 'A rare prank or payback. Click twice to get the cursor back.')}>
      {t('Пенни уносит курсор', 'Penny can steal the cursor')}
    </Check>
  {/if}

  <Group legend={t('Разговорчивость', 'Chattiness')}>
    {#each CHATTER as c}
      <Radio name="chatter" value={c} bind:group={settings.chatter} hint={CHATTER_TEXT[c][1]} {disabled}>
        {CHATTER_TEXT[c][0]}
      </Radio>
    {/each}
  </Group>
{/if}

<style>
  .pets {
    display: flex;
    gap: 14px;
    padding: var(--ui-b) calc(var(--ui-b) * 2 + var(--ui-lift)) calc(var(--ui-b) * 2 + var(--ui-lift)) var(--ui-b);
  }
  /* пять окрасов не влезут в узкое окно одной строкой с подписями — подпись одна, под рядом */
  .coats {
    display: flex;
    flex-wrap: wrap;
    /* тень выбранной карточки (контур + подъём) не должна наезжать на соседку */
    gap: calc(var(--ui-b) * 3);
    padding: var(--ui-b) calc(var(--ui-b) * 2 + var(--ui-lift)) calc(var(--ui-b) * 2 + var(--ui-lift)) var(--ui-b);
  }
  /* 5 × (64 + 4) + 4 × 9 = 376px: ряд влезает и в самое узкое окно настроек (460px) */
  .coats :global(.card) {
    padding: 4px 2px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: var(--ui-b);
  }

  .toggles {
    margin-bottom: var(--ui-s3);
  }
  /* строки галочек разделены чертой, как страницы блокнота */
  .toggles > :global(label),
  .sub {
    border-bottom: 2px solid var(--ui-line);
  }
  .sub {
    padding: 10px 0 10px 33px;
  }
  .guide {
    margin: 0;
    padding-left: 20px;
    color: var(--ui-muted);
    user-select: text;
  }
  .sub :global(.muted) {
    margin: 6px 0 0;
  }
</style>
