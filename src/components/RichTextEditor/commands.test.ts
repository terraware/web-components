import { Editor, Path, Element as SlateElement, Transforms, createEditor } from 'slate';
import { withReact } from 'slate-react';

import {
  canInsertLink,
  canMark,
  currentBlockType,
  currentTextStyle,
  insertLink,
  isLinkActive,
  isMarkActive,
  removeLink,
  setBlockType,
  toggleBlock,
  toggleMark,
  withLinks,
} from './commands';
import { markdownToSlate, slateToMarkdown } from './markdown';
import {
  HEADING_TYPES,
  HeadingType,
  RichTextBlock,
  RichTextEditorType,
} from './types';

const makeEditor = (children: RichTextBlock[]): RichTextEditorType => {
  const editor = withLinks(withReact(createEditor()));
  editor.children = children;
  editor.selection = null;

  return editor;
};

/** Puts the cursor in one text node without selecting anything. */
const placeCursor = (editor: RichTextEditorType, path: Path, offset: number): void =>
  Transforms.select(editor, { anchor: { path, offset }, focus: { path, offset } });

/** Selects a run within one text node. */
const selectWithin = (editor: RichTextEditorType, path: Path, start: number, end: number): void =>
  Transforms.select(editor, { anchor: { path, offset: start }, focus: { path, offset: end } });

const selectAcross = (editor: RichTextEditorType, anchor: [Path, number], focus: [Path, number]): void =>
  Transforms.select(editor, {
    anchor: { path: anchor[0], offset: anchor[1] },
    focus: { path: focus[0], offset: focus[1] },
  });

const blocks = (editor: RichTextEditorType): RichTextBlock[] => editor.children as RichTextBlock[];

/** What a save would store, which is the real test of whether a command left a sane document. */
const stored = (editor: RichTextEditorType): string => slateToMarkdown(blocks(editor));

const paragraph = (text: string): RichTextBlock => ({ type: 'paragraph', children: [{ text }] });

const bulletedList = (...items: string[]): RichTextBlock => ({
  type: 'bulleted-list',
  children: items.map((text) => ({ type: 'list-item', children: [{ text }] })),
});

const linkParagraph = (): RichTextBlock => ({
  type: 'paragraph',
  children: [
    { text: 'See ' },
    { type: 'link', url: 'https://old.example.com', children: [{ text: 'the old docs' }] },
    { text: ' now' },
  ],
});

describe('marks on text carried through as it was written', () => {
  const selected = (markdown: string, anchor: [Path, number], focus: [Path, number]) => {
    const editor = makeEditor(markdownToSlate(markdown));
    Transforms.select(editor, {
      anchor: { path: anchor[0], offset: anchor[1] },
      focus: { path: focus[0], offset: focus[1] },
    });

    return editor;
  };

  const code = 'Plot `PLOT-7` was surveyed.';

  // the backticks are what keep the words inside them from being read, so a mark has nowhere to go
  test.each([
    ['a code span', code, [[0, 1], 0] as [Path, number], [[0, 1], 8] as [Path, number], code],
    [
      'a table',
      '| a | b |\n| --- | --- |\n| 1 | 2 |',
      [[0, 0], 0] as [Path, number],
      [[0, 0], 5] as [Path, number],
      '| a | b |\n| --- | --- |\n| 1 | 2 |',
    ],
    ['a quote', '> quoted text', [[0, 0], 0] as [Path, number], [[0, 0], 6] as [Path, number], '> quoted text'],
  ])('leaves %s as it was, rather than showing a mark a save would drop', (_name, markdown, from, to, expected) => {
    const editor = selected(markdown, from, to);

    expect(canMark(editor)).toBe(false);
    toggleMark(editor, 'bold');

    // the mark must not be on the page either: a save would drop it and the words would lose it
    expect(blocks(editor)).toEqual(markdownToSlate(markdown));
    expect(slateToMarkdown(blocks(editor))).toBe(expected);
  });

  // the selection starts in a run the mark skips, which says nothing about what pressing does
  test.each([
    ['one it has no mark for', false],
    ['one already carrying the mark', true],
  ])('turns the mark off again over text beginning with %s', (_name, carried) => {
    const editor = makeEditor([
      {
        type: 'paragraph',
        children: [{ text: '`PLOT-7`', raw: true, ...(carried ? { bold: true } : {}) }, { text: ' was surveyed.' }],
      },
    ]);
    Transforms.select(editor, Editor.range(editor, []));

    expect(isMarkActive(editor, 'bold')).toBe(false);

    toggleMark(editor, 'bold');
    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(stored(editor)).toBe('`PLOT-7` **was surveyed.**');

    toggleMark(editor, 'bold');
    expect(isMarkActive(editor, 'bold')).toBe(false);
    expect(stored(editor)).toBe('`PLOT-7` was surveyed.');
  });

  test('marks the words either side of one', () => {
    const editor = selected(code, [[0, 0], 0], [[0, 2], 14]);

    expect(canMark(editor)).toBe(true);
    toggleMark(editor, 'bold');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'Plot ', bold: true },
          { text: '`PLOT-7`', raw: true },
          { text: ' was surveyed.', bold: true },
        ],
      },
    ]);
    expect(slateToMarkdown(blocks(editor))).toBe('**Plot** `PLOT-7` **was surveyed.**');
  });
});

