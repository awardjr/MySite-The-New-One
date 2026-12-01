<script lang="ts">
	import { onMount } from 'svelte';
	import { on } from 'svelte/events';
	import Fa from 'svelte-fa';
	import { faHotdog, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';

	const themes = {
		light: { next: 'dark', label: 'Switch to dark mode', icon: faSun },
		dark: { next: 'hotdog', label: 'Switch to hotdog stand mode', icon: faMoon },
		hotdog: { next: 'light', label: 'Switch to light mode', icon: faHotdog }
	} as const;

	type Theme = keyof typeof themes;

	let theme: Theme = $state('light');

	onMount(() => {
		const systemDark = matchMedia('(prefers-color-scheme: dark)');

		function readTheme() {
			theme = pickedTheme() ?? (systemDark.matches ? 'dark' : 'light');
		}

		readTheme();
		return on(systemDark, 'change', readTheme);
	});

	function pickedTheme(): Theme | undefined {
		const { classList } = document.documentElement;
		return (['light', 'dark', 'hotdog'] as const).find((name) => classList.contains(name));
	}

	function toggleTheme() {
		const { classList } = document.documentElement;
		classList.remove(theme);
		theme = themes[theme].next;
		classList.add(theme);
		try {
			localStorage.setItem('theme', theme);
		} catch {
			return;
		}
	}
</script>

<button
	aria-label={themes[theme].label}
	class="js-only -mr-3.5 inline-flex h-11 w-11 items-center justify-center text-heading md:-mr-2.5 md:h-9 md:w-9"
	onclick={toggleTheme}
	type="button"
>
	<Fa icon={themes[theme].icon} class="h-4 w-4" />
</button>
