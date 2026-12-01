<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import AdminNav from './AdminNav.svelte';
	import SiteNav from './SiteNav.svelte';
	import type { LayoutData } from './$types';

	let { sections, siteName }: { sections: LayoutData['sections']; siteName: string } = $props();

	let menuOpen = $state(false);

	let inAdminArea = $derived(
		page.url.pathname === resolve('admin') || page.url.pathname.startsWith(`${resolve('admin')}/`)
	);
</script>

<header
	class="sticky top-0 z-50 w-full border-b border-chrome-border bg-header lg:offset-scrollbar"
>
	{#if inAdminArea}
		<AdminNav bind:menuOpen />
	{:else}
		<SiteNav {sections} {siteName} bind:menuOpen />
	{/if}
</header>
