<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Fa from 'svelte-fa';
	import type { Attachment } from 'svelte/attachments';
	import type { Editor } from '@tiptap/core';
	import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';
	import {
		faAlignCenter,
		faAlignJustify,
		faAlignLeft,
		faAlignRight,
		faBold,
		faChevronDown,
		faChevronUp,
		faCode,
		faEraser,
		faFileCode,
		faHighlighter,
		faImage,
		faIndent,
		faItalic,
		faLink,
		faListOl,
		faListUl,
		faMagnifyingGlass,
		faMinus,
		faOutdent,
		faPuzzlePiece,
		faQuoteLeft,
		faRotateLeft,
		faRotateRight,
		faStrikethrough,
		faSubscript,
		faSuperscript,
		faTable,
		faUnderline,
		faUpload
	} from '@fortawesome/free-solid-svg-icons';
	import { faTwitch, faYoutube } from '@fortawesome/free-brands-svg-icons';
	import FormRow from './FormRow.svelte';
	import PostContent from '#lib/components/PostContent.svelte';
	import { UPLOAD_IMAGE_TYPES } from '#lib/imageTypes.js';
	import { acceptCurrentValue } from '#lib/unsavedChanges.js';
	import { uploadImage } from '#lib/uploadImage.js';

	let {
		value = $bindable(''),
		label = 'Content',
		placeholder = 'Write your post…',
		id,
		name
	}: {
		value: string;
		label?: string | null;
		placeholder?: string;
		id?: string;
		name?: string;
	} = $props();

	type Panel = 'link' | 'image' | 'youtube' | 'twitch' | 'html' | 'alt' | 'find';
	type Tool = {
		label: string;
		icon?: IconDefinition;
		run: (editor: Editor) => void;
		active?: (editor: Editor) => boolean;
		disabled?: (editor: Editor) => boolean;
	};

	let editorModule: typeof import('./richTextEditor') | undefined;
	let host: HTMLDivElement | undefined = $state();
	let fileInput: HTMLInputElement | undefined = $state();
	let current: { editor: Editor } | undefined = $state.raw();
	let words = $state(0);
	let characters = $state(0);
	let uploading = $state(0);
	let uploadError = $state('');
	let panel: Panel | null = $state(null);
	let panelError = $state('');
	let url = $state('');
	let alt = $state('');
	let embedHtml = $state('');
	let searchTerm = $state('');
	let replaceTerm = $state('');
	let caseSensitive = $state(false);

	const headingLevels = [2, 3, 4] as const;

	const mark = (
		label: string,
		icon: IconDefinition,
		type: string,
		toggle: (editor: Editor) => void
	): Tool => ({ label, icon, run: toggle, active: (editor) => editor.isActive(type) });

	const align = (label: string, icon: IconDefinition, side: string): Tool => ({
		label,
		icon,
		run: (editor) => editor.chain().focus().setTextAlign(side).run(),
		active: (editor) => editor.isActive({ textAlign: side })
	});

	const togglePanelTool = (label: string, icon: IconDefinition, target: Panel): Tool => ({
		label,
		icon,
		run: () => togglePanel(target),
		active: (editor) =>
			panel === target || (target === 'link' && panel === null && editor.isActive('link'))
	});

	const toolGroups: Tool[][] = [
		[
			{
				label: 'Undo',
				icon: faRotateLeft,
				run: (editor) => editor.chain().focus().undo().run(),
				disabled: (editor) => !editor.can().undo()
			},
			{
				label: 'Redo',
				icon: faRotateRight,
				run: (editor) => editor.chain().focus().redo().run(),
				disabled: (editor) => !editor.can().redo()
			}
		],
		[
			mark('Bold', faBold, 'bold', (e) => e.chain().focus().toggleBold().run()),
			mark('Italic', faItalic, 'italic', (e) => e.chain().focus().toggleItalic().run()),
			mark('Underline', faUnderline, 'underline', (e) => e.chain().focus().toggleUnderline().run()),
			mark('Strikethrough', faStrikethrough, 'strike', (e) =>
				e.chain().focus().toggleStrike().run()
			),
			mark('Subscript', faSubscript, 'subscript', (e) => e.chain().focus().toggleSubscript().run()),
			mark('Superscript', faSuperscript, 'superscript', (e) =>
				e.chain().focus().toggleSuperscript().run()
			),
			mark('Inline code', faCode, 'code', (e) => e.chain().focus().toggleCode().run()),
			mark('Highlight', faHighlighter, 'highlight', (e) =>
				e.chain().focus().toggleHighlight().run()
			),
			{
				label: 'Clear formatting',
				icon: faEraser,
				run: (editor) => editor.chain().focus().unsetAllMarks().run()
			}
		],
		[
			align('Align left', faAlignLeft, 'left'),
			align('Align center', faAlignCenter, 'center'),
			align('Align right', faAlignRight, 'right'),
			align('Justify', faAlignJustify, 'justify')
		],
		[
			mark('Bulleted list', faListUl, 'bulletList', (e) =>
				e.chain().focus().toggleBulletList().run()
			),
			mark('Numbered list', faListOl, 'orderedList', (e) =>
				e.chain().focus().toggleOrderedList().run()
			),
			{
				label: 'Outdent',
				icon: faOutdent,
				run: (editor) => editor.chain().focus().liftListItem('listItem').run(),
				disabled: (editor) => !editor.can().liftListItem('listItem')
			},
			{
				label: 'Indent',
				icon: faIndent,
				run: (editor) => editor.chain().focus().sinkListItem('listItem').run(),
				disabled: (editor) => !editor.can().sinkListItem('listItem')
			}
		],
		[
			togglePanelTool('Link', faLink, 'link'),
			togglePanelTool('Image', faImage, 'image'),
			togglePanelTool('YouTube video', faYoutube, 'youtube'),
			togglePanelTool('Twitch video', faTwitch, 'twitch'),
			togglePanelTool('HTML embed', faPuzzlePiece, 'html'),
			{
				label: 'Table',
				icon: faTable,
				run: (editor) =>
					editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
				disabled: (editor) => editor.isActive('table')
			},
			mark('Block quote', faQuoteLeft, 'blockquote', (e) =>
				e.chain().focus().toggleBlockquote().run()
			),
			mark('Code block', faFileCode, 'codeBlock', (e) => e.chain().focus().toggleCodeBlock().run()),
			{
				label: 'Horizontal line',
				icon: faMinus,
				run: (editor) => editor.chain().focus().setHorizontalRule().run()
			}
		],
		[togglePanelTool('Find and replace', faMagnifyingGlass, 'find')]
	];

	const tableTools: Tool[] = [
		{ label: 'Row above', run: (e) => e.chain().focus().addRowBefore().run() },
		{ label: 'Row below', run: (e) => e.chain().focus().addRowAfter().run() },
		{ label: 'Delete row', run: (e) => e.chain().focus().deleteRow().run() },
		{ label: 'Column left', run: (e) => e.chain().focus().addColumnBefore().run() },
		{ label: 'Column right', run: (e) => e.chain().focus().addColumnAfter().run() },
		{ label: 'Delete column', run: (e) => e.chain().focus().deleteColumn().run() },
		{
			label: 'Merge cells',
			run: (e) => e.chain().focus().mergeCells().run(),
			disabled: (e) => !e.can().mergeCells()
		},
		{
			label: 'Split cell',
			run: (e) => e.chain().focus().splitCell().run(),
			disabled: (e) => !e.can().splitCell()
		},
		{
			label: 'Header row',
			run: (e) => e.chain().focus().toggleHeaderRow().run(),
			active: (e) => e.isActive('tableHeader')
		},
		{ label: 'Delete table', run: (e) => e.chain().focus().deleteTable().run() }
	];

	const videoPanels = {
		youtube: {
			label: 'YouTube link',
			placeholder: 'https://www.youtube.com/watch?v=…',
			error: 'That is not a YouTube video link.',
			insert: (editor: Editor, src: string) => editor.chain().focus().setYoutubeVideo({ src }).run()
		},
		twitch: {
			label: 'Twitch link',
			placeholder: 'https://www.twitch.tv/videos/…',
			error: 'That is not a Twitch video, clip or channel link.',
			insert: (editor: Editor, src: string) => editor.chain().focus().setTwitchVideo({ src }).run()
		}
	};

	const focusOnMount: Attachment<HTMLElement> = (element) => element.focus();

	function htmlOf(editor: Editor): string {
		return editor.isEmpty ? '' : editor.getHTML();
	}

	function updateCounts(editor: Editor) {
		words = editor.storage.characterCount.words();
		characters = editor.storage.characterCount.characters();
	}

	function blockType(editor: Editor): string {
		const level = headingLevels.find((level) => editor.isActive('heading', { level }));
		return level ? String(level) : 'paragraph';
	}

	function setBlockType(editor: Editor, type: string) {
		const level = headingLevels.find((level) => String(level) === type);
		if (level) editor.chain().focus().setHeading({ level }).run();
		else editor.chain().focus().setParagraph().run();
	}

	function attribute(editor: Editor, type: string, name: string): string {
		const value: unknown = editor.getAttributes(type)[name];
		return typeof value === 'string' ? value : '';
	}

	function withScheme(href: string): string {
		return /^([a-z][a-z\d+.-]*:|[/#?])/i.test(href) ? href : `https://${href}`;
	}

	function togglePanel(target: Panel) {
		if (panel === target) {
			closePanel();
			return;
		}
		const editor = current?.editor;
		if (!editor) return;
		if (panel === 'find') editor.commands.setSearchTerm('');
		panelError = '';
		alt = '';
		url = '';
		if (target === 'link') url = attribute(editor, 'link', 'href');
		if (target === 'alt') alt = attribute(editor, 'image', 'alt');
		if (target === 'html') {
			embedHtml = editor.isActive('htmlEmbed') ? attribute(editor, 'htmlEmbed', 'html') : '';
		}
		if (target === 'find') {
			const { from, to } = editor.state.selection;
			const selected = editor.state.doc.textBetween(from, to, ' ');
			if (selected && !selected.includes('\n')) searchTerm = selected;
			panel = target;
			search();
			return;
		}
		panel = target;
	}

	function closePanel() {
		const editor = current?.editor;
		if (panel === 'find') editor?.commands.setSearchTerm('');
		panel = null;
		panelError = '';
		editor?.commands.focus();
	}

	function onPanelKey(action: () => void) {
		return (event: KeyboardEvent) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				action();
			} else if (event.key === 'Escape') {
				event.preventDefault();
				closePanel();
			}
		};
	}

	function applyLink() {
		const editor = current?.editor;
		if (!editor) return;
		const href = url.trim();
		if (!href) {
			removeLink();
			return;
		}
		const target = withScheme(href);
		if (editor.state.selection.empty && !editor.isActive('link')) {
			editor
				.chain()
				.focus()
				.insertContent({
					type: 'text',
					text: href,
					marks: [{ type: 'link', attrs: { href: target } }]
				})
				.run();
		} else {
			editor.chain().focus().extendMarkRange('link').setLink({ href: target }).run();
		}
		closePanel();
	}

	function removeLink() {
		current?.editor.chain().focus().extendMarkRange('link').unsetLink().run();
		closePanel();
	}

	function insertImageFromUrl() {
		const src = url.trim();
		if (!src) {
			panelError = 'Enter the address of an image.';
			return;
		}
		const editor = current?.editor;
		if (!editor) return;
		editor
			.chain()
			.focus()
			.setImage({ src, alt: alt.trim() || undefined })
			.run();
		editorModule?.placeCursorAfterNode(editor);
		closePanel();
	}

	function saveAltText() {
		current?.editor
			.chain()
			.focus()
			.updateAttributes('image', { alt: alt.trim() || null })
			.run();
		closePanel();
	}

	function insertVideo(kind: keyof typeof videoPanels) {
		const editor = current?.editor;
		if (!editor) return;
		if (!videoPanels[kind].insert(editor, url.trim())) {
			panelError = videoPanels[kind].error;
			return;
		}
		editorModule?.placeCursorAfterNode(editor);
		closePanel();
	}

	function applyHtmlEmbed() {
		const editor = current?.editor;
		if (!editor) return;
		const html = embedHtml.trim();
		if (!html) {
			panelError = 'Paste the HTML you want to embed.';
			return;
		}
		if (editor.isActive('htmlEmbed')) {
			editor.chain().focus().updateAttributes('htmlEmbed', { html }).run();
		} else {
			editor.chain().focus().insertContent({ type: 'htmlEmbed', attrs: { html } }).run();
			editorModule?.placeCursorAfterNode(editor);
		}
		closePanel();
	}

	function htmlEmbedKey(event: KeyboardEvent) {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			applyHtmlEmbed();
		} else if (event.key === 'Escape') {
			event.preventDefault();
			closePanel();
		}
	}

	async function insertImages(editor: Editor, files: File[], pos?: number) {
		uploadError = '';
		let at = pos;
		for (const file of files) {
			uploading += 1;
			try {
				const src = await uploadImage(file);
				if (editor.isDestroyed) return;
				const image = { type: 'image', attrs: { src } };
				const chain = editor.chain().focus();
				if (at === undefined) chain.insertContent(image).run();
				else chain.insertContentAt(Math.min(at, editor.state.doc.content.size), image).run();
				editorModule?.placeCursorAfterNode(editor);
				at = undefined;
			} catch (err) {
				uploadError = err instanceof Error ? err.message : 'Upload failed.';
			} finally {
				uploading -= 1;
			}
		}
	}

	function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		input.value = '';
		const editor = current?.editor;
		if (!editor || files.length === 0) return;
		closePanel();
		insertImages(editor, files);
	}

	function search() {
		current?.editor
			.chain()
			.setSearchTerm(searchTerm)
			.setCaseSensitive(caseSensitive)
			.resetIndex()
			.run();
		showResult();
	}

	function showResult() {
		const editor = current?.editor;
		if (!editor) return;
		const { results, resultIndex } = editor.storage.searchAndReplace;
		const result = results[resultIndex];
		if (result) editor.chain().setTextSelection(result).scrollIntoView().run();
	}

	function nextResult() {
		current?.editor.commands.nextSearchResult();
		showResult();
	}

	function previousResult() {
		current?.editor.commands.previousSearchResult();
		showResult();
	}

	function replaceOne() {
		const editor = current?.editor;
		if (!editor) return;
		editor.commands.setReplaceTerm(replaceTerm);
		editor.commands.replace();
		showResult();
	}

	function replaceAll() {
		const editor = current?.editor;
		if (!editor) return;
		editor.commands.setReplaceTerm(replaceTerm);
		editor.commands.replaceAll();
	}

	function findKey(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			if (event.shiftKey) previousResult();
			else nextResult();
		} else if (event.key === 'Escape') {
			event.preventDefault();
			closePanel();
		}
	}

	onMount(() => {
		let editor: Editor | undefined;
		let unmounted = false;

		async function startEditor(element: HTMLElement) {
			editorModule = await import('./richTextEditor');
			if (unmounted) return;

			const created = editorModule.createEditor({
				element,
				content: value,
				label: label ?? 'Content',
				placeholder,
				onFiles: insertImages
			});
			editor = created;
			created.on('transaction', () => {
				current = { editor: created };
			});
			created.on('update', () => {
				value = htmlOf(created);
				updateCounts(created);
			});
			value = htmlOf(created);
			updateCounts(created);
			current = { editor: created };

			await tick();
			const form = element.closest('form');
			if (form && name) acceptCurrentValue(form, name);
		}

		if (host) {
			startEditor(host).catch((err) => {
				console.error('Failed to start the editor:', err);
			});
		}

		return () => {
			unmounted = true;
			editor?.destroy();
		};
	});
