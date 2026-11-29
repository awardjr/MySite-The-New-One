const started = new WeakSet<HTMLScriptElement>();

function blocksNextScript(script: HTMLScriptElement): boolean {
	return (
		script.src !== '' &&
		!script.async &&
		(script.type === '' || script.type === 'module' || /javascript|ecmascript/i.test(script.type))
	);
}

export async function runEmbedScripts(root: HTMLElement): Promise<void> {
	const nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
	for (const original of root.querySelectorAll<HTMLScriptElement>('[data-html-embed] script')) {
		if (started.has(original)) continue;
		const script = document.createElement('script');
		for (const { name, value } of original.attributes) script.setAttribute(name, value);
		script.async = original.hasAttribute('async');
		if (nonce) script.nonce = nonce;
		script.text = original.text;
		started.add(script);
		const loaded = blocksNextScript(script)
			? new Promise<void>((resolve) => {
					script.addEventListener('load', () => resolve(), { once: true });
					script.addEventListener('error', () => resolve(), { once: true });
				})
			: undefined;
		original.replaceWith(script);
		if (loaded) await loaded;
	}
}
