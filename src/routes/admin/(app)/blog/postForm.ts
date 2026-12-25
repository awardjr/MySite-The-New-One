import { sanitizePostHtml, type PostFields } from '#lib/server/content.js';
import { text } from '#lib/server/forms.js';

export function readPostFields(formData: FormData): PostFields {
	return {
		title: text(formData, 'title'),
		date: text(formData, 'date'),
		image: text(formData, 'image'),
		preview: text(formData, 'preview'),
		content: sanitizePostHtml(text(formData, 'content')),
		draft: formData.has('draft')
	};
}
