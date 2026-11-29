import { describe, expect, it } from 'vitest';
import { readJsonRows, safeUrl, text, textList } from '#lib/server/forms.js';
import { formData } from './route-helpers';

describe('readJsonRows', () => {
	it('returns null unless the field holds a JSON array of objects', () => {
		for (const value of ['not json', '{"a":1}', '[1]', '[{"a":1},null]']) {
			expect(readJsonRows(formData({ rows: value }), 'rows'), value).toBeNull();
		}
	});
});

describe('text', () => {
	it('trims strings and turns anything else into a string, with nullish values empty', () => {
		expect(text('  hello \n')).toBe('hello');
		expect(text(null)).toBe('');
		expect(text(undefined)).toBe('');
		expect(text(42)).toBe('42');
		expect(text(0)).toBe('0');
	});
});

describe('safeUrl', () => {
	it('keeps web, mail, phone and relative links, trimmed', () => {
		for (const [input, expected] of [
			[' https://ideabutt.com ', 'https://ideabutt.com'],
			['HTTPS://ideabutt.com', 'HTTPS://ideabutt.com'],
			['http://ideabutt.com', 'http://ideabutt.com'],
			['mailto:me@ideabutt.com', 'mailto:me@ideabutt.com'],
			['tel:+15551234', 'tel:+15551234'],
			['/works#work-1', '/works#work-1'],
			['#section', '#section'],
			['ideabutt.com/page', 'ideabutt.com/page'],
			['/path?next=javascript:alert(1)', '/path?next=javascript:alert(1)'],
			['', '']
		]) {
			expect(safeUrl(input), input).toBe(expected);
		}
	});

	it('drops every other scheme, however it is disguised', () => {
		for (const input of [
			'javascript:alert(1)',
			'JavaScript:alert(1)',
			' javascript:alert(1)',
			'java\tscript:alert(1)',
			'java\nscript:alert(1)',
			'java script:alert(1)',
			'\u0001javascript:alert(1)',
			'data:text/html,<script>alert(1)</script>',
			'vbscript:msgbox(1)',
			'file:///etc/passwd',
			'blob:https://ideabutt.com/id'
		]) {
			expect(safeUrl(input), JSON.stringify(input)).toBe('');
		}
	});
});

describe('textList', () => {
	it('trims entries, drops empty ones and ignores anything but an array', () => {
		expect(textList([' a ', '', '  ', 'b', null])).toEqual(['a', 'b']);
		expect(textList('not an array')).toEqual([]);
		expect(textList(undefined)).toEqual([]);
	});
});
