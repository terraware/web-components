import { marked } from 'marked';

import { markdownLinks, markdownToPlainText, markdownToSlate, slateToMarkdown } from './markdown';
import { RichTextBlock } from './types';

const roundTrip = (markdown: string): string => slateToMarkdown(markdownToSlate(markdown));

const paragraph = (...children: RichTextBlock['children']): RichTextBlock => ({ type: 'paragraph', children });

/** The words of each item of each list, which is what a reader of the list sees. */
const blockText = (blocks: RichTextBlock[]): string[] =>
  blocks.flatMap((block) =>
    (block.children as RichTextBlock[]).map((item) =>
      (item.children as { text: string }[]).map((node) => node.text).join('')
    )
  );

describe('round trips', () => {
  test('keeps a plain sentence', () => {
    expect(roundTrip('A plain sentence.')).toBe('A plain sentence.');
  });

  test('keeps bold', () => {
    expect(roundTrip('Some **bold** words.')).toBe('Some **bold** words.');
  });

  test('keeps italic', () => {
    expect(roundTrip('Some *italic* words.')).toBe('Some *italic* words.');
  });

  test('keeps underline, which has no Markdown syntax of its own', () => {
    expect(roundTrip('Some <u>underlined</u> words.')).toBe('Some <u>underlined</u> words.');
  });

  test('keeps all three marks on one run', () => {
    expect(roundTrip('A ***bold italic*** and <u>under</u> mix.')).toBe('A ***bold italic*** and <u>under</u> mix.');
  });

  test('keeps a link', () => {
    expect(roundTrip('See [the docs](https://example.com/docs) now.')).toBe(
      'See [the docs](https://example.com/docs) now.'
    );
  });

  test.each([['# Heading one'], ['## Heading two'], ['### Heading three'], ['#### Heading four']])(
    'keeps %s',
    (markdown: string) => {
      expect(roundTrip(markdown)).toBe(markdown);
    }
  );

  test('keeps a bulleted list', () => {
    expect(roundTrip('- one\n- two\n- three')).toBe('- one\n- two\n- three');
  });

  test('keeps a numbered list', () => {
    expect(roundTrip('1. one\n2. two\n3. three')).toBe('1. one\n2. two\n3. three');
  });

  test('keeps a single newline inside a paragraph', () => {
    expect(roundTrip('first line\nsecond line')).toBe('first line\nsecond line');
  });

  test('keeps several blocks together', () => {
    const markdown = '# Title\n\nA paragraph.\n\n- a\n- b\n\nAnother paragraph.';
    expect(roundTrip(markdown)).toBe(markdown);
  });

  test('keeps text that is already escaped', () => {
    const markdown = 'star \\* under \\_ bracket \\[ close \\] tick \\` slash \\\\';
    expect(roundTrip(markdown)).toBe(markdown);
  });
});

