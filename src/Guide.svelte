<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import { onMount } from 'svelte';
  import { t } from './lib/i18n';
  import { parse, type Pet } from './lib/settings';
  import { tauriBackend } from './lib/store';
  import { Button, Dialog, Hint, Section } from './ui';

  const win = getCurrentWindow();
  const hasReleaseNotes = win.label === 'whats-new';
  let notes = $state(hasReleaseNotes);
  let pet = $state<Pet | null>(null);

  onMount(() => {
    const refresh = () => {
      void tauriBackend(invoke).load('settings').then((raw) => {
        pet = parse(raw).pet;
      }).catch(console.error);
    };
    const off = win.listen('pet-changed', refresh);
    refresh();
    return () => void off.then((f) => f()).catch(console.error);
  });
</script>

<Dialog title={notes ? t('Что нового', "What's new") : t('Быстрый гайд', 'Quick guide')} minimizable={false}>
  {#if notes}
    <Section title={t('Что нового в DeskPartner 2.0', "What's new in DeskPartner 2.0")}>
      <ul class="updates">
        <li>{t('Пенни ждёт в разделе «Настройки → Выбор питомца → Особенные».', 'Find Penny under Settings → Choose a pet → Special.')}</li>
        <li>{t('У каждого питомца свой дневник и статистика. Настройки и меню показывают возможности выбранного питомца.', 'Each pet has her own diary and stats. Settings and the menu show features for your selected pet.')}</li>
        {#if pet === 'cat'}
          <li>{t('В статистике кошки появились открытки, итоги недели и экспорт записей дневника в PNG.', 'The cat’s Stats now has cards, weekly recaps and PNG diary exports.')}</li>
        {:else if pet === 'penny'}
          <li>{t('Пенни шуршит бумажкой, грызёт рамки и собирает лакомства. Загляните в её меню и статистику.', 'Penny plays with paper, nibbles window frames and stashes treats. See her menu and Stats.')}</li>
        {/if}
      </ul>
      <Hint>{t('Гайд можно снова открыть в настройках.', 'You can reopen this guide from Settings.')}</Hint>
    </Section>
  {:else}
    <Section title={t('Управление', 'Controls')}>
      <dl>
        <dt>{t('ПКМ', 'Right-click')}</dt><dd>{t('Меню питомца или значка в трее', 'Open the pet or tray menu')}</dd>
        <dt>{t('Shift + ЛКМ', 'Shift + drag')}</dt><dd>{t('Подхватить питомца на ходу и перетащить', 'Pick up and move your pet on the go')}</dd>
        <dt>{t('Alt + клик', 'Alt + click')}</dt><dd>{t('Кликнуть сквозь питомца', 'Click through your pet')}</dd>
        {#if pet}
          <dt>Ctrl / Esc</dt><dd>{pet === 'penny'
            ? t('Удерживать Ctrl, чтобы показать лакомство на курсоре. Esc убирает его.', 'Hold Ctrl to show a treat on the pointer. Press Esc to hide it.')
            : t('Удерживать Ctrl для лазера, нажать Esc, чтобы выключить', 'Hold Ctrl for the laser, press Esc to turn it off')}</dd>
        {/if}
        <dt>Ctrl + Alt + H</dt><dd>{t('Спрятать или вернуть питомца и предметы', 'Hide or show the pet and items')}</dd>
      </dl>
    </Section>
    <Section title={t('Где что найти', 'Where to find things')} rule>
      <ul class="updates">
        <li>{t('В настройках из трея можно выбрать темы новостей, разговорчивость и автозапуск.', 'Open Settings from the tray to choose news topics, chat frequency and startup.')}</li>
        <li>{t('«Расскажи новость» в меню питомца покажет новость по выбранным темам.', 'Choose “Tell me some news” in the pet menu to ask for a headline from your topics.')}</li>
        <li>{t('Фокус в меню или трее — таймер для работы. Дневник питомца можно открыть в статистике.', 'Use the pet or tray menu for the focus timer. Find your pet’s diary in Stats.')}</li>
        {#if pet === 'penny'}
          <li>{t('В меню можно угостить Пенни, пошуршать бумажкой и дать ей погрызть рамку окна. Выберите «Пенни!» три раза, чтобы подозвать её к курсору.', 'Use her menu to offer a treat, rustle paper or give her a window frame to nibble. Choose “Penny!” three times to call her to the pointer.')}</li>
          <li>{t('Миску, поилку, домик и гамачок можно включать в настройках и перетаскивать мышью. Нычка видна в статистике.', 'Toggle the bowl, water bottle, hideout and hammock in Settings and drag them to move them. Find her stash in Stats.')}</li>
          <li>{t('Если вы включили шалость с курсором, два клика освобождают его.', 'If you enable the pointer prank, click twice to get your pointer back.')}</li>
        {:else if pet === 'cat'}
          <li>{t('Окрас, внешний вид и масштаб меняются в настройках. Наряды, подарок и открытки доступны в статистике.', 'Change the coat, appearance and size in Settings. Find outfits, the trophy and cards in Stats.')}</li>
        {/if}
      </ul>
    </Section>
  {/if}

  {#snippet footer()}
    {#if hasReleaseNotes}
      <Button onclick={() => (notes = !notes)}>
        {notes ? t('Хоткеи и функции', 'Shortcuts and features') : t('Что нового', "What's new")}
      </Button>
    {/if}
    <Button variant="primary" onclick={() => win.close().catch(console.error)}>{t('Готово', 'Done')}</Button>
  {/snippet}
</Dialog>

<style>
  .updates {
    margin: 0;
    padding-left: 1.2rem;
  }
  .updates li + li { margin-top: var(--ui-s2); }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--ui-s2) var(--ui-s3);
    margin: 0;
  }
  dt { font-family: var(--ui-mono); font-weight: 700; }
  dd { margin: 0; }
</style>
