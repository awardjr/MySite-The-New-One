<script lang="ts">
	import Header from './Header.svelte';
	import Footer from './Footer.svelte';
	import Lightbox from '#lib/components/Lightbox.svelte';
	import { asset } from '$app/paths';
	import { page } from '$app/state';
	import { fade } from 'svelte/transition';
	import './layout.css';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let siteName = $derived(data.siteName);

	const reduceMotion =
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<svelte:head>
	{#if page.error}
		<title>{siteName ? `${page.error.message} - ${siteName}` : page.error.message}</title>
	{/if}
	<link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" />
	<link rel="alternate" type="application/rss+xml" title="{siteName} blog" href="/blog/rss.xml" />
</svelte:head>

<div
	class="flex min-h-dvh flex-col bg-page text-body transition-colors has-data-save-bar:pb-(--save-bar-height)"
>
	<a href="#content" class="skip-link">Skip to content</a>
	<Header sections={data.sections} {siteName} />
	<div class="flex-1 lg:offset-scrollbar">
		<main
			id="content"
			tabindex="-1"
			class="mx-auto max-w-5xl scroll-mt-16 px-safe-4 py-8 outline-none sm:px-safe-6"
		>
			<div class="grid grid-cols-1">
				{#key page.url.pathname}
					<div
						class="col-start-1 row-start-1"
						in:fade={{ duration: reduceMotion ? 0 : 69 }}
						out:fade={{ duration: reduceMotion ? 0 : 69 }}
					>
						{@render children()}
					</div>
				{/key}
			</div>
		</main>
	</div>
	<Footer {siteName} />
	<Lightbox />
</div>
