<script lang="ts">
	type Option = { id: string; title: string; image?: string; note?: string };

	let {
		label,
		name,
		options,
		selected = $bindable([]),
		emptyText = 'Nothing available.',
		onchange
	}: {
		label: string;
		name: string;
		options: Option[];
		selected: string[];
		emptyText?: string;
		onchange?: () => void;
	} = $props();

	let open = $state(false);
	let root: HTMLDivElement | undefined = $state();
	let trigger: HTMLButtonElement | undefined = $state();

	const chosen = $derived(
		selected.map((id) => options.find((o) => o.id === id)).filter((o) => !!o)
	);

	function toggle(id: string) {
		selected = selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
		onchange?.();
	}

	function onWindowClick(e: MouseEvent) {
		if (open && root && !root.contains(e.target as Node)) open = false;
	}

	function onWindowKeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !open) return;
		open = false;
		if (root?.contains(document.activeElement)) trigger?.focus();
	}

	function onFocusOut(e: FocusEvent) {
		if (e.relatedTarget && !root?.contains(e.relatedTarget as Node)) open = false;
	}
</script>

<svelte:window onclick={onWindowClick} onkeydown={onWindowKeydown} />

<div class="space-y-1" bind:this={root} onfocusout={onFocusOut}>
	<span id="{name}-label" class="text-base font-medium text-field-label">{label}</span>
	{#each selected as id (id)}
		<input type="hidden" {name} value={id} />
	{/each}

	<div class="relative">
		<button
			bind:this={trigger}
			type="button"
			aria-labelledby="{name}-label {name}-count"
			aria-expanded={open}
			aria-controls="{name}-options"
			onclick={() => (open = !open)}
			class="flex w-full items-center justify-between rounded-lg border border-field-border bg-field px-3 py-2 text-left text-base text-field-text"
		>
			<span id="{name}-count">{selected.length ? `${selected.length} selected` : 'Select…'}</span>
			<span aria-hidden="true">▾</span>
		</button>

		{#if open}
			<ul
				id="{name}-options"
				aria-labelledby="{name}-label"
				class="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-field-border bg-card shadow-lg"
			>
				{#each options as option (option.id)}
					<li>
						<label
							class="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-base text-card-heading hover:bg-card-hover"
						>
							<input
								type="checkbox"
								checked={selected.includes(option.id)}
								onchange={() => toggle(option.id)}
							/>
							{#if option.image}
								<img src={option.image} alt="" class="h-10 w-14 rounded object-cover" />
							{:else}
								<span class="h-10 w-14 rounded bg-badge"></span>
							{/if}
							<span class="min-w-0 flex-1 truncate">{option.title}{option.note ?? ''}</span>
						</label>
					</li>
				{:else}
					<li class="px-3 py-2 text-base text-card-copy">{emptyText}</li>
				{/each}
			</ul>
		{/if}
	</div>

	{#if chosen.length}
		<ul class="flex flex-wrap gap-2 pt-1">
			{#each chosen as option (option.id)}
				<li
					class="flex items-center gap-2 rounded-lg bg-badge py-1 pl-1 pr-2 text-base text-badge-text"
				>
					{#if option.image}
						<img src={option.image} alt="" class="h-6 w-8 rounded object-cover" />
					{/if}
					<span class="max-w-48 truncate">{option.title}</span>
					<button
						type="button"
						aria-label="Remove {option.title}"
						onclick={() => toggle(option.id)}
						class="flex h-6 w-6 items-center justify-center">×</button
					>
				</li>
			{/each}
		</ul>
	{/if}
</div>
