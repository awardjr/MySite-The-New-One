import { Node } from '@tiptap/core';

function htmlOf(attrs: Record<string, unknown>): string {
	return typeof attrs.html === 'string' ? attrs.html : '';
}

export const HtmlEmbed = Node.create({
	name: 'htmlEmbed',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			html: {
				default: '',
				parseHTML: (element) => element.getAttribute('data-html-embed') ?? '',
				renderHTML: (attrs) => ({ 'data-html-embed': htmlOf(attrs) })
			}
		};
	},

	parseHTML() {
		return [{ tag: 'div[data-html-embed]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['div', HTMLAttributes];
	},

	addNodeView() {
		return ({ node }) => {
			const dom = document.createElement('div');
			dom.className = 'html-embed';
			const label = document.createElement('div');
			label.className = 'html-embed-label';
			label.textContent = 'HTML embed';
			const code = document.createElement('div');
			code.className = 'html-embed-code';
			code.textContent = htmlOf(node.attrs);
			dom.append(label, code);
			return {
				dom,
				update: (updated) => {
					if (updated.type !== node.type) return false;
					code.textContent = htmlOf(updated.attrs);
					return true;
				}
			};
		};
	}
});