</script>

<FormRow {id} {label}>
	<div class="overflow-hidden rounded-lg border border-field-border bg-field">
		<div
			class="flex min-h-11 flex-wrap items-center gap-0.5 border-b border-field-border px-2 py-1.5"
			role="toolbar"
			aria-label="Formatting"
		>
			{#if current}
				{#each toolGroups as group, index (index)}
					{#if index === 1}
						<select
							class="tool-select"
							aria-label="Text style"
							value={blockType(current.editor)}
							onchange={(event) =>
								current && setBlockType(current.editor, event.currentTarget.value)}
						>
							<option value="paragraph">Paragraph</option>
							{#each headingLevels as level (level)}
								<option value={String(level)}>Heading {level}</option>
							{/each}
						</select>
						<span class="divider"></span>
					{/if}
					{#each group as tool (tool.label)}
						<button
							type="button"
							class="tool"
							title={tool.label}
							aria-label={tool.label}
							aria-pressed={tool.active ? tool.active(current.editor) : undefined}
							disabled={tool.disabled?.(current.editor)}
							onclick={() => current && tool.run(current.editor)}
						>
							{#if tool.icon}<Fa icon={tool.icon} />{/if}
						</button>
					{/each}
					{#if index < toolGroups.length - 1}
						<span class="divider"></span>
					{/if}
				{/each}
			{/if}
		</div>

		{#if current && ['table', 'image', 'htmlEmbed'].some((type) => current?.editor.isActive(type))}
			<div class="flex flex-wrap items-center gap-0.5 border-b border-field-border px-2 py-1.5">
				{#if current.editor.isActive('table')}
					{#each tableTools as tool (tool.label)}
						<button
							type="button"
							class="tool text-base"
							aria-pressed={tool.active ? tool.active(current.editor) : undefined}
							disabled={tool.disabled?.(current.editor)}
							onclick={() => current && tool.run(current.editor)}
						>
							{tool.label}
						</button>
					{/each}
				{:else if current.editor.isActive('image')}
					<button
						type="button"
						class="tool text-base"
						aria-pressed={panel === 'alt'}
						onclick={() => togglePanel('alt')}
					>
						Alt text
					</button>
				{:else}
					<button
						type="button"
						class="tool text-base"
						aria-pressed={panel === 'html'}
						onclick={() => togglePanel('html')}
					>
						Edit HTML
					</button>
				{/if}
			</div>
		{/if}

		{#if current && panel}
			<div
				class="flex flex-wrap items-center gap-2 border-b border-field-border px-3 py-2 text-base"
			>
				{#if panel === 'link'}
					<input
						{@attach focusOnMount}
						bind:value={url}
						class="input-compact min-w-0 flex-1"
						inputmode="url"
						aria-label="Link address"
						placeholder="https://…"
						onkeydown={onPanelKey(applyLink)}
					/>
					<button type="button" class="panel-button" onclick={applyLink}>Apply</button>
					{#if current.editor.isActive('link')}
						<button type="button" class="panel-button" onclick={removeLink}>Remove link</button>
					{/if}
				{:else if panel === 'image'}
					<input
						{@attach focusOnMount}
						bind:value={url}
						class="input-compact min-w-0 flex-1"
						inputmode="url"
						aria-label="Image address"
						placeholder="Image address, e.g. https://…"
						onkeydown={onPanelKey(insertImageFromUrl)}
					/>
					<input
						bind:value={alt}
						class="input-compact min-w-0 flex-1"
						aria-label="Alt text"
						placeholder="Alt text (describe the image)"
						onkeydown={onPanelKey(insertImageFromUrl)}
					/>
					<button type="button" class="panel-button" onclick={insertImageFromUrl}>Insert</button>
					<span class="text-form-hint">or</span>
					<button type="button" class="panel-button" onclick={() => fileInput?.click()}>
						<Fa icon={faUpload} /> Upload a file
					</button>
				{:else if panel === 'youtube' || panel === 'twitch'}
					{@const kind = panel}
					<input
						{@attach focusOnMount}
						bind:value={url}
						class="input-compact min-w-0 flex-1"
						inputmode="url"
						aria-label={videoPanels[kind].label}
						placeholder={videoPanels[kind].placeholder}
						onkeydown={onPanelKey(() => insertVideo(kind))}
					/>
					<button type="button" class="panel-button" onclick={() => insertVideo(kind)}>
						Embed
					</button>
				{:else if panel === 'html'}
					<textarea
						{@attach focusOnMount}
						bind:value={embedHtml}
						class="input-compact min-h-32 w-full font-mono text-base"
						aria-label="HTML to embed"
						placeholder="Paste the embed code from YouTube, X, Bluesky, Instagram, a map, a form…"
						spellcheck="false"
						onkeydown={htmlEmbedKey}></textarea>
					<button type="button" class="panel-button" onclick={applyHtmlEmbed}>
						{current.editor.isActive('htmlEmbed') ? 'Save' : 'Insert'}
					</button>
					<span class="text-base text-form-hint">
						Ctrl+Enter to {current.editor.isActive('htmlEmbed') ? 'save' : 'insert'}. Scripts run on
						the published post, not in the editor.
					</span>
				{:else if panel === 'alt'}
					<input
						{@attach focusOnMount}
						bind:value={alt}
						class="input-compact min-w-0 flex-1"
						aria-label="Alt text"
						placeholder="Describe the image for people who can't see it"
						onkeydown={onPanelKey(saveAltText)}
					/>
					<button type="button" class="panel-button" onclick={saveAltText}>Save</button>
				{:else if panel === 'find'}
					{@const results = current.editor.storage.searchAndReplace.results}
					{@const resultIndex = current.editor.storage.searchAndReplace.resultIndex}
					<div class="flex w-full flex-wrap items-center gap-2">
						<input
							{@attach focusOnMount}
							bind:value={searchTerm}
							class="input-compact min-w-0 flex-1"
							aria-label="Find"
							placeholder="Find"
							oninput={search}
							onkeydown={findKey}
						/>
						<span class="min-w-16 text-base text-form-hint" aria-live="polite">
							{searchTerm ? `${results.length ? resultIndex + 1 : 0} of ${results.length}` : ''}
						</span>
						<button
							type="button"
							class="tool"
							title="Previous match"
							aria-label="Previous match"
							disabled={results.length === 0}
							onclick={previousResult}
						>
							<Fa icon={faChevronUp} />
						</button>
						<button
							type="button"
							class="tool"
							title="Next match"
							aria-label="Next match"
							disabled={results.length === 0}
							onclick={nextResult}
						>
							<Fa icon={faChevronDown} />
						</button>
						<label class="flex items-center gap-1.5 text-base text-field-label">
							<input
								type="checkbox"
								bind:checked={caseSensitive}
								class="rounded border-field-border"
								onchange={search}
							/>
							Match case
						</label>
						<button type="button" class="panel-button" onclick={closePanel}>Close</button>
					</div>
					<div class="flex w-full flex-wrap items-center gap-2">
						<input
							bind:value={replaceTerm}
							class="input-compact min-w-0 flex-1"
							aria-label="Replace with"
							placeholder="Replace with"
							onkeydown={onPanelKey(replaceOne)}
						/>
						<button
							type="button"
							class="panel-button"
							disabled={results.length === 0}
							onclick={replaceOne}
						>
							Replace
						</button>
						<button
							type="button"
							class="panel-button"
							disabled={results.length === 0}
							onclick={replaceAll}
						>
							Replace all
						</button>
					</div>
				{/if}
				{#if panel !== 'find'}
					<button type="button" class="panel-button" onclick={closePanel}>Cancel</button>
				{/if}
				{#if panelError}
					<p class="w-full text-base text-error">{panelError}</p>
				{/if}
			</div>
		{/if}

		<div class="editor">
			<PostContent class="leading-relaxed text-field-text-explicit">
				<div bind:this={host}></div>
			</PostContent>
		</div>

		<div
			class="flex flex-wrap justify-end gap-4 border-t border-field-border px-3 py-1.5 text-base text-form-hint"
		>
			{#if uploadError}
				<span class="mr-auto text-error">{uploadError}</span>
			{:else if uploading}
				<span class="mr-auto">Uploading…</span>
			{/if}
			<span>Words: {words}</span>
			<span>Characters: {characters}</span>
		</div>
	</div>

	<input
		bind:this={fileInput}
		type="file"
		accept={Object.keys(UPLOAD_IMAGE_TYPES).join(',')}
		multiple
		hidden
		onchange={handleFileChange}
	/>
	<input type="hidden" {id} {name} {value} />
</FormRow>

<style>
	.tool {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		min-width: 2rem;
		height: 2rem;
		padding: 0 0.5rem;
		border-radius: 0.375rem;
		color: var(--color-field-label);
	}

	.tool:hover:not(:disabled) {
		background: var(--color-card-hover);
	}

	.tool[aria-pressed='true'] {
		background: var(--color-badge);
		color: var(--color-badge-text);
	}

	.tool:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.tool:focus-visible,
	.tool-select:focus-visible,
	.panel-button:focus-visible {
		outline: 2px solid var(--color-field-focus);
		outline-offset: 1px;
	}

	.tool-select {
		height: 2rem;
		padding: 0 2rem 0 0.5rem;
		border: 1px solid var(--color-field-border);
		border-radius: 0.375rem;
		background-color: var(--color-field);
		color: var(--color-field-label);
		font-size: 1rem;
	}

	.divider {
		width: 1px;
		height: 1.25rem;
		margin: 0 0.25rem;
		background: var(--color-field-border);
	}

	.panel-button {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--color-field-border);
		border-radius: 0.5rem;
		background: var(--color-field);
		color: var(--color-field-label);
	}

	.panel-button:hover:not(:disabled) {
		background: var(--color-secondary-hover);
	}

	.panel-button:disabled {
		opacity: 0.5;
	}

	.editor :global(.tiptap) {
		min-height: 18rem;
		padding: 1rem 1.25rem;
		outline: none;
	}

	.editor :global(.tiptap > :first-child) {
		margin-top: 0;
	}

	.editor :global(.tiptap p.is-editor-empty:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		height: 0;
		color: var(--color-form-hint);
		pointer-events: none;
	}

	.editor :global(.ProseMirror-selectednode:not([data-resize-container])),
	.editor :global(.ProseMirror-selectednode [data-resize-wrapper]) {
		outline: 2px solid var(--color-field-focus);
		outline-offset: 2px;
	}

	.editor :global([data-resize-container][data-node='image']) {
		justify-content: center;
		margin: 1.25rem 0;
	}

	.editor :global([data-resize-wrapper] img) {
		margin: 0;
	}

	.editor :global([data-resize-handle]) {
		width: 0.75rem;
		height: 0.75rem;
		border: 2px solid var(--color-field);
		border-radius: 9999px;
		background: var(--color-field-focus);
		opacity: 0;
	}

	.editor :global([data-resize-container]:hover [data-resize-handle]),
	.editor :global(.ProseMirror-selectednode [data-resize-handle]) {
		opacity: 1;
	}

	.editor :global([data-resize-handle='top-left']) {
		translate: -50% -50%;
		cursor: nwse-resize;
	}

	.editor :global([data-resize-handle='top-right']) {
		translate: 50% -50%;
		cursor: nesw-resize;
	}

	.editor :global([data-resize-handle='bottom-left']) {
		translate: -50% 50%;
		cursor: nesw-resize;
	}

	.editor :global([data-resize-handle='bottom-right']) {
		translate: 50% 50%;
		cursor: nwse-resize;
	}

	.editor :global(div[data-youtube-video]),
	.editor :global(div[data-twitch-video]),
	.editor :global(.html-embed) {
		padding: 0.5rem;
		border-radius: 0.75rem;
		background: var(--color-card);
		cursor: move;
	}

	.editor :global(div[data-youtube-video] iframe),
	.editor :global(div[data-twitch-video] iframe) {
		pointer-events: none;
	}

	.editor :global(.html-embed) {
		margin: 1.25rem 0;
		padding: 0.5rem 0.75rem;
		border: 1px dashed var(--color-field-border);
	}

	.editor :global(.html-embed-label) {
		color: var(--color-card-meta);
		font-size: 1rem;
		font-weight: 600;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.editor :global(.html-embed-code) {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 6;
		line-clamp: 6;
		margin-top: 0.25rem;
		color: var(--color-card-heading);
		font-family: ui-monospace, monospace;
		font-size: 1rem;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.editor :global(.tiptap td),
	.editor :global(.tiptap th) {
		position: relative;
	}

	.editor :global(.tiptap .selectedCell::after) {
		content: '';
		position: absolute;
		inset: 0;
		background: color-mix(in srgb, var(--color-field-focus) 20%, transparent);
		pointer-events: none;
	}

	.editor :global(.tiptap .column-resize-handle) {
		position: absolute;
		top: 0;
		right: -2px;
		bottom: -2px;
		width: 4px;
		background: var(--color-field-focus);
		pointer-events: none;
	}

	.editor :global(.tiptap.resize-cursor) {
		cursor: col-resize;
	}

	.editor :global(.tiptap .search-result) {
		background: color-mix(in srgb, #fdfd77 70%, transparent);
		color: #111827;
	}

	.editor :global(.tiptap .search-result-current) {
		background: #f59e0b;
	}
</style>
