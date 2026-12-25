import { Editor } from '@tiptap/core';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import FileHandler from '@tiptap/extension-file-handler';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import Twitch from '@tiptap/extension-twitch';
import Youtube from '@tiptap/extension-youtube';
import { UPLOAD_IMAGE_TYPES } from '#lib/imageTypes.js';
import { HtmlEmbed } from './htmlEmbed';

const SAVE_BAR_CLEARANCE = 96;

export function createEditor({
	element,
	content,
	label,
	placeholder,
	onFiles
}: {
	element: HTMLElement;
	content: string;
	label: string;
	placeholder: string;
	onFiles: (editor: Editor, files: File[], pos?: number) => void;
}): Editor {
	return new Editor({
		element,
		content,
		editorProps: {
			scrollThreshold: { top: 0, right: 0, bottom: SAVE_BAR_CLEARANCE, left: 0 },
			scrollMargin: { top: 5, right: 5, bottom: SAVE_BAR_CLEARANCE, left: 5 },
			attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label }
		},
		extensions: [
			StarterKit.configure({
				heading: { levels: [2, 3, 4] },
				link: {
					openOnClick: false,
					defaultProtocol: 'https',
					HTMLAttributes: { target: null, rel: null }
				}
			}),
			Placeholder.configure({ placeholder }),
			CharacterCount,
			Highlight,
			Subscript,
			Superscript,
			TextAlign.configure({ types: ['heading', 'paragraph'] }),
			Image.configure({ resize: { enabled: true, alwaysPreserveAspectRatio: true } }),
			TableKit.configure({ table: { resizable: true, renderWrapper: true } }),
			Youtube,
			Twitch.configure({ parent: location.hostname }),
			HtmlEmbed,
			FileHandler.configure({
				allowedMimeTypes: Object.keys(UPLOAD_IMAGE_TYPES),
				onPaste: (editor, files, html) => {
					if (!html) onFiles(editor, files);
				},
				onDrop: (editor, files, pos) => onFiles(editor, files, pos)
			})
		]
	});
}

export function placeCursorAfterNode(editor: Editor): void {
	const { selection, doc, tr } = editor.state;
	if (!(selection instanceof NodeSelection)) return;
	editor.view.dispatch(tr.setSelection(Selection.near(doc.resolve(selection.to), 1)));
}
