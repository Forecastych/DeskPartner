<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { emitTo } from '@tauri-apps/api/event';
  import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
  import { onMount } from 'svelte';
  import { Placer } from './lib/fall';
  import { PENNY_DISH, PENNY_DISH_PALETTE } from './lib/pennyDish';
  import { bowlFrame, dishFrame, draw, hitMask, SIZE } from './lib/sprite';

  /**
   * Что пишет окно кошки: сколько корма насыпано и где стоит миска (физ. px, как в place_pet).
   * Голод, кормушку и место считает оно, миска только рисует и встаёт куда сказали.
   */
  interface BowlState {
    on: boolean;
    penny: boolean;
    portions: number;
    x: number | null;
    bottom: number | null;
    /** Упала: бросили или рамку под ней убрали. */
    fall: boolean;
  }

  let canvas: HTMLCanvasElement;
  let portions = 0;
  let on = false;
  let penny = false;
  let lastMask = '';
  const placer = new Placer(
    (s) => void invoke('place_pet', { ...s }).catch(console.error),
    () => window.devicePixelRatio,
  );

  function render() {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const frame = !on ? [] : penny ? dishFrame(PENNY_DISH, portions) : bowlFrame(portions);
    draw(ctx, frame, penny ? PENNY_DISH_PALETTE : undefined);
    const mask = hitMask(frame);
    const key = mask.join(',');
    if (key === lastMask) return;
    lastMask = key;
    invoke('set_hit_mask', { rows: mask }).catch(console.error);
  }

  /**
   * ЛКМ: потащили — миска переезжает, щёлкнули — насыпать. ПКМ — забрать порцию.
   * Что из этого выйдет и куда миска упадёт, решает окно кошки.
   */
  async function poke(e: PointerEvent) {
    if (!on) return;
    if (e.button !== 0) return void emitTo('pet', 'bowl-click', { button: e.button }).catch(console.error);
    let drop: { x: number; bottom: number } | null = null;
    try {
      placer.grab();
      drop = await invoke<{ x: number; bottom: number } | null>('drag_window', { grab: null });
    } catch (err) {
      console.error(err);
    } finally {
      placer.release(drop);
    }
    if (drop) emitTo('pet', 'bowl-drop', drop).catch(console.error);
    else emitTo('pet', 'bowl-click', { button: 0 }).catch(console.error);
  }

  onMount(() => {
    render();
    const unlisten = getCurrentWebviewWindow().listen<BowlState>('bowl', (e) => {
      on = e.payload.on;
      penny = e.payload.penny;
      portions = e.payload.portions;
      render();
      const { x, bottom, fall } = e.payload;
      if (on && x !== null && bottom !== null) placer.go({ x, bottom }, fall);
    });
    // окно кошки могло открыться раньше и уже всё сказать — спросим ещё раз
    void unlisten.then(() => emitTo('pet', 'bowl-hello')).catch(console.error);
    return () => {
      placer.stop();
      unlisten.then((off) => off());
    };
  });
</script>

<svelte:window oncontextmenu={(e) => e.preventDefault()} />

<canvas bind:this={canvas} width={SIZE} height={SIZE} onpointerdown={poke}></canvas>

<style>
  /* Та же геометрия, что у кошки: квадрат по центру окна, Rust считает попадание так же. */
  canvas {
    position: absolute;
    inset: 0;
    margin: auto;
    width: min(100vw, 100vh);
    height: min(100vw, 100vh);
    image-rendering: pixelated;
  }
</style>
