<script lang="ts">
	import { faImage } from '@fortawesome/free-solid-svg-icons';
	import Fa from 'svelte-fa';
	import { openLightbox } from '#lib/lightbox.svelte.js';
	import { srcset } from '#lib/responsiveImage.js';

	let { src, alt, wide = false }: { src: string; alt: string; wide?: boolean } = $props();

	let frame = $derived(wide ? 'aspect-video w-full sm:w-64 md:w-80' : 'h-40 w-40 sm:h-32 sm:w-32');
	let sizes = $derived(
		wide
			? '(min-width: 768px) 320px, (min-width: 640px) 256px, 100vw'
			: '(min-width: 640px) 128px, 160px'
	);
</script>

{#if src}
	<button
		type="button"
		class={wide ? 'max-sm:w-full' : undefined}
		onclick={() => openLightbox(src, alt)}
		aria-label={`View larger image of ${alt}`}
	>
		<img
			{src}
			srcset={srcset(src)}
			{sizes}
			{alt}
			loading="lazy"
			decoding="async"
			class={['cursor-pointer rounded-md object-cover ring-1 ring-card-ring', frame]}
		/>
	</button>
{:else}
	<div
		aria-hidden="true"
		class={[
			'flex items-center justify-center rounded-md border border-image-placeholder-border bg-image-placeholder text-image-placeholder-text',
			frame
		]}
	>
		<Fa icon={faImage} class="h-6 w-6" />
	</div>
{/if}
