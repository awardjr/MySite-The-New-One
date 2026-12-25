import { expect, it } from 'vitest';
import { raw, text } from '#lib/server/forms.js';
import { formData } from './route-helpers';

it('reads fields as strings, trimmed for text, with missing ones empty', () => {
	const data = formData({ name: '  hello \n' });

	expect(raw(data, 'name')).toBe('  hello \n');
	expect(text(data, 'name')).toBe('hello');
	expect(raw(data, 'missing')).toBe('');
	expect(text(data, 'missing')).toBe('');
});