describe('markdownToSlate', () => {
  test('gives one empty paragraph for an empty string', () => {
    expect(markdownToSlate('')).toEqual([paragraph({ text: '' })]);
  });

  test('splits a marked run out of the surrounding text', () => {
    expect(markdownToSlate('Some **bold** words.')).toEqual([
      paragraph({ text: 'Some ' }, { text: 'bold', bold: true }, { text: ' words.' }),
    ]);
  });

  test('marks italic text', () => {
    expect(markdownToSlate('Some *italic* words.')).toEqual([
      paragraph({ text: 'Some ' }, { text: 'italic', italic: true }, { text: ' words.' }),
    ]);
  });

  test('reads underline out of the raw <u> tokens', () => {
    expect(markdownToSlate('Some <u>underlined</u> words.')).toEqual([
      paragraph({ text: 'Some ' }, { text: 'underlined', underline: true }, { text: ' words.' }),
    ]);
  });

  test('combines nested bold and italic on one text node', () => {
    expect(markdownToSlate('***both***')).toEqual([paragraph({ text: 'both', bold: true, italic: true })]);
  });

  test.each([
    ['# one', 'heading-one'],
    ['## two', 'heading-two'],
    ['### three', 'heading-three'],
    ['#### four', 'heading-four'],
  ])('reads %s as %s', (markdown: string, type: string) => {
    expect(markdownToSlate(markdown)[0].type).toBe(type);
  });

  test('makes a bulleted list of list items', () => {
    expect(markdownToSlate('- one\n- two')).toEqual([
      {
        type: 'bulleted-list',
        children: [
          { type: 'list-item', children: [{ text: 'one' }] },
          { type: 'list-item', children: [{ text: 'two' }] },
        ],
      },
    ]);
  });

  test('makes a numbered list of list items', () => {
    expect(markdownToSlate('1. one\n2. two')).toEqual([
      {
        type: 'numbered-list',
        children: [
          { type: 'list-item', children: [{ text: 'one' }] },
          { type: 'list-item', children: [{ text: 'two' }] },
        ],
      },
    ]);
  });

  test('marks bold inside a list item', () => {
    expect(markdownToSlate('- plain **bold** item')).toEqual([
      {
        type: 'bulleted-list',
        children: [
          {
            type: 'list-item',
            children: [{ text: 'plain ' }, { text: 'bold', bold: true }, { text: ' item' }],
          },
        ],
      },
    ]);
  });

  test('reads a single newline inside a paragraph as a newline in the text', () => {
    expect(markdownToSlate('first line\nsecond line')).toEqual([paragraph({ text: 'first line\nsecond line' })]);
  });

  // a line break the author asked for is two spaces or a backslash, and a bare newline is neither
  test.each([
    ['two trailing spaces', 'Planted: 410 ha  \nSurvival: 92%', '  \n'],
    ['a trailing backslash', 'Planted: 410 ha\\\nSurvival: 92%', '\\\n'],
  ])('keeps a hard break written with %s as it was written', (_name, markdown, expected) => {
    expect(markdownToSlate(markdown)).toEqual([
      paragraph({ text: 'Planted: 410 ha' }, { text: expected, raw: true }, { text: 'Survival: 92%' }),
    ]);
  });

  test('keeps the backticks around inline code, which are what hold the text inside them', () => {
    expect(markdownToSlate('Use `&amp;` for an ampersand.')).toEqual([
      paragraph({ text: 'Use ' }, { text: '`&amp;`', raw: true }, { text: ' for an ampersand.' }),
    ]);
  });

  test.each([
    ['a second paragraph', '1. Inspect seedlings\n\n   Check the roots first.\n2. Record losses'],
    ['a paragraph after a nested list', '- First\n  - Second\n\n  Third'],
    ['a block the editor has no place for', '- ### Budget\n  Approved'],
  ])('keeps a whole list as it was written when an item holds %s', (_name, markdown) => {
    expect(markdownToSlate(markdown)).toEqual([{ type: 'paragraph', raw: true, children: [{ text: markdown }] }]);
  });

  // an item written empty still numbers the ones under it, so it cannot be dropped
  test('keeps an item that was written empty', () => {
    const [list] = markdownToSlate('1.\n2. Record losses');

    expect((list.children as { children: { text: string }[] }[]).map((item) => item.children[0].text)).toEqual([
      '',
      'Record losses',
    ]);
  });
});

