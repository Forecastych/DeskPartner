<script lang="ts">
  import { emitTo } from '@tauri-apps/api/event';
  import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
  import { onMount } from 'svelte';
  import { t } from './lib/i18n';
  import type { SceneKind, SceneStatus } from './lib/pennyScenes';
  import { Button } from './ui';

  type TestKind = SceneKind | 'cursor';
  type TestStatus = SceneStatus | 'approaching';

  const scenes: [TestKind, string, string][] = [
    ['icon', 'Погрызть иконку', 'Nibble an icon'],
    ['line', 'Погрызть строку', 'Nibble a line'],
    ['frame', 'Погрызть окно', 'Nibble a window'],
    ['paper', 'Покатать шарик', 'Roll the paper ball'],
    ['treat', 'Съесть лакомство', 'Eat a treat'],
    ['drink', 'Попить из поилки', 'Drink from the bottle'],
    ['house', 'Уснуть в домике', 'Nap in the house'],
    ['hammock', 'Уснуть в гамаке', 'Nap in the hammock'],
    ['stash', 'Спрятать лакомство', 'Stash a treat'],
    ['trinket', 'Принести блестяшку', 'Bring a trinket'],
    ['cursor', 'Утащить курсор', 'Steal the cursor'],
  ];
  const messages: Record<TestStatus, [string, string]> = {
    queued: ['Ждёт свободного момента', 'Waiting for a quiet moment'],
    approaching: ['Пенни бежит к курсору', 'Penny is running towards the cursor'],
    running: ['Сценка идёт', 'Scene running'],
    done: ['Сценка завершена', 'Scene complete'],
    'no-place': ['Пенни не нашла подходящее место', 'Penny couldn’t find a suitable spot'],
    interrupted: ['Сценка прервана', 'Scene interrupted'],
    quiet: ['Ждёт конца фокуса, созвона или полноэкранного режима', 'Waiting for focus, a call or fullscreen to end'],
    busy: ['Пенни занята', 'Penny is busy'],
  };
  const cursorMessages: Partial<Record<TestStatus, [string, string]>> = {
    queued: ['Пенни заметит курсор и подбежит к нему', 'Penny will spot the cursor and run to it'],
    running: ['Кликни дважды, чтобы вернуть курсор', 'Click twice to get the cursor back'],
    done: ['Курсор снова свободен', 'The cursor is free again'],
    'no-place': ['Пенни не успела схватить курсор', 'Penny didn’t grab the cursor in time'],
  };
  let status = $state<{ kind: TestKind; phase: TestStatus } | null>(null);

  onMount(() => {
    const off = getCurrentWebviewWindow().listen<NonNullable<typeof status>>('penny-dev-status', ({ payload }) => status = payload);
    return () => { void off.then((stop) => stop()); };
  });

  function run(kind: TestKind) {
    status = { kind, phase: 'queued' };
    void emitTo('pet', 'dev-penny', kind).catch(console.error);
  }
</script>

<details>
  <summary>{t('Проверка сценок Пенни', 'Test Penny’s scenes')}</summary>
  <div class="scenes">
    {#each scenes as [kind, ru, en] (kind)}
      <Button onclick={() => run(kind)}>{t(ru, en)}</Button>
    {/each}
  </div>
  {#if status}
    <small role="status">{t(...((status.kind === 'cursor' && cursorMessages[status.phase]) || messages[status.phase]))}</small>
  {/if}
</details>

<style>
  details { margin-top: .75rem; }
  summary { font-weight: 600; cursor: pointer; }
  .scenes { display: flex; gap: .4rem; flex-wrap: wrap; margin-block: .6rem; }
</style>