describe('marks', () => {
  test('bold applies to the selected run only', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    expect(isMarkActive(editor, 'bold')).toBe(false);
    toggleMark(editor, 'bold');

    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'Hello', bold: true }, { text: ' world' }] },
    ]);
    expect(stored(editor)).toBe('**Hello** world');
  });

  test('toggling bold again takes it off the same run', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    toggleMark(editor, 'bold');
    toggleMark(editor, 'bold');

    expect(isMarkActive(editor, 'bold')).toBe(false);
    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Hello world' }] }]);
    expect(stored(editor)).toBe('Hello world');
  });

  test('two marks sit on one run', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    toggleMark(editor, 'bold');
    toggleMark(editor, 'italic');

    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(isMarkActive(editor, 'italic')).toBe(true);
    expect(isMarkActive(editor, 'underline')).toBe(false);
    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'Hello', bold: true, italic: true }, { text: ' world' }] },
    ]);
    expect(stored(editor)).toBe('***Hello*** world');
  });

  test('taking a mark off part of a marked run leaves the rest marked', () => {
    const editor = makeEditor([{ type: 'paragraph', children: [{ text: 'Hello world', bold: true }] }]);
    selectWithin(editor, [0, 0], 0, 5);

    toggleMark(editor, 'bold');

    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'Hello' }, { text: ' world', bold: true }] },
    ]);
    expect(stored(editor)).toBe('Hello **world**');
  });

  test('a mark set at a bare cursor applies to what is typed next, not to the block', () => {
    const editor = makeEditor([paragraph('Hello')]);
    placeCursor(editor, [0, 0], 5);

    toggleMark(editor, 'bold');
    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Hello' }] }]);

    editor.insertText('!');
    // Markdown reads asterisks against a word and a mark of punctuation as asterisks, so the bold
    // is written as a tag; what matters here is that it belongs to the character, not the block
    expect(stored(editor)).toBe('Hello<strong>!</strong>');
  });

  test('a mark spanning two paragraphs marks the selected part of each', () => {
    const editor = makeEditor([paragraph('one'), paragraph('two')]);
    selectAcross(editor, [[0, 0], 1], [[1, 0], 2]);

    toggleMark(editor, 'bold');

    expect(stored(editor)).toBe('o**ne**\n\n**tw**o');
  });

  test('marks inside a link stay inside the link', () => {
    const editor = makeEditor([linkParagraph()]);
    selectWithin(editor, [0, 1, 0], 0, 12);

    toggleMark(editor, 'bold');

    expect(stored(editor)).toBe('See [**the old docs**](https://old.example.com) now');
  });

  test('no mark is active without a selection', () => {
    const editor = makeEditor([paragraph('Hello')]);

    expect(isMarkActive(editor, 'bold')).toBe(false);
  });
});

