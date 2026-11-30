<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		class: className = '',
		element = $bindable(),
		children
	}: { class?: string; element?: HTMLDivElement; children: Snippet } = $props();
</script>

<div bind:this={element} class={['post-content', className]}>
	{@render children()}
</div>

<style>
	.post-content {
		overflow-wrap: anywhere;
	}

	.post-content :global(p) {
		margin: 0.75rem 0;
	}

	.post-content :global(h2) {
		margin: 1.5rem 0 0.75rem;
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-heading);
	}

	.post-content :global(h3) {
		margin: 1.25rem 0 0.5rem;
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-heading);
	}

	.post-content :global(h4) {
		margin: 1rem 0 0.5rem;
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--color-heading);
	}

	.post-content :global(ul) {
		list-style: disc;
		padding-left: 1.5rem;
		margin: 0.75rem 0;
	}

	.post-content :global(ol) {
		list-style: decimal;
		padding-left: 1.5rem;
		margin: 0.75rem 0;
	}

	.post-content :global(li > p) {
		margin: 0.25rem 0;
	}

	.post-content :global(blockquote) {
		border-left: 3px solid var(--color-chrome-border);
		margin: 0.75rem 0;
		padding-left: 1rem;
		font-style: italic;
	}

	.post-content :global(a) {
		color: var(--color-link);
		text-decoration: underline;
	}

	.post-content :global(hr) {
		margin: 2rem 0;
		border-top: 1px solid var(--color-chrome-border);
	}

	.post-content :global(code) {
		padding: 0.1em 0.3em;
		border: 1px solid var(--color-card-border);
		border-radius: 0.25rem;
		background: var(--color-card);
		color: var(--color-card-heading);
		font-size: 1rem;
	}

	.post-content :global(pre) {
		margin: 1rem 0;
		padding: 1rem;
		overflow-x: auto;
		border: 1px solid var(--color-card-border);
		border-radius: 0.5rem;
		background: var(--color-card);
		color: var(--color-card-heading);
		font-size: 1rem;
	}

	.post-content :global(pre code) {
		padding: 0;
		border: 0;
		background: none;
		font-size: inherit;
	}

	.post-content :global(mark) {
		padding: 0 0.1em;
		border-radius: 0.15em;
		background: #fdfd77;
		color: #111827;
	}

	.post-content :global(img) {
		display: block;
		max-width: 100%;
		height: auto;
		margin: 1.25rem auto;
		border-radius: 0.5rem;
	}

	.post-content :global(div[data-youtube-video]),
	.post-content :global(div[data-twitch-video]),
	.post-content :global(div[data-html-embed]) {
		margin: 1.25rem 0;
	}

	.post-content :global(div[data-html-embed] iframe) {
		max-width: 100%;
	}

	.post-content :global(div[data-youtube-video] iframe),
	.post-content :global(div[data-twitch-video] iframe) {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 9;
		border: 0;
		border-radius: 0.5rem;
	}

	.post-content :global(.tableWrapper) {
		margin: 1.25rem 0;
		overflow-x: auto;
	}

	.post-content :global(table) {
		width: 100%;
		table-layout: fixed;
		border-collapse: collapse;
	}

	.post-content :global(th),
	.post-content :global(td) {
		min-width: 2em;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--color-card-border);
		text-align: left;
		vertical-align: top;
		overflow-wrap: break-word;
	}

	.post-content :global(th) {
		background: var(--color-badge);
		color: var(--color-heading);
		font-weight: 600;
	}

	.post-content :global(td > p:first-child),
	.post-content :global(th > p:first-child) {
		margin-top: 0;
	}

	.post-content :global(td > p:last-child),
	.post-content :global(th > p:last-child) {
		margin-bottom: 0;
	}
</style>
