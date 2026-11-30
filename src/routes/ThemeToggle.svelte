<script module lang="ts">
	let picked = false;
</script>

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
		const classes = document.documentElement.classList;
		theme = classes.contains('hotdog') ? 'hotdog' : classes.contains('dark') ? 'dark' : 'light';

		return on(matchMedia('(prefers-color-scheme: dark)'), 'change', ({ matches }) => {
			if (!picked && !savedTheme()) applyTheme(matches ? 'dark' : 'light');
		});
	});

	function savedTheme() {
		try {
			return localStorage.getItem('theme');
		} catch {
			return null;
		}
	}

	function applyTheme(next: Theme) {
		theme = next;
		document.documentElement.classList.remove('dark', 'hotdog');
		if (theme !== 'light') {
			document.documentElement.classList.add(theme);
		}
	}

	function toggleTheme() {
		picked = true;
		applyTheme(themes[theme].next);
		try {
			localStorage.setItem('theme', theme);
		} catch {
			return;
		}
	}
</script>

<button
	aria-label={themes[theme].label}
	class="-mr-3.5 inline-flex h-11 w-11 items-center justify-center text-heading md:-mr-2.5 md:h-9 md:w-9"
	onclick={toggleTheme}
	type="button"
>
	<Fa icon={themes[theme].icon} class="h-4 w-4" />
</button>