describe('block types', () => {
  test('a paragraph becomes a bulleted list wrapping a list item', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([
      { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'Hello world' }] }] },
    ]);
    expect(stored(editor)).toBe('- Hello world');
  });

  test('toggling the list off unwraps the item back to a paragraph', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'bulleted-list');
    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Hello world' }] }]);
    expect(stored(editor)).toBe('Hello world');
  });

  test('toggling off a whole list leaves no empty list behind', () => {
    const editor = makeEditor([bulletedList('one', 'two')]);
    selectAcross(editor, [[0, 0, 0], 0], [[0, 1, 0], 3]);

    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'one' }] },
      { type: 'paragraph', children: [{ text: 'two' }] },
    ]);
    expect(stored(editor)).toBe('one\n\ntwo');
  });

  test('a bulleted list becomes a numbered one without nesting', () => {
    const editor = makeEditor([bulletedList('one', 'two')]);
    selectAcross(editor, [[0, 0, 0], 0], [[0, 1, 0], 3]);

    toggleBlock(editor, 'numbered-list');

    expect(blocks(editor)).toEqual([
      {
        type: 'numbered-list',
        children: [
          { type: 'list-item', children: [{ text: 'one' }] },
          { type: 'list-item', children: [{ text: 'two' }] },
        ],
      },
    ]);
    expect(stored(editor)).toBe('1. one\n2. two');
  });

  test('taking one item out of the middle of a list splits the list around it', () => {
    const editor = makeEditor([bulletedList('one', 'two', 'three')]);
    placeCursor(editor, [0, 1, 0], 0);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('- one\n\ntwo\n\n- three');
  });

  test('a paragraph and a list item selected together become one list', () => {
    const editor = makeEditor([paragraph('p'), bulletedList('i')]);
    selectAcross(editor, [[0, 0], 0], [[1, 0, 0], 1]);

    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([
      {
        type: 'bulleted-list',
        children: [
          { type: 'list-item', children: [{ text: 'p' }] },
          { type: 'list-item', children: [{ text: 'i' }] },
        ],
      },
    ]);
    expect(stored(editor)).toBe('- p\n- i');
  });

  test('a link in a paragraph survives the paragraph becoming a list item', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('- See [the old docs](https://old.example.com) now');
  });

  test.each(HEADING_TYPES.map((heading) => [heading]))('a paragraph becomes %s', (heading: HeadingType) => {
    const editor = makeEditor([paragraph('Title')]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, heading);

    expect(blocks(editor)).toEqual([{ type: heading, children: [{ text: 'Title' }] }]);
    expect(currentBlockType(editor)).toBe(heading);
  });

  test('toggling a heading that is already set goes back to a paragraph', () => {
    const editor = makeEditor([{ type: 'heading-two', children: [{ text: 'Title' }] }]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'heading-two');

    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Title' }] }]);
    expect(stored(editor)).toBe('Title');
  });

  test('a list item asked for a heading leaves the list', () => {
    const editor = makeEditor([bulletedList('one', 'two')]);
    placeCursor(editor, [0, 0, 0], 0);

    setBlockType(editor, 'heading-three');

    expect(stored(editor)).toBe('### one\n\n- two');
  });

  test('setBlockType turns a heading back into a paragraph', () => {
    const editor = makeEditor([{ type: 'heading-one', children: [{ text: 'Title' }] }]);
    placeCursor(editor, [0, 0], 0);

    setBlockType(editor, 'paragraph');

    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Title' }] }]);
    expect(stored(editor)).toBe('Title');
  });
});

