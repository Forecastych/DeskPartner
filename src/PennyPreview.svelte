<script lang="ts">
  import { PENNY_PALETTE, pennyAnimations } from './lib/pennySprite';
  import { draw, SIZE } from './lib/sprite';

  let canvas: HTMLCanvasElement;

  $effect(() => {
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, pennyAnimations(new Date()).anims.sit.frames[0], PENNY_PALETTE);
  });
</script>

<canvas bind:this={canvas} width={SIZE} height={SIZE} aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    width: 64px;
    height: 64px;
    image-rendering: pixelated;
  }
</style>
