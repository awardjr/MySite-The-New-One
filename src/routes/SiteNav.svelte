<script lang="ts">
	import { slide } from 'svelte/transition';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import MenuButton from '#lib/components/MenuButton.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import type { LayoutData } from './$types';

	type Sections = LayoutData['sections'];

	let {
		sections,
		siteName,
		menuOpen = $bindable()
	}: { sections: Sections; siteName: string; menuOpen: boolean } = $props();

	const allNavItems: { href: string; label: string; section?: keyof Sections }[] = [
		{ href: resolve('/'), label: 'Home' },
		{ href: resolve('blog'), label: 'Posts', section: 'blog' },
		{ href: resolve('press'), label: 'Press & Appearances', section: 'press' },
		{ href: resolve('works'), label: 'Works', section: 'works' },
		{ href: resolve('pinball'), label: 'Pinball', section: 'pinball' },
		{ href: resolve('contact'), label: 'Contact', section: 'contact' }
	];
	let navItems = $derived(allNavItems.filter((item) => !item.section || sections[item.section]));

	let navLinks: HTMLAnchorElement[] = $state([]);
	let hoveredIndex: number | null = $state(null);
	let activeIndex = $derived(navItems.findIndex((item) => isActiveItem(item.href)));
	let underlineIndex = $derived(hoveredIndex ?? activeIndex);
	let underline = $state({ left: 0, width: 0, top: 0 });
	let underlineReady = $state(false);
	let activeBar = $state({ left: 0, width: 0, top: 0 });

	function isActiveItem(href: string): boolean {
		const { pathname } = page.url;
		return pathname === href || (href !== resolve('/') && pathname.startsWith(`${href}/`));
	}

	function ariaCurrent(href: string): 'page' | 'true' | undefined {
		if (page.url.pathname === href) return 'page';
		return isActiveItem(href) ? 'true' : undefined;
	}

	function placeBar(bar: typeof underline, link: HTMLAnchorElement | undefined): boolean {
		if (!link) {
			bar.width = 0;
			return false;
		}
		bar.left = link.offsetLeft;
		bar.width = link.offsetWidth;
		bar.top = link.offsetTop + link.offsetHeight - 2;
		return true;
	}

	function updateBars() {
		placeBar(activeBar, navLinks[activeIndex]);
		if (placeBar(underline, navLinks[underlineIndex])) underlineReady = true;
	}

	$effect(() => {
		void navItems;
		updateBars();
	});

	function closeMobileMenu() {
		menuOpen = false;
	}
</script>

<svelte:window onresize={updateBars} />

{#snippet mobileLinks()}
	<div class="flex flex-col gap-2">
		{#each navItems as item (item.href)}
			{@const isActive = isActiveItem(item.href)}
			<a
				href={item.href}
				aria-current={ariaCurrent(item.href)}
				onclick={closeMobileMenu}
				class="rounded px-2 py-2.5 transition-colors {isActive
					? 'bg-nav-active font-semibold text-heading'
					: 'text-nav-text hover:bg-nav-surface-hover hover:text-nav-hover'}"
			>
				{item.label}
			</a>
		{/each}
	</div>
{/snippet}

<div class="mx-auto flex h-16 max-w-5xl items-center gap-3 px-safe-4 sm:px-safe-6 lg:gap-8">
	<div class="flex shrink-0 full-nav:hidden">
		<MenuButton
			label="Toggle navigation menu"
			navLabel="Main"
			menu={mobileLinks}
			bind:open={menuOpen}
		/>
	</div>

	{#if siteName}
		<a
			href={resolve('/')}
			onclick={closeMobileMenu}
			class="min-w-0 truncate text-xl font-bold tracking-tight text-heading py-2 full-nav:pt-0 full-nav:pb-1"
		>
			{siteName}
		</a>
	{/if}

	<nav
		aria-label="Main"
		class="relative hidden shrink-0 items-center gap-3 full-nav:flex lg:gap-4"
		onmouseleave={() => (hoveredIndex = null)}
	>
		{#each navItems as item, i (item.href)}
			{@const isActive = isActiveItem(item.href)}
			<a
				bind:this={navLinks[i]}
				href={item.href}
				aria-current={ariaCurrent(item.href)}
				onmouseenter={() => (hoveredIndex = i)}
				onfocus={() => (hoveredIndex = i)}
				onblur={() => (hoveredIndex = null)}
				class="pb-1 text-lg transition-colors lg:text-xl {isActive
					? 'font-semibold text-heading'
					: 'text-nav-text hover:text-nav-hover'}"
			>
				{item.label}
			</a>
		{/each}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute left-0 h-0.5 rounded bg-(--theme-nav-decoration-dim,color-mix(in_oklab,var(--color-nav-decoration),black_45%)) transition-opacity duration-300 motion-reduce:transition-none"
			style:width="{activeBar.width}px"
			style:top="{activeBar.top}px"
			style:transform="translateX({activeBar.left}px)"
			style:opacity={hoveredIndex !== null && hoveredIndex !== activeIndex && activeBar.width
				? 1
				: 0}
		></span>
		<span
			aria-hidden="true"
			class="pointer-events-none absolute left-0 h-0.5 rounded bg-nav-decoration motion-reduce:transition-none {underlineReady
				? 'transition-[transform,width,opacity] duration-300 ease-out'
				: ''}"
			style:width="{underline.width}px"
			style:top="{underline.top}px"
			style:transform="translateX({underline.left}px)"
			style:opacity={underline.width ? 1 : 0}
		></span>
	</nav>

	<div class="ml-auto flex shrink-0">
		<ThemeToggle />
	</div>
</div>

{#if menuOpen}
	<nav
		aria-label="Main"
		transition:slide|global={{ duration: 150 }}
		class="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-chrome-border px-safe-4 py-3 full-nav:hidden"
	>
		{@render mobileLinks()}
	</nav>
{/if}