describe('blocks holding Markdown carried through as it was written', () => {
  const quote = (): RichTextBlock => ({ type: 'paragraph', raw: true, children: [{ text: '> Existing quote' }] });

  test('a heading asked for ends the passthrough, so the heading survives a save', () => {
    const editor = makeEditor([quote()]);
    selectWithin(editor, [0, 0], 0, 16);

    setBlockType(editor, 'heading-two');

    expect(blocks(editor)[0].raw).toBeFalsy();
    expect(stored(editor)).toBe('## \\> Existing quote');
  });

  test('a list asked for ends it too', () => {
    const editor = makeEditor([quote()]);
    selectWithin(editor, [0, 0], 0, 16);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('- \\> Existing quote');
  });
});

describe('a style asked for across blocks that already have it', () => {
  test('leaves a block carried through as it was written carrying it', () => {
    const editor = makeEditor([
      { type: 'heading-one', children: [{ text: 'Notes' }] },
      { type: 'paragraph', raw: true, children: [{ text: '> Quoted text' }] },
    ]);
    selectAcross(editor, [[0, 0], 0], [[1, 0], 13]);

    setBlockType(editor, 'paragraph');

    expect(stored(editor)).toBe('Notes\n\n> Quoted text');
  });
});

// a triple click selects to the very start of the block below, which Slate's transforms leave alone
describe('a selection ending where the next block begins', () => {
  test('takes a list off without the block below putting it back', () => {
    const editor = makeEditor([
      { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'Only bullet' }] }] },
      paragraph('A paragraph'),
    ]);
    selectAcross(editor, [[0, 0, 0], 0], [[1, 0], 0]);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('Only bullet\n\nA paragraph');
  });
});

describe('a selection covering more than one kind of block', () => {
  const listThenParagraph = (): RichTextBlock[] => [
    { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'First item' }] }] },
    paragraph('Second item'),
  ];

  const paragraphThenList = (): RichTextBlock[] => [
    paragraph('First item'),
    { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'Second item' }] }] },
  ];

  // whichever way round they are, asking for a list has to give a list
  test.each([
    ['starting in the list', listThenParagraph(), [[0, 0, 0], [1, 0]]],
    ['starting in the paragraph', paragraphThenList(), [[0, 0], [1, 0, 0]]],
  ])('makes one list of a selection %s', (_name, children, [anchorPath, focusPath]) => {
    const editor = makeEditor(children);
    selectAcross(editor, [anchorPath, 0], [focusPath, 11]);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('- First item\n- Second item');
  });

  test('takes a list off only when everything selected is already in one', () => {
    const editor = makeEditor([
      {
        type: 'bulleted-list',
        children: [
          { type: 'list-item', children: [{ text: 'First item' }] },
          { type: 'list-item', children: [{ text: 'Second item' }] },
        ],
      },
    ]);
    selectAcross(editor, [[0, 0, 0], 0], [[0, 1, 0], 11]);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('First item\n\nSecond item');
  });
});

describe('currentBlockType and currentTextStyle', () => {
  test('a cursor in a list item reads as the list, not the item', () => {
    const editor = makeEditor([bulletedList('one')]);
    placeCursor(editor, [0, 0, 0], 0);

    expect(currentBlockType(editor)).toBe('bulleted-list');
  });

  test('a cursor inside a link reads as the block around it', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 1, 0], 1);

    expect(currentBlockType(editor)).toBe('paragraph');
  });

  test('a cursor nowhere reads as a paragraph', () => {
    const editor = makeEditor([bulletedList('one')]);

    expect(currentBlockType(editor)).toBe('paragraph');
    expect(currentTextStyle(editor)).toBe('paragraph');
  });

  test('the dropdown shows a heading when the cursor is in one', () => {
    const editor = makeEditor([{ type: 'heading-four', children: [{ text: 'Title' }] }]);
    placeCursor(editor, [0, 0], 0);

    expect(currentTextStyle(editor)).toBe('heading-four');
  });

  test('the dropdown shows plain text for a list, which is not a style of its own', () => {
    const editor = makeEditor([bulletedList('one')]);
    placeCursor(editor, [0, 0, 0], 0);

    expect(currentTextStyle(editor)).toBe('paragraph');
  });

  test('the dropdown shows plain text for a paragraph', () => {
    const editor = makeEditor([paragraph('Hello')]);
    placeCursor(editor, [0, 0], 0);

    expect(currentTextStyle(editor)).toBe('paragraph');
  });
});

