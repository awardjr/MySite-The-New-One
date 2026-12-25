<script lang="ts">
	import { fade } from 'svelte/transition';

	let {
		error,
		saved,
		large,
		class: className
	}: {
		error?: string;
		saved?: boolean | string;
		large?: boolean;
		class?: string;
	} = $props();
</script>

{#if error}
	<p role="alert" class={[large && 'font-medium', 'text-error', className]}>{error}</p>
{:else if saved}
	<p
		role="status"
		in:fade={{ duration: 200 }}
		out:fade={{ duration: 200 }}
		class={[large && 'font-medium', 'text-success', className]}
	>
		{saved === true ? 'Saved.' : saved}
	</p>
{/if}