describe('slateToMarkdown', () => {
  test('gives an empty string for no blocks', () => {
    expect(slateToMarkdown([])).toBe('');
  });

  test('separates blocks with a blank line', () => {
    expect(
      slateToMarkdown([paragraph({ text: 'one' }), paragraph({ text: 'two' }), paragraph({ text: 'three' })])
    ).toBe('one\n\ntwo\n\nthree');
  });

  test('keeps a trailing space outside the markers', () => {
    expect(slateToMarkdown([paragraph({ text: 'a ' }, { text: 'bold ', bold: true }, { text: 'tail' })])).toBe(
      'a **bold** tail'
    );
  });

  test('keeps a leading space outside the markers', () => {
    expect(slateToMarkdown([paragraph({ text: 'a' }, { text: ' bold', bold: true }, { text: ' tail' })])).toBe(
      'a **bold** tail'
    );
  });

  test('keeps spaces outside all three markers at once', () => {
    expect(slateToMarkdown([paragraph({ text: ' marked ', bold: true, italic: true, underline: true })])).toBe(
      '<u>***marked***</u>'
    );
  });

  test('leaves a whitespace-only run unmarked', () => {
    expect(slateToMarkdown([paragraph({ text: '   ', bold: true }), paragraph({ text: 'after' })])).toBe('after');
  });

  test('renumbers a numbered list from 1', () => {
    expect(
      slateToMarkdown([
        {
          type: 'numbered-list',
          children: [
            { type: 'list-item', children: [{ text: 'a' }] },
            { type: 'list-item', children: [{ text: 'b' }] },
            { type: 'list-item', children: [{ text: 'c' }] },
          ],
        },
      ])
    ).toBe('1. a\n2. b\n3. c');
  });

  test.each([
    ['*', 'star \\* here'],
    ['_', 'under \\_ here'],
    ['[', 'open \\[ here'],
    [']', 'close \\] here'],
    ['`', 'tick \\` here'],
    ['\\', 'slash \\\\ here'],
  ])('escapes a literal %s typed as text', (character: string, expected: string) => {
    const label = { '*': 'star', _: 'under', '[': 'open', ']': 'close', '`': 'tick', '\\': 'slash' }[character];
    expect(slateToMarkdown([paragraph({ text: `${label} ${character} here` })])).toBe(expected);
  });

  test('escapes a leading dash so a paragraph does not become a list', () => {
    expect(slateToMarkdown([paragraph({ text: '- not a list' })])).toBe('\\- not a list');
  });

  test('escapes a leading hash so a paragraph does not become a heading', () => {
    expect(slateToMarkdown([paragraph({ text: '# not a heading' })])).toBe('\\# not a heading');
  });

  test('moves marks inside the link text', () => {
    expect(
      slateToMarkdown([paragraph({ type: 'link', url: 'https://example.com', children: [{ text: 'go', bold: true }] })])
    ).toBe('[**go**](https://example.com)');
  });
});

