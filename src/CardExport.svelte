<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { type Card } from './lib/cards';
  import { render, png } from './lib/cardCanvas';
  import { t } from './lib/i18n';
  import { Button, Hint } from './ui';

  let { card }: { card: Card } = $props();
  let canvas: HTMLCanvasElement;
  let busy = $state(false);
  let error = $state(false);
  let saved = $state('');
  let ready = $state(false);

  $effect(() => {
    const current = card;
    if (!canvas) return;
    error = false; saved = ''; ready = false;
    try { render(canvas, current); ready = true; } catch (e) { error = true; console.error(e); }
  });

  async function save() {
    if (busy || !ready) return;
    busy = true; error = false; saved = '';
    const current = card;
    try {
      const bytes = await png(canvas);
      const path = await invoke<string | null>('save_card_png', { bytes, name: `DeskPartner-${current.tag}.png` });
      if (path) saved = path;
    } catch (e) { error = true; console.error(e); }
    finally { busy = false; }
  }
</script>

<div class="export">
  <canvas bind:this={canvas} aria-label={`${card.title}. ${card.subtitle}. ${card.body ?? ''} ${card.rows.map((r) => `${r.label}: ${r.value}`).join('. ')}. ${card.note}`}></canvas>
  <div class="actions"><Button disabled={busy || !ready} onclick={save}>{busy ? t('Сохраняем…', 'Saving…') : t('Сохранить PNG…', 'Save PNG…')}</Button></div>
  {#if error}<Hint tone="note">{t('Не удалось создать или сохранить картинку. Попробуй ещё раз и проверь доступ к выбранной папке.', 'Could not create or save the image. Try again and check access to the selected folder.')}</Hint>{/if}
  {#if saved}<p class="result" role="status">{t('Сохранено: ', 'Saved: ')}{saved}</p>{/if}
</div>

<style>
  .export { display: grid; gap: var(--ui-s4); }
  canvas { width: 100%; height: auto; display: block; border: var(--ui-b) solid var(--ui-line); box-sizing: border-box; }
  .actions { display: flex; justify-content: center; padding: var(--ui-b); }
  .result { margin: 0; overflow-wrap: anywhere; color: var(--ui-muted); font: var(--ui-font); }
</style>
