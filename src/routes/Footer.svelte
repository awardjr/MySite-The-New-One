<script lang="ts">
	import { resolve } from '$app/paths';

	let { siteName = '' }: { siteName?: string } = $props();
	const year = new Date().getFullYear();
</script>

<footer class="mt-auto border-t border-chrome-border bg-footer sm:offset-scrollbar">
	<div
		class="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-safe-4 pt-6 pb-safe-6 text-subtle sm:justify-start sm:px-safe-6"
	>
		<p>© {year}{siteName ? ` ${siteName}` : ''}</p>
		<a href={resolve('privacy')} class="transition-colors hover:text-heading hover:underline">
			Privacy
		</a>
		<a href={resolve('licenses')} class="transition-colors hover:text-heading hover:underline">
			Licenses
		</a>
	</div>
</footer>
