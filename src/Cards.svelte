<script lang="ts">
  import { untrack } from 'svelte';
  import * as cards from './lib/cards';
  import * as wrapped from './lib/wrapped';
  import type { Stats } from './lib/stats';
  import type { Prize } from './lib/awards';
  import type { Facts } from './lib/diary';
  import type { Celebrations } from './lib/celebrations';
  import { t } from './lib/i18n';
  import { Button, Hint, Section } from './ui';
  import CardExport from './CardExport.svelte';

  let { stats, appearance, prize, pages, celebrations, now, requestedCard = $bindable(null) }: { stats: Stats; appearance: cards.Appearance; prize: Prize; pages: Facts[]; celebrations: Celebrations; now: number; requestedCard?: cards.Card | null } = $props();
  const weeks = $derived(wrapped.weeks(pages, now));
  let selected = $state<cards.Card | null>(null);
  let preview = $state<HTMLDivElement>();
  function pet() { selected = cards.petCard(cards.snapshot(appearance, stats, prize, Date.now())); }
  $effect(() => {
    const key = requestedCard;
    if (!key) return;
    untrack(() => {
      selected = key;
      requestedCard = null;
    });
  });
  $effect(() => { if (selected && preview) preview.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
</script>

<Section title={t('Карточка для друзей', 'A card for friends')}>
  <Hint>{t('Твой питомец в нынешнем окрасе, возрасте и наряде. Без названий программ и окон.', 'Your pet with her current coat, age and outfit. No program or window names.')}</Hint>
  <Button onclick={pet}>{t('Собрать карточку', 'Make a pet card')}</Button>
</Section>
<Section title={t('Недельный итог', 'Weekly Wrapped')} rule>
  <Hint>{t('Завершённые недели, с понедельника по воскресенье. Итог собирается из сохранившихся записей дневника.', 'Completed weeks, Monday to Sunday. Each recap uses the diary entries still available.')}</Hint>
  {#if weeks.length}
    <div class="choices">
      {#each weeks as w (w.start)}
        <Button onclick={() => (selected = cards.weekCard(cards.snapshot(appearance, stats, prize, Date.now()), w))}>{w.start} — {w.end} · {w.days.length}/7</Button>
      {/each}
    </div>
  {:else}<Hint>{t('Первая неделя появится в понедельник, если есть записи за прошлую неделю.', 'Your first recap appears on Monday if there are entries from the previous week.')}</Hint>{/if}
</Section>
<Section title={t('Подарки к годовщине', 'Anniversary gifts')} rule>
  {#if celebrations.gifts.length}
    <div class="choices">
      {#each [...celebrations.gifts].reverse() as g (g.year)}
        <Button onclick={() => (selected = cards.anniversaryCard(g.pet, g.year))}>{t(`Годовщина №${g.year}`, `Anniversary #${g.year}`)}</Button>
      {/each}
    </div>
  {:else}<Hint>{t('Когда наступит годовщина, кошка дождётся спокойного момента и предложит тебе подарок.', 'When your anniversary arrives, the cat will wait for a quiet moment and offer you a gift.')}</Hint>{/if}
</Section>
{#if selected}
  <div bind:this={preview}><Section title={t('Превью · так сохранится PNG', 'Preview · your PNG will look like this')} rule><CardExport card={selected} /></Section></div>
{/if}

<style>
  .choices { display: flex; flex-wrap: wrap; gap: var(--ui-s3); padding: var(--ui-b); }
</style>