describe('links', () => {
  test('a selection with no text of its own becomes the link label', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    insertLink(editor, 'https://example.com');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: '' },
          { type: 'link', url: 'https://example.com', children: [{ text: 'Hello' }] },
          { text: ' world' },
        ],
      },
    ]);
    expect(stored(editor)).toBe('[Hello](https://example.com) world');
  });

  test('at a bare cursor the URL becomes the text', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    placeCursor(editor, [0, 0], 5);

    insertLink(editor, 'https://example.com');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'Hello' },
          { type: 'link', url: 'https://example.com', children: [{ text: 'https://example.com' }] },
          { text: ' world' },
        ],
      },
    ]);
    expect(stored(editor)).toBe('Hello[https://example.com](https://example.com) world');
  });

  test('text of its own replaces what was selected', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    insertLink(editor, 'https://example.com', 'the docs');

    expect(stored(editor)).toBe('[the docs](https://example.com) world');
  });

  test('blank text falls back to the URL', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    insertLink(editor, 'https://example.com', '   ');

    expect(stored(editor)).toBe('[https://example.com](https://example.com) world');
  });

  test('a link is active inside it and not outside it', () => {
    const editor = makeEditor([linkParagraph()]);

    placeCursor(editor, [0, 1, 0], 1);
    expect(isLinkActive(editor)).toBe(true);

    placeCursor(editor, [0, 0], 1);
    expect(isLinkActive(editor)).toBe(false);
  });

  test('no link is active without a selection', () => {
    const editor = makeEditor([linkParagraph()]);

    expect(isLinkActive(editor)).toBe(false);
  });

  // the words of one link can be written in several runs, one of them bold
  test('removing a link takes all of its words with it, however they are written', () => {
    const editor = makeEditor([
      {
        type: 'paragraph',
        children: [
          { text: 'See ' },
          {
            type: 'link',
            url: 'https://old.example.com',
            children: [{ text: 'the ' }, { text: 'project', bold: true }, { text: ' plan' }],
          },
          { text: ' now' },
        ],
      },
    ]);
    placeCursor(editor, [0, 1, 1], 3);

    removeLink(editor);

    expect(isLinkActive(editor)).toBe(false);
    expect(stored(editor)).toBe('See the **project** plan now');
  });

  test('removing a link leaves its text behind', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 1, 0], 1);

    removeLink(editor);

    expect(isLinkActive(editor)).toBe(false);
    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'See the old docs now' }] }]);
    expect(stored(editor)).toBe('See the old docs now');
  });

  test('a link over an existing one replaces it rather than nesting', () => {
    const editor = makeEditor([linkParagraph()]);
    selectWithin(editor, [0, 1, 0], 0, 12);

    insertLink(editor, 'https://new.example.com', 'the new docs');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'See ' },
          { type: 'link', url: 'https://new.example.com', children: [{ text: 'the new docs' }] },
          { text: ' now' },
        ],
      },
    ]);
    expect(stored(editor)).toBe('See [the new docs](https://new.example.com) now');
  });

  test('replaces the whole link the cursor sits in, rather than splitting its text', () => {
    const editor = makeEditor([
      {
        type: 'paragraph',
        children: [
          { text: 'See ' },
          { type: 'link', url: 'https://old.example.com', children: [{ text: 'the old docs' }] },
          { text: ' now' },
        ],
      },
    ]);
    Transforms.select(editor, { path: [0, 1, 0], offset: 1 });

    insertLink(editor, 'https://new.example.com');

    expect(stored(editor)).toBe('See [the old docs](https://new.example.com) now');
  });

  test('a selection reaching past a link ends up as one link, not a link inside a link', () => {
    const editor = makeEditor([linkParagraph()]);
    selectAcross(editor, [[0, 0], 0], [[0, 2], 4]);

    insertLink(editor, 'https://new.example.com');

    expect(stored(editor)).toBe('[See the old docs now](https://new.example.com)');
  });

  test('a link set where one already sits keeps the old URL out of the document', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 1, 0], 1);

    insertLink(editor, 'https://new.example.com');

    const markdown = stored(editor);
    expect(markdown).not.toContain('https://old.example.com');
    expect(markdown.match(/\]\(/g)).toHaveLength(1);
  });
});

