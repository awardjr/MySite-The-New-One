import { describe, expect, it } from 'vitest';
import { linkHost } from '#lib/linkHost.js';

describe('linkHost', () => {
	it('returns the hostname of a web link without www, or null for anything else', () => {
		expect(linkHost('https://www.ideabutt.com/a/b?c=1')).toBe('ideabutt.com');
		expect(linkHost('http://asdfasdfasdf.ly/spork')).toBe('asdfasdfasdf.ly');
		expect(linkHost('/blog/post')).toBeNull();
		expect(linkHost('mailto:me@ideabutt.com')).toBeNull();
		expect(linkHost('https://')).toBeNull();
	});
});