describe('stored text a save must keep', () => {
  test.each([
    ['a hard break written with two spaces', 'Planted: 410 ha  \nSurvival: 92%'],
    ['a hard break written with a backslash', 'Planted: 410 ha\\\nSurvival: 92%'],
    ['inline code, backticks and all', 'Use `&amp;` for an ampersand.'],
    ['a list whose item holds a heading', '- ### Budget\n  Approved'],
    [
      'a list whose item holds a second paragraph',
      '1. Inspect seedlings\n\n   Check the roots first.\n2. Record losses',
    ],
    ['a list whose item holds a paragraph after a nested list', '- First\n  - Second\n\n  Third'],
    ['a list with an item written empty', '1.\n2. Record losses'],
  ])('leaves %s exactly as it was', (_name, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  // the nesting goes, since the editor has one level of list, but nothing may change places
  test('brings the items of a nested list up into the list around them', () => {
    expect(roundTrip('- outer\n  - inner')).toBe('- outer\n- inner');
  });
});

describe('a list item holding something that would read as Markdown', () => {
  const list = (type: 'bulleted-list' | 'numbered-list', ...items: string[]): RichTextBlock => ({
    type,
    children: items.map((text) => ({ type: 'list-item', children: [{ text }] })),
  });

  // "- 2026. Budget" is a bullet holding a list of its own, and the year is its marker, not words
  test.each([
    ['a year and a full stop', 'bulleted-list' as const, '2026. Budget', '- 2026\\. Budget'],
    ['a year in a numbered list', 'numbered-list' as const, '2026. Budget', '1. 2026\\. Budget'],
    ['a hyphen', 'bulleted-list' as const, '- already a bullet', '- \\- already a bullet'],
    ['a heading marker', 'bulleted-list' as const, '# Budget', '- \\# Budget'],
  ])('keeps %s as the words it is', (_name, type, text, expected) => {
    const stored = slateToMarkdown([list(type, text)]);

    expect(stored).toBe(expected);
    expect(blockText(markdownToSlate(stored))).toEqual([text]);
    expect(slateToMarkdown(markdownToSlate(stored))).toBe(stored);
  });

  test('leaves an item with nothing of the sort in it alone', () => {
    expect(slateToMarkdown([list('bulleted-list', 'Planted 410 ha', 'Hired two rangers')])).toBe(
      '- Planted 410 ha\n- Hired two rangers'
    );
  });
});

describe('text that would read as Markdown', () => {
  const serialize = (text: string) => slateToMarkdown([{ type: 'paragraph', children: [{ text }] }]);

  test.each([
    ['an ordered list', '1. not a list', '1\\. not a list'],
    ['a bulleted list', '- not a bullet', '\\- not a bullet'],
    ['a heading', '# not a heading', '\\# not a heading'],
    ['a blockquote', '> not a quote', '\\> not a quote'],
  ])('escapes a paragraph that would read as %s', (_name, text, expected) => {
    expect(serialize(text)).toBe(expected);
    // the escape has to survive a save of its own, or a backslash piles up on every one
    expect(roundTrip(expected)).toBe(expected);
  });
});

describe('deliberately lossy round trips', () => {
  test('normalizes a literal < to an escaped \\< so author text cannot become raw HTML', () => {
    expect(roundTrip('a < b and 3 > 2')).toBe('a \\< b and 3 \\> 2');
  });

  test('normalizes a typed HTML tag to escaped text rather than letting it through', () => {
    expect(roundTrip('a <span>span</span> b')).toBe('a \\<span\\>span\\</span\\> b');
  });

  test('collapses a level five heading to heading-four', () => {
    expect(markdownToSlate('##### Heading five')[0].type).toBe('heading-four');
    expect(roundTrip('##### Heading five')).toBe('#### Heading five');
  });

  test('collapses a level six heading to heading-four', () => {
    expect(markdownToSlate('###### Heading six')[0].type).toBe('heading-four');
    expect(roundTrip('###### Heading six')).toBe('#### Heading six');
  });

  test('normalizes a numbered list that does not start at 1', () => {
    expect(roundTrip('3. one\n4. two')).toBe('1. one\n2. two');
  });

  test('normalizes markers outside a link to markers inside it', () => {
    expect(roundTrip('**[linked](https://example.com)**')).toBe('[**linked**](https://example.com)');
  });

  test('normalizes literal markdown specials to their escaped form', () => {
    expect(roundTrip('star * under _ bracket [ close ] tick ` slash \\')).toBe(
      'star \\* under \\_ bracket \\[ close \\] tick \\` slash \\\\'
    );
  });

  test('normalizes a link title away', () => {
    expect(roundTrip('[x](https://example.com "title")')).toBe('[x](https://example.com)');
  });

  test('normalizes a bare URL to an explicit link', () => {
    expect(roundTrip('visit https://example.com now')).toBe('visit [https://example.com](https://example.com) now');
  });

  test('normalizes a run of blank lines to one blank line', () => {
    expect(roundTrip('one\n\n\n\ntwo')).toBe('one\n\ntwo');
  });
});

describe('content the editor has no block for', () => {
  test.each([
    ['a table', '| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['a blockquote', '> quoted text'],
    ['a fenced code block', '```js\nconst x = 1;\n```'],
    ['an image', '![alt text](https://example.com/i.png)'],
    ['a horizontal rule', 'a\n\n---\n\nb'],
  ])('keeps %s as it was written', (_name, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  test('keeps the text of a table in a block of its own', () => {
    const table = '| a | b |\n| --- | --- |\n| 1 | 2 |';
    expect(markdownToSlate(table)).toEqual([{ type: 'paragraph', raw: true, children: [{ text: table }] }]);
  });

  // stored markup is the one thing that doesn't come back as it was: it is text, and stays text
  test('turns a stored HTML tag into the text of the tag', () => {
    expect(roundTrip('<div onclick="alert(1)">hi</div>')).toBe('\\<div onclick="alert(1)"\\>hi\\</div\\>');
  });
});

describe('stability across repeated saves', () => {
  test.each([
    ['a < b'],
    ['> quoted text'],
    ['##### Heading five'],
    ['star * under _ bracket [ close ] tick ` slash \\'],
    ['**[linked](https://example.com)**'],
    ['| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['# Title\n\nA paragraph.\n\n- a\n- b\n\nAnother paragraph.'],
  ])('a second pass over %j changes nothing more', (markdown: string) => {
    const once = roundTrip(markdown);
    expect(roundTrip(once)).toBe(once);
  });
});

describe('emphasis Markdown cannot write with its own markers', () => {
  const bolded = (before: string, body: string, after: string) =>
    slateToMarkdown([{ type: 'paragraph', children: [{ text: before }, { text: body, bold: true }, { text: after }] }]);

  // rev**(draft)**2 is three literal asterisks and a word, not a bold one
  test('writes a tag where the markers would be read as text', async () => {
    const saved = bolded('rev', '(draft)', '2');

    expect(saved).toBe('rev<strong>(draft)</strong>2');
    expect(await marked.parse(saved)).toContain('<strong>(draft)</strong>');
  });

  test.each([
    ['a run with space around it', 'A ', 'bold', ' word', 'A **bold** word'],
    ['a run inside a word', 're', 'al', 'ly', 're**al**ly'],
  ])('keeps the markers for %s', (_name, before, body, after, expected) => {
    expect(bolded(before, body, after)).toBe(expected);
  });

  test('comes back the same way it went out', () => {
    expect(roundTrip('rev<strong>(draft)</strong>2')).toBe('rev<strong>(draft)</strong>2');
  });

  // text already stored as tags is something an author can edit, not something to read as text
  test.each([
    ['bold', 'A <strong>bold</strong> word', 'A **bold** word'],
    ['italic', 'A <em>soft</em> word', 'A *soft* word'],
    ['underline', 'A <u>marked</u> word', 'A <u>marked</u> word'],
  ])('reads a stored %s tag as the mark it is', (_name, stored, expected) => {
    expect(roundTrip(stored)).toBe(expected);
  });

  // *the markers would run together* into one longer marker that opens nothing
  test.each([
    ['a mark carrying on past the end of another', '**<em>Budget**: update</em>', '***Budget***<em>: update</em>', ': update'],
    ['two runs whose markers would touch', '**bold***italic*', '**bold**<em>italic</em>', 'italic'],
  ])('writes a tag for %s', async (_name, stored, expected, italicized) => {
    const saved = roundTrip(stored);

    expect(saved).toBe(expected);
    expect(await marked.parse(saved)).toContain(`<em>${italicized}</em>`);
    expect(roundTrip(saved)).toBe(saved);
  });

  // the tag closes the mark it opened, not the emphasis that was already running
  test.each([
    ['markers around it', '**first <b>second</b> third**', '**first second third**'],
    ['markers around it, in italic', '*soft <i>inner</i> rest*', '*soft inner rest*'],
    ['a tag around it saying the same thing', '<b>one <strong>two</strong> three</b>', '**one two three**'],
  ])('keeps the mark on the text after a tag with %s', (_name, stored, expected) => {
    expect(roundTrip(stored)).toBe(expected);
  });

  test.each([
    ['names no mark', 'A <constructor>word</constructor> here.', 'A \\<constructor\\>word\\</constructor\\> here.'],
    ['carries attributes', 'A <em title="note">word</em> here.', 'A \\<em title="note"\\>word\\</em\\> here.'],
  ])('keeps a tag that %s as text, closing tag and all', (_name, stored, expected) => {
    expect(roundTrip(stored)).toBe(expected);
  });

  // the tag opens before the emphasis and closes inside it, so neither one contains the other
  test('closes a tag that ends inside emphasis it started outside', () => {
    expect(markdownToSlate('A <u>before *inside</u> after* tail.')).toEqual([
      paragraph(
        { text: 'A ' },
        { text: 'before ', underline: true },
        { text: 'inside', italic: true, underline: true },
        { text: ' after', italic: true },
        { text: ' tail.' }
      ),
    ]);
    expect(roundTrip('A <u>before *inside</u> after* tail.')).toBe(
      'A <u>before</u> <u>*inside*</u> *after* tail.'
    );
  });
});

describe('text a save used to change', () => {
  test.each([
    ['the indentation of a code block', '    const x = 1;'],
    ['the blank lines inside a fence', '```\na\n\n\nb\n```'],
    ['a link whose address holds spaces', '[label](<https://example.com/a b>)'],
    ['a block marker on the second line of a paragraph', 'first line\n\\# literal'],
    ['an escaped asterisk inside bold text', '**2\\*3**'],
    ['a hash at the end of a heading', '# Chapter \\#'],
    ['two numbered lists written one after the other', '1. Planting\n2. Watering\n\n1) Review\n2) Sign'],
    ['the state of a task list', '- [x] Complete\n- [ ] Pending'],
    ['a code span carrying on over a line that starts with an option', 'Run `deploy\n--dry-run` now.'],
    ['a paragraph line that would otherwise read as a heading', 'first line\n\\# literal'],
    ['a paragraph line that would otherwise read as a list', 'first line\n\\- item'],
  ])('leaves %s alone', (_name, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  // what matters is what the reader sees, which is the rendered text rather than the Markdown
  test.each([
    ['bold text holding an asterisk', '**2\\*3**'],
    ['a heading ending in a hash', '# Chapter \\#'],
    ['a link whose address holds spaces', 'See [label](<https://example.com/a b>).'],
    ['a code span carrying on over two lines', 'Run `deploy\n--dry-run` now.'],
  ])('renders %s the same after a save as before one', async (_name, markdown) => {
    expect(await marked.parse(roundTrip(markdown))).toBe(await marked.parse(markdown));
  });

  test("keeps a link whose label carries on over a line that starts with a marker", async () => {
    const markdown = '[See\n\\# results](https://example.com)';

    expect(roundTrip(markdown)).toBe(markdown);
    // the marker would otherwise split the label, taking the link with it
    expect(await marked.parse(roundTrip(markdown))).toBe(await marked.parse(markdown));
  });

  test('keeps a literal marker written after indentation from starting a list', async () => {
    const markdown = 'Intro <u>marked\n </u>\\- item';
    const saved = roundTrip(markdown);

    expect(await marked.parse(saved)).toContain('- item');
    expect(await marked.parse(saved)).not.toContain('<ul>');
    expect(roundTrip(saved)).toBe(saved);
  });

  test('gives two adjacent bulleted lists markers of their own', () => {
    expect(roundTrip('- Planting\n- Watering\n\n* Review\n* Sign')).toBe('- Planting\n- Watering\n\n* Review\n* Sign');
  });
});

describe('markdownToPlainText', () => {
  test.each([
    ['emphasis', 'Planted **410** hectares.', 'Planted 410 hectares.'],
    ['a stored tag', 'A <u>note</u> with *emphasis*.', 'A note with emphasis.'],
    ['a heading marker', '# A good quarter\n\nPlanted it.', 'A good quarter\n\nPlanted it.'],
    ['strikethrough', 'A ~~struck~~ word.', 'A struck word.'],
    ['a quote marker', '> quoted text', 'quoted text'],
    ['a code fence', '```js\nconst x = 1;\n```', 'const x = 1;'],
    ['the bars of a table', '| a | b |\n| --- | --- |\n| 1 | 2 |', 'a\tb\n1\t2'],
  ])('drops %s, which a spreadsheet has no use for', (_name, markdown, expected) => {
    expect(markdownToPlainText(markdown)).toBe(expected);
  });

  // nobody can click a cell, so a link has to say where it goes
  test.each([
    ['one written in place', 'See [the plan](https://example.com/plan).', 'See the plan (https://example.com/plan).'],
    ['one written as a reference', 'See [the plan][p].\n\n[p]: https://example.com/plan', 'See the plan (https://example.com/plan).'],
  ])('spells out %s', (_name, markdown, expected) => {
    expect(markdownToPlainText(markdown)).toBe(expected);
  });

  // a cell opening with a hyphen is a formula to a spreadsheet, which a bulleted list is not
  test('writes a bullet a spreadsheet reads as text', () => {
    expect(markdownToPlainText('- First round closed\n- Second opens in May')).toBe(
      '\u2022 First round closed\n\u2022 Second opens in May'
    );
  });

  test('keeps a list the shape it was written in', () => {
    expect(markdownToPlainText('- one\n- two\n  - nested\n- three')).toBe(
      '\u2022 one\n\u2022 two\n  \u2022 nested\n\u2022 three'
    );
  });

  test('counts a numbered list from the number it starts at', () => {
    expect(markdownToPlainText('3. three\n4. four')).toBe('3. three\n4. four');
  });

  test('says which of a list of things to do are done', () => {
    expect(markdownToPlainText('- [x] opened\n- [ ] planted')).toBe('\u2022 [x] opened\n\u2022 [ ] planted');
  });

  // the space that stands for an empty cell, or opens a line of code, is part of what it says
  test.each([
    ['an empty cell at the start of a table', '|  | B |\n| --- | --- |\n| 1 | 2 |', '\tB\n1\t2'],
    ['an empty cell at the end of a table', '| a | b |\n| --- | --- |\n| 1 |  |', 'a\tb\n1\t'],
    ['the indentation a snippet opens with', '```\n  two\n    four\n```', '  two\n    four'],
  ])('keeps %s', (_name, markdown, expected) => {
    expect(markdownToPlainText(markdown)).toBe(expected);
  });

  // the space inside the backticks is part of the code, not space around the line it ends
  test('keeps the spaces a code span ends with', () => {
    expect(markdownToPlainText('- Use `key   `\n- Next')).toBe('\u2022 Use key   \n\u2022 Next');
  });

  test('keeps a line that is a code span of nothing but spaces', () => {
    expect(markdownToPlainText('Before\n\n`   `\n\nAfter')).toBe('Before\n\n   \n\nAfter');
  });

  test('leaves no blank lines around the text itself', () => {
    expect(markdownToPlainText('\n\n  Planted 410 ha.  \n\n')).toBe('Planted 410 ha.');
  });

  // a spreadsheet shows no pictures, so an image says where it is as well as what it shows
  test.each([
    ['one with words of its own', '![A nursery](https://example.com/n.jpg)', 'A nursery (https://example.com/n.jpg)'],
    ['one with none', '![](https://example.com/n.jpg)', 'https://example.com/n.jpg'],
  ])('says where an image is, for %s', (_name, markdown, expected) => {
    expect(markdownToPlainText(markdown)).toBe(expected);
  });

  test('has nothing to say about nothing at all', () => {
    expect(markdownToPlainText('')).toBe('');
  });
});

describe('markdownLinks', () => {
  test.each([
    ['one written in place', 'See [the plan](https://example.com/plan).'],
    ['one written by name', 'See [the plan][p].\n\n[p]: https://example.com/plan'],
    ['one inside a quote, which the editor keeps as written', '> See [the plan][p]\n>\n> [p]: https://example.com/plan'],
    ['one inside a table', '| a | [the plan](https://example.com/plan) |\n| --- | --- |\n| 1 | 2 |'],
    ['one inside a list', '- [the plan](https://example.com/plan)'],
  ])('finds %s', (_name, markdown) => {
    expect(markdownLinks(markdown)).toEqual(['https://example.com/plan']);
  });

  test('finds the links in the order they are written', () => {
    expect(markdownLinks('[a](https://example.com/a) then [b](https://example.com/b)')).toEqual([
      'https://example.com/a',
      'https://example.com/b',
    ]);
  });

  test('finds nothing in text that links nowhere', () => {
    expect(markdownLinks('Planted 410 hectares.')).toEqual([]);
  });
});
