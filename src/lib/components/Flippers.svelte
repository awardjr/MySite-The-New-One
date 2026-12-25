<script lang="ts">
	const sides = ['left', 'right'] as const;
	type Side = (typeof sides)[number];

	const keySides: Record<string, Side | undefined> = { ArrowLeft: 'left', ArrowRight: 'right' };
	const timers: Partial<Record<Side, ReturnType<typeof setTimeout>>> = {};
	let flipped = $state({ left: false, right: false });

	function flip(side: Side) {
		flipped[side] = true;
		clearTimeout(timers[side]);
		timers[side] = setTimeout(() => (flipped[side] = false), 69);
	}

	function onKey(event: KeyboardEvent) {
		const side = keySides[event.key];
		if (side) flipped[side] = event.type === 'keydown';
	}
</script>

<div class="mt-12 flex justify-center gap-6">
	{#each sides as side (side)}
		<button type="button" aria-label="Flip the {side} flipper" onclick={() => flip(side)}>
			<svg viewBox="113 270 388 308" class={['w-28', side === 'left' && '-scale-x-100']}>
				<g
					class="transition-transform motion-reduce:transition-none"
					style:transform-origin="421.8px 407px"
					style:transform="rotate({flipped[side] ? -1 : -49}deg)"
					style:transition-duration="69ms"
				>
					<path
						d="M147.31 275.985c-20.196-.23-31.676 32.785-12.646 43.386 87.042 50.526 175.913 102.776 261.92 152.034
						 35.522 13.912 75.596-3.603 89.508-39.125
						 13.912-35.523-3.607-75.598-39.13-89.51-103.56-22.994-199.013-43.756-295.503-66.28-1.418-.327-2.805-.49-4.15-.506zm273.49 107.94a24.02 22.947
						 21.388 0 1 9.37 1.72 24.02 22.947 21.388 0 1 13.996 30.128 24.02 22.947 21.388 0 1-30.732 12.61 24.02 22.947 21.388 0 1-13.997-30.127
						 24.02 22.947 21.388 0 1 21.364-14.332z"
						class="fill-primary"
					/>
				</g>
			</svg>
		</button>
	{/each}
</div>

<svelte:window onkeydown={onKey} onkeyup={onKey} />
