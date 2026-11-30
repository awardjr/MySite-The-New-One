<script lang="ts">
	import PageMeta from '#lib/components/PageMeta.svelte';
	import PostContent from '#lib/components/PostContent.svelte';
	import { openLightbox } from '#lib/lightbox.svelte.js';
	import { srcset } from '#lib/responsiveImage.js';
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import { runEmbedScripts } from '#lib/embedScripts.js';

	let { data }: PageProps = $props();
	let { post } = $derived(data);
	let content: HTMLDivElement | undefined = $state();

	afterNavigate(() => {
		if (!content) return;
		runEmbedScripts(content).catch((err) => {
			console.error('Could not run the embedded scripts:', err);
		});
	});
</script>

<PageMeta
	title={post.title}
	description={post.preview}
	image={post.image}
	publishedDate={post.date}
	noindex={post.draft}
/>

<section class="py-6 sm:py-10">
	<a href={resolve('blog')} class="text-base font-medium text-link hover:underline"
		>← Back to Blog</a
	>

	<article class="mt-4 max-w-3xl">
		{#if post.draft}
			<p
				class="mb-4 rounded-lg border border-danger-border px-3 py-2 text-base font-medium text-danger-text"
			>
				Draft preview — this post is hidden from the public blog.
			</p>
		{/if}

		{#if post.image}
			<button
				type="button"
				onclick={() => openLightbox(post.image, post.title)}
				aria-label={`View larger image for ${post.title}`}
				class="block w-full"
			>
				<img
					src={post.image}
					srcset={srcset(post.image)}
					sizes="(min-width: 816px) 768px, 100vw"
					fetchpriority="high"
					alt={post.title}
					class="mb-6 aspect-video w-full cursor-pointer rounded-lg object-cover ring-1 ring-photo-ring"
				/>
			</button>
		{/if}

		<h1 class="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
			{post.title}
		</h1>
		<p class="mt-1 text-eyebrow">{post.displayDate}</p>

		<PostContent bind:element={content} class="mt-6 text-lg leading-relaxed text-copy">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			{@html post.content}
		</PostContent>
	</article>
</section>
