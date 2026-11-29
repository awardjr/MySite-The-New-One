<script lang="ts">
	const sides = ['left', 'right'] as const;
	const leftArrow = 'ArrowLeft';
	const rightArrow = 'ArrowRight';
	let flipped = $state({ left: false, right: false });
	const timers: Record<string, ReturnType<typeof setTimeout>> = {};

	function flip(side: (typeof sides)[number], keys: boolean = false) {
		flipped[side] = true;
		if (keys) {
			return;
		}
		clearTimeout(timers[side]);
		timers[side] = setTimeout(() => unflip(side), 69);
	}

	function unflip(side: (typeof sides)[number]) {
		flipped[side] = false;
	}

	function on_key_down(event: KeyboardEvent) {
		switch (event.key) {
			case leftArrow:
				flip('left', true);
				break;

			case rightArrow:
				flip('right', true);
				break;
		}
	}

	function on_key_up(event: KeyboardEvent) {
		switch (event.key) {
			case 'ArrowLeft':
				unflip('left');
				break;

			case 'ArrowRight':
				unflip('right');
				break;
		}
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
					style:transition-duration={flipped[side] ? '69ms' : '69ms'}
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

<svelte:window on:keydown={on_key_down} on:keyup={on_key_up} />