describe('links and blocks carried through as they were written', () => {
  const quoted = (): RichTextBlock => ({ type: 'paragraph', raw: true, children: [{ text: '> Existing quote' }] });

  test('refuses a link rather than saving its address in place of the text', () => {
    const editor = makeEditor([quoted()]);
    selectWithin(editor, [0, 0], 2, 16);

    insertLink(editor, 'https://example.com');

    expect(canInsertLink(editor)).toBe(false);
    expect(stored(editor)).toBe('> Existing quote');
  });

  test('allows one in an ordinary paragraph', () => {
    const editor = makeEditor([paragraph('See the docs')]);
    selectWithin(editor, [0, 0], 4, 12);

    expect(canInsertLink(editor)).toBe(true);
  });
});

describe('taking a link away where a link could not be made', () => {
  test('unwraps the link and leaves the block carried through as it was written alone', () => {
    const editor = makeEditor([
      linkParagraph(),
      { type: 'paragraph', raw: true, children: [{ text: '> Existing quote' }] },
    ]);
    selectAcross(editor, [[0, 0], 0], [[1, 0], 16]);

    expect(canInsertLink(editor)).toBe(false);

    removeLink(editor);

    expect(stored(editor)).toBe('See the old docs now\n\n> Existing quote');
  });
});

describe('relinking part of a link', () => {
  test('leaves the rest of it pointing where it did', () => {
    const editor = makeEditor([linkParagraph()]);
    selectWithin(editor, [0, 1, 0], 4, 12);

    insertLink(editor, 'https://new.example.com');

    expect(stored(editor)).toBe('See [the ](https://old.example.com)[old docs](https://new.example.com) now');
  });
});

describe('withLinks', () => {
  // the application using the editor declares its own node types, so these are Slate's bare ones
  type TestElement = SlateElement & { type?: string; url?: string };

  const element = (node: TestElement): TestElement => node;
  const link: TestElement = { type: 'link', url: 'https://example.com', children: [{ text: 'a' }] };

  test('a link is inline and other elements are not', () => {
    const editor = makeEditor([]);

    expect(editor.isInline(link)).toBe(true);
    expect(editor.isInline(element({ type: 'paragraph', children: [{ text: 'a' }] }))).toBe(false);
    expect(editor.isInline(element({ type: 'bulleted-list', children: [] }))).toBe(false);
    expect(editor.isInline(element({ type: 'list-item', children: [{ text: 'a' }] }))).toBe(false);
  });

  test('an editor without it treats a link as a block', () => {
    const plain = withReact(createEditor());

    expect(plain.isInline(link)).toBe(false);
  });

  test('it keeps whatever the editor already called inline', () => {
    const base = withReact(createEditor());
    base.isInline = (node) => (node as unknown as { type?: string }).type === 'mention';
    const editor = withLinks(base);

    expect(editor.isInline(element({ type: 'mention', children: [{ text: 'a' }] }))).toBe(true);
    expect(editor.isInline(link)).toBe(true);
    expect(editor.isInline(element({ type: 'paragraph', children: [{ text: 'a' }] }))).toBe(false);
  });
});
