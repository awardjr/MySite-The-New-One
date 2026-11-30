import sanitizeHtml from 'sanitize-html';

export function parseJsonArray<T>(raw: string): T[] {
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as T[]) : [];
	} catch {
		return [];
	}
}

const CSS_LENGTH = /^\d+(\.\d+)?(px|em|rem|%)$/;
const CSS_TEXT_ALIGN = /^(left|right|center|justify)$/;

const PLAYER_TITLES: Record<string, string> = {
	'www.youtube.com': 'YouTube video',
	'www.youtube-nocookie.com': 'YouTube video',
	'player.twitch.tv': 'Twitch video',
	'clips.twitch.tv': 'Twitch clip'
};

function playerTitle(src: string | undefined): string {
	const host = src && URL.canParse(src) ? new URL(src).hostname : '';
	return PLAYER_TITLES[host] ?? 'Embedded video';
}

const postSanitizeOptions: sanitizeHtml.IOptions = {
	allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'iframe'],
	allowedAttributes: {
		...sanitizeHtml.defaults.allowedAttributes,
		img: ['src', 'alt', 'title', 'class', 'width', 'height', 'loading', 'decoding', 'style'],
		a: ['href', 'name', 'target', 'rel', 'class'],
		ol: ['class', 'start', 'reversed', 'type', 'style'],
		td: ['class', 'colspan', 'rowspan', 'colwidth', 'style'],
		th: ['class', 'colspan', 'rowspan', 'colwidth', 'scope', 'style'],
		div: ['class', 'style', 'data-youtube-video', 'data-twitch-video', 'data-html-embed'],
		iframe: [
			'src',
			'width',
			'height',
			'title',
			'allow',
			'allowfullscreen',
			'loading',
			'referrerpolicy'
		],
		'*': ['class', 'style']
	},
	allowedStyles: {
		'*': {
			'text-align': [CSS_TEXT_ALIGN],
			width: [CSS_LENGTH],
			'min-width': [CSS_LENGTH]
		}
	},
	allowedSchemes: ['http', 'https', 'mailto'],
	allowedSchemesByTag: {
		img: ['http', 'https', 'data'],
		iframe: ['https']
	},
	allowedIframeHostnames: Object.keys(PLAYER_TITLES),
	allowIframeRelativeUrls: false,
	exclusiveFilter: (frame) => frame.tag === 'iframe' && !frame.attribs.src,
	transformTags: {
		a: (tagName, attribs) => {
			if (attribs.target?.toLowerCase() === '_blank') {
				attribs.rel = 'noopener noreferrer';
			}
			return { tagName, attribs };
		},
		img: (tagName, attribs) => ({
			tagName,
			attribs: { ...attribs, loading: 'lazy', decoding: 'async' }
		}),
		iframe: (tagName, attribs) => ({
			tagName,
			attribs: {
				...attribs,
				title: playerTitle(attribs.src),
				allow: 'encrypted-media; fullscreen; picture-in-picture',
				allowfullscreen: '',
				loading: 'lazy',
				referrerpolicy: 'strict-origin-when-cross-origin'
			}
		})
	}
};

export function sanitizePostHtml(dirty: string): string {
	return sanitizeHtml(dirty, postSanitizeOptions);
}

const HTML_EMBED = /<div data-html-embed="([^"]*)"><\/div>/g;
const TWITCH_PARENT =
	/(src="https:\/\/(?:player|clips)\.twitch\.tv\/[^"]*?(?:\?|&amp;)parent=)[^&"]*/g;
const SCROLLING_BLOCK = /<(?:pre(?=[\s>])|div(?= class="tableWrapper"))/g;
const ATTRIBUTE_ENTITIES: Record<string, string> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"'
};

export function renderPostHtml(html: string, hostname: string): string {
	return html
		.replace(SCROLLING_BLOCK, '$& tabindex="0"')
		.replace(TWITCH_PARENT, (_match, prefix: string) => prefix + encodeURIComponent(hostname))
		.replace(HTML_EMBED, (_match, escaped: string) => {
			const raw = escaped.replace(/&(?:amp|lt|gt|quot);/g, (entity) => ATTRIBUTE_ENTITIES[entity]);
			return `<div data-html-embed>${raw}</div>`;
		});
}
