import { fail } from '@sveltejs/kit';
import { readContent, updateSection, getHeadlineForPage } from '#lib/server/content.js';
import { saveSubmittedHeadline } from '#lib/server/headlineAction.js';
import { raw, text } from '#lib/server/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const { home, blog, works } = readContent();
	const { headline } = getHeadlineForPage('home');
	return {
		home,
		headline,
		posts: blog.map((p) => ({
			slug: p.slug,
			title: p.title,
			draft: p.draft,
			image: p.image
		})),
		works: works.map((w) => ({ id: w.id, title: w.title, image: w.image }))
	};
};

export const actions: Actions = {
	save: async ({ request }) => {
		const formData = await request.formData();
		const name = text(formData, 'name');

		if (!name) {
			return fail(400, { error: 'Name is required.' });
		}

		updateSection('home', {
			name,
			tagline: text(formData, 'tagline'),
			photoSrc: text(formData, 'photoSrc'),
			introParagraphs: raw(formData, 'introParagraphs')
				.split(/\n\s*\n/)
				.map((paragraph) => paragraph.trim())
				.filter(Boolean),
			featuredPosts: formData.getAll('featuredPosts').map(String),
			featuredWorks: formData.getAll('featuredWorks').map(String)
		});
		saveSubmittedHeadline('home', formData);
		return { success: true };
	}
};
