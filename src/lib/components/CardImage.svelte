<script lang="ts">
	import { srcset } from '#lib/responsiveImage.js';

	let { src, sizes, class: className }: { src: string; sizes: string; class?: string } = $props();
</script>

<div class={['aspect-video overflow-hidden border-b border-card-border', className]}>
	<img
		{src}
		srcset={srcset(src)}
		{sizes}
		alt=""
		loading="lazy"
		decoding="async"
		class="h-full w-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
	/>
</div>
