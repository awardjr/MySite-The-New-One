<script lang="ts">
	import PageHeading from '#lib/components/PageHeading.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import Fa from 'svelte-fa';
	import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
	import { getIcon } from '#lib/icons.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let { links, siteName, headline, subtitle } = $derived(data);
</script>

<PageMeta title="Contact" description={siteName ? `Contact ${siteName}` : undefined} />

<section class="py-6 sm:py-10">
	<PageHeading headline={headline || 'Contact'} {subtitle} />

	<div class="mt-8 flex flex-col gap-3">
		{#each links as link, i (i)}
			{@const { icon, color } = getIcon(link.icon)}
			{@const external = link.href.startsWith('http')}
			<div
				style:--link-color={color}
				class="lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-3"
			>
				<a
					href={link.href}
					target={external ? '_blank' : undefined}
					rel={external ? 'noopener noreferrer' : undefined}
					class="group card card-interactive relative flex items-center gap-3 px-4 py-3 text-card-label hover:border-transparent lg:self-start hover:bg-(--link-color) hover:text-white"
				>
					<span
						class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--link-color) text-white ring-1 ring-white/15 transition-colors duration-200 ring-inset group-hover:bg-white/20"
					>
						<Fa {icon} class="h-4 w-4" />
					</span>
					<span class="min-w-0">
						<span class="block font-medium">{link.label}</span>
						{#if link.description}
							<span class="block text-base text-card-copy group-hover:text-white lg:sr-only">
								{link.description}
							</span>
						{/if}
						{#if external}
							<span class="sr-only">(opens in a new tab)</span>
						{/if}
					</span>
					<span
						class="ml-auto opacity-40 transition duration-200 group-hover:opacity-100 motion-safe:group-hover:translate-x-0.5"
					>
						<Fa icon={faArrowRight} class="h-3.5 w-3.5" />
					</span>
				</a>

				{#if link.description}
					<div
						aria-hidden="true"
						class="hidden items-center rounded-md bg-(--link-color) px-4 py-2 text-white shadow-md lg:flex"
					>
						<p class="min-w-0 text-base leading-snug wrap-anywhere">{link.description}</p>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</section>
