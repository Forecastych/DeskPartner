<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { emitTo } from '@tauri-apps/api/event';
  import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
  import { onMount } from 'svelte';
  import { Placer, type Spot } from './lib/fall';
  import { pennyPropFrame, PENNY_PROP_PALETTE, type PennyPropState, type PennyStationKind } from './lib/pennyProps';
  import { draw, flip, hitMask, SIZE } from './lib/sprite';

  const STATIONS: Record<string, PennyStationKind | undefined> = {
    'penny-bottle': 'bottle',
    'penny-house': 'house',
    'penny-hammock': 'hammock',
  };
  const NO_MASK: number[] = Array(SIZE).fill(0);
  const THROUGH = new Set(['Z']);
  const win = getCurrentWebviewWindow();
  const station = STATIONS[win.label];

  let canvas: HTMLCanvasElement;
  let startDrag: (event: PointerEvent) => void = () => {};

  onMount(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let disposed = false;
    let wanted: PennyPropState | null = null;
    let rendering = false;
    let lastPlace = '';
    let dragging = false;
    let rows = NO_MASK;
    let lastMask = '';
    const put = (spot: Spot) => invoke('place_pet', { ...spot });
    const placer = new Placer((spot) => void put(spot).catch(console.error), () => window.devicePixelRatio);
    const placeStation = (state: PennyPropState) => {
      placer.go({ x: Math.round(state.x), bottom: Math.round(state.bottom) }, state.fall ?? false);
    };

    const publishMask = (mask: number[]) => {
      rows = mask;
      const key = mask.join(',');
      if (key === lastMask) return;
      lastMask = key;
      void invoke('set_hit_mask', { rows: mask }).catch((err) => {
        if (lastMask === key) lastMask = '';
        console.error(err);
      });
    };

    const render = (state: PennyPropState | null) => {
      if (!state) {
        ctx.clearRect(0, 0, SIZE, SIZE);
        if (station) publishMask(NO_MASK);
        return;
      }
      const frame = pennyPropFrame(state.kind, state.stage);
      const art = state.facing === -1 ? flip(frame) : frame;
      draw(ctx, art, PENNY_PROP_PALETTE);
      if (station) publishMask(hitMask(art, THROUGH));
    };

    if (station) {
      publishMask(NO_MASK);
      startDrag = (event) => {
        if (event.button !== 0 || dragging || !wanted) return;
        // The native mask filters the window. Recheck the current frame if it
        // changed since the last cursor poll.
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor((event.clientX - rect.left) * SIZE / rect.width);
        const y = Math.floor((event.clientY - rect.top) * SIZE / rect.height);
        if (x < 0 || x >= SIZE || !((rows[y] ?? 0) & (1 << x))) return;
        dragging = true;
        placer.grab();
        void invoke<Spot | null>('drag_window', { grab: null })
          .catch((err) => {
            console.error(err);
            return null;
          })
          .then((drop) => {
            placer.release(drop);
            dragging = false;
            if (disposed) return;
            if (drop) return emitTo('pet', 'penny-prop-drop', { kind: station, ...drop });
            if (wanted) placeStation(wanted);
          })
          .catch(console.error);
      };
    }

    const paint = async () => {
      if (rendering) return;
      rendering = true;
      try {
        while (!disposed && wanted) {
          const state: PennyPropState = wanted;
          const x = Math.round(state.x);
          const bottom = Math.round(state.bottom);
          const place = `${x},${bottom}`;
          if (place !== lastPlace) {
            ctx.clearRect(0, 0, SIZE, SIZE);
            try {
              await put({ x, bottom });
            } catch (err) {
              if (wanted !== state) continue;
              throw err;
            }
            lastPlace = place;
          }
          if (wanted !== state) continue;
          if (!disposed) render(state);
          break;
        }
      } finally {
        rendering = false;
      }
    };

    const listener = win.listen<PennyPropState | null>('penny-prop-frame', ({ payload }) => {
      if (disposed) return;
      wanted = payload;
      if (station) {
        render(payload);
        if (!payload) {
          placer.stop();
          if (!dragging) placer.release(null);
        } else if (!dragging) placeStation(payload);
      } else if (payload) void paint().catch(console.error);
      else render(null);
    });
    const grab = station ? win.listen('drag-start', () => {
      if (!disposed) void emitTo('pet', 'penny-prop-grab', station).catch(console.error);
    }) : undefined;

    void Promise.all([listener, grab]).then(async () => {
      if (!disposed) await emitTo('pet', 'penny-prop-ready', win.label);
    }).catch(console.error);

    return () => {
      disposed = true;
      placer.stop();
      for (const off of [listener, grab]) void off?.then((unlisten) => unlisten()).catch(console.error);
    };
  });
</script>

<svelte:window oncontextmenu={(event) => event.preventDefault()} />
<canvas bind:this={canvas} width={SIZE} height={SIZE} aria-hidden="true" class:draggable={!!station} onpointerdown={(event) => startDrag(event)}></canvas>

<style>
  canvas {
    position: absolute;
    inset: 0;
    margin: auto;
    width: min(100vw, 100vh);
    height: min(100vw, 100vh);
    image-rendering: pixelated;
    pointer-events: none;
  }
  canvas.draggable {
    pointer-events: auto;
  }
</style>
