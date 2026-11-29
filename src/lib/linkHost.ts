function parseWebLink(href: string): URL | null {
	if (!/^https?:\/\//i.test(href)) return null;
	try {
		return new URL(href);
	} catch {
		return null;
	}
}

export function linkHost(href: string): string | null {
	return parseWebLink(href)?.hostname.replace(/^www\./, '') ?? null;
}
