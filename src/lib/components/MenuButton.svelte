<script lang="ts">
	import type { Snippet } from 'svelte';
	import Fa from 'svelte-fa';
	import { faBars, faBurger } from '@fortawesome/free-solid-svg-icons';

	let {
		label,
		navLabel,
		menu,
		open = $bindable()
	}: { label: string; navLabel: string; menu: Snippet; open: boolean } = $props();

	const buttonClass =
		'inline-flex h-11 w-11 items-center justify-center rounded border border-menu-border text-menu-icon transition-colors hover:bg-menu-hover';
</script>

<button
	aria-expanded={open}
	aria-label={label}
	class="js-only {buttonClass}"
	onclick={() => (open = !open)}
	type="button"
>
	{#if open}
		<Fa icon={faBurger} rotate={90} class="h-4 w-4" />
	{:else}
		<Fa icon={faBars} class="h-4 w-4" />
	{/if}
</button>

<noscript>
	<details class="group">
		<summary
			aria-label={label}
			class="{buttonClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden"
		>
			<span class="group-open:hidden"><Fa icon={faBars} class="h-4 w-4" /></span>
			<span class="hidden group-open:inline"
				><Fa icon={faBurger} rotate={90} class="h-4 w-4" /></span
			>
		</summary>
		<nav
			aria-label={navLabel}
			class="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-y border-chrome-border bg-header px-safe-4 py-3"
		>
			{@render menu()}
		</nav>
	</details>
</noscript>
