import { type Token, type Tokens, marked } from 'marked';

import {
  type RichTextBlock,
  type RichTextLink,
  type RichTextMark,
  type RichTextText,
  headingDepth,
  headingOfDepth,
  isHeading,
  isRichTextLink,
} from './types';

type Marks = Omit<RichTextText, 'text'>;

/** The tags this editor writes when Markdown's own markers would not be read as emphasis. */
const TAG_MARKS = new Map<string, RichTextMark>([
  ['b', 'bold'],
  ['em', 'italic'],
  ['i', 'italic'],
  ['strong', 'bold'],
  ['u', 'underline'],
]);

const OPEN_TAG = /^<([a-z]+)>$/i;
const CLOSE_TAG = /^<\/([a-z]+)>$/i;

const markOfTag = (raw: string, pattern: RegExp): RichTextMark | undefined => {
  const tag = pattern.exec(raw)?.[1]?.toLowerCase();

  return tag === undefined ? undefined : TAG_MARKS.get(tag);
};

const emptyParagraph = (): RichTextBlock => ({ type: 'paragraph', children: [{ text: '' }] });

/**
 * A link sits inside a line rather than beside it, and the cursor needs a place either side of one
 * or the first thing typed at the edge of a block lands inside the link.
 */
const withTextAroundLinks = (nodes: (RichTextText | RichTextLink)[]): (RichTextText | RichTextLink)[] => {
  const spaced: (RichTextText | RichTextLink)[] = [];

  nodes.forEach((node, index) => {
    const previous = nodes[index - 1];

    if (isRichTextLink(node) && (index === 0 || isRichTextLink(previous))) {
      spaced.push({ text: '' });
    }

    spaced.push(node);
  });

  if (spaced.length > 0 && isRichTextLink(spaced[spaced.length - 1])) {
    spaced.push({ text: '' });
  }

  return spaced;
};

const textNode = (text: string, marks: Marks): RichTextText => ({ ...marks, text });

/**
 * The inline tokens of one block. Underline arrives as a pair of raw HTML tokens rather than as a
 * token of its own, since Markdown has no underline, so it is tracked across the run instead of
 * around it. A tag can open on one side of Markdown's own emphasis and close on the other, so the
 * tags still open are shared with the tokens inside that emphasis rather than starting again.
 */
const inlineNodes = (
  tokens: Token[] = [],
  marks: Marks = {},
  open: RichTextMark[] = []
): (RichTextText | RichTextLink)[] => {
  const nodes: (RichTextText | RichTextLink)[] = [];
  const activeMarks = (): Marks => open.reduce((result, mark) => ({ ...result, [mark]: true }), { ...marks });

  tokens.forEach((token) => {
    // a tag may have opened or closed inside the emphasis this run just stepped out of
    const active = activeMarks();

    switch (token.type) {
      case 'strong':
        nodes.push(...inlineNodes((token as Tokens.Strong).tokens, { ...marks, bold: true }, open));
        break;
      case 'em':
        nodes.push(...inlineNodes((token as Tokens.Em).tokens, { ...marks, italic: true }, open));
        break;
      case 'link': {
        const link = token as Tokens.Link;
        nodes.push({
          type: 'link',
          url: link.href,
          children: inlineNodes(link.tokens, marks, open).filter((node): node is RichTextText => !isRichTextLink(node)),
        });
        break;
      }
      case 'html': {
        const raw = (token as Tokens.HTML).raw;
        const opened = markOfTag(raw, OPEN_TAG);
        const closed = markOfTag(raw, CLOSE_TAG);
        const closing = closed === undefined ? -1 : open.lastIndexOf(closed);

        if (opened) {
          open.push(opened);
        } else if (closed !== undefined && closing >= 0) {
          open.splice(closing, 1);
        } else {
          // every other tag becomes the text of the tag, so stored markup can't reach the page
          nodes.push(textNode(raw, active));
        }
        break;
      }
      case 'br':
        // a hard break is two spaces or a backslash before the newline; a bare one is only a space
        nodes.push({ ...textNode((token as Tokens.Br).raw, active), raw: true });
        break;
      case 'codespan':
        // the backticks are what keep the text inside them from being read as Markdown
        nodes.push({ ...textNode((token as Tokens.Codespan).raw, active), raw: true });
        break;
      case 'text':
      case 'escape': {
        const nested = (token as Tokens.Text).tokens;
        if (nested?.length) {
          nodes.push(...inlineNodes(nested, marks, open));
        } else {
          nodes.push(textNode((token as Tokens.Text).text, active));
        }
        break;
      }
      default:
        // images and anything else the editor has no node for are carried through as written
        nodes.push({ ...textNode((token as Tokens.Generic).raw ?? '', active), raw: true });
    }
  });

  return nodes.length > 0 ? withTextAroundLinks(nodes) : [{ text: '' }];
};

/**
 * One stored list item as the items it becomes. The editor has a single level of list, so an item
 * holding a nested one gives up the nesting and the inner items join the list around them.
 */
/**
 * One stored list item as the items it becomes, in the order it was written. The editor has a
 * single level of list, so an item holding a nested one gives up the nesting and the inner items
 * take their place in the list around them.
 *
 * An item holding something the editor has no block for at all, such as a heading or a quote,
 * cannot be shown as a list item without losing it, and gives back nothing so that the whole list
 * is kept as the text it was written as.
 */
const listItemBlocks = (item: Tokens.ListItem): RichTextBlock[] | undefined => {
  const items: RichTextBlock[] = [];
  let ownText: RichTextBlock | undefined;

  for (const token of item.tokens ?? []) {
    if (token.type === 'list') {
      for (const nestedItem of (token as Tokens.List).items) {
        const nested = listItemBlocks(nestedItem);
        if (!nested) {
          return undefined;
        }
        items.push(...nested);
      }
    } else if (token.type === 'text' || token.type === 'paragraph') {
      // An item is one line here. A second paragraph of its own, or one written after a nested
      // list, would have to become an item of its own, which would renumber everything under it.
      if (ownText || items.length > 0) {
        return undefined;
      }

      ownText = { type: 'list-item', children: inlineNodes((token as Tokens.Text).tokens ?? [token]) };
      items.push(ownText);
    } else if (token.type !== 'space') {
      return undefined;
    }
  }

  // an item written empty is still an item, and the editor needs somewhere to put the cursor
  return items.length > 0 ? items : [{ type: 'list-item', children: [{ text: '' }] }];
};

const blockFromToken = (token: Token): RichTextBlock | RichTextBlock[] | undefined => {
  switch (token.type) {
    case 'space':
      return undefined;
    case 'heading': {
      const heading = token as Tokens.Heading;

      // Markdown goes to six levels; the editor offers four, so the deeper ones come back as four
      return {
        type: headingOfDepth(Math.min(heading.depth, 4)) ?? 'heading-four',
        children: inlineNodes(heading.tokens),
      };
    }
    case 'paragraph':
      return { type: 'paragraph', children: inlineNodes((token as Tokens.Paragraph).tokens) };
    case 'html':
      return { type: 'paragraph', children: [{ text: (token as Tokens.HTML).raw.trimEnd() }] };
    case 'list': {
      const list = token as Tokens.List;
      const items = list.items.map(listItemBlocks);

      if (items.some((item) => item === undefined)) {
        return { type: 'paragraph', raw: true, children: [{ text: list.raw.trimEnd() }] };
      }

      return {
        type: list.ordered ? 'numbered-list' : 'bulleted-list',
        children: items.flatMap((item) => item ?? []),
      };
    }
    case 'text': {
      const text = token as Tokens.Text;

      return { type: 'paragraph', children: inlineNodes(text.tokens ?? [text]) };
    }
    default:
      // Tables, quotes, code and the rest have no block here. They are carried through exactly as
      // written, so opening a report in the editor and saving it leaves them rendering as they did.
      return { type: 'paragraph', raw: true, children: [{ text: (token as Tokens.Generic).raw?.trimEnd() ?? '' }] };
  }
};

/** The stored Markdown as the blocks the editor works in. */
export const markdownToSlate = (markdown: string): RichTextBlock[] => {
  const blocks = marked
    .lexer(markdown ?? '')
    .flatMap((token) => blockFromToken(token) ?? [])
    .filter((block) => block.children.length > 0);

  return blocks.length > 0 ? blocks : [emptyParagraph()];
};

const ESCAPED = /([\\`*_[\]<>])/g;

/**
 * A destination holding spaces or brackets is only a link when it is wrapped, and what it wraps
 * has to be escaped in turn.
 */
const linkDestination = (url: string): string => (/[\s()<>]/.test(url) ? `<${url.replace(/([<>\\])/g, '\\$1')}>` : url);
const BLOCK_START = /^(\s*)(?:([#>\-+])|(\d+)([.)]))/;

/**
 * Keeps a line from reading as a list or a heading. Markdown only takes a backslash before
 * punctuation, so an ordered list's number is spared and the mark after it is escaped instead.
 */
const escapeBlockStart = (line: string): string =>
  line.replace(BLOCK_START, (_match, space: string, punctuation?: string, digits?: string, marker?: string) =>
    punctuation ? `${space}\\${punctuation}` : `${space}${digits}\\${marker}`
  );

/**
 * Every line a paragraph's own text begins, since any of them would read as a block of its own.
 * Text carried through as it was written is left alone: a backslash put inside a code span would
 * be part of what it says.
 */
const escapeTextLines = (text: string, startsLine: boolean): string =>
  text
    .split('\n')
    .map((line, index) => (index > 0 || startsLine ? escapeBlockStart(line) : line))
    .join('\n');

const escapeText = (text: string): string => text.replace(ESCAPED, '\\$1');

const WORD = /\w/;
const MARKER = /[*_]/;

/**
 * Whether Markdown would read the markers around this run as emphasis at all. It won't where the
 * run begins or ends with punctuation and the text beside it doesn't: rev**(draft)**2 is three
 * literal asterisks and a word, not a bold one.
 */
const markersWouldBeRead = (body: string, before: string, after: string): boolean =>
  !(
    // markers of its own here would join the ones just written into a longer run that says nothing
    MARKER.test(before) ||
    (WORD.test(before) && !WORD.test(body.charAt(0))) ||
    (WORD.test(after) && !WORD.test(body.charAt(body.length - 1)))
  );

/** Wraps a run of text in its markers, which Markdown won't read if they sit against a space. */
const withMarks = (text: string, node: RichTextText, before = '', after = ''): string => {
  const [, leading = '', body = '', trailing = ''] = /^([\s]*)([\S\s]*?)([\s]*)$/.exec(text) ?? [];

  if (body === '') {
    return text;
  }

  // a tag says what a marker cannot, and says the same thing
  const asMarkers = markersWouldBeRead(body, leading === '' ? before : ' ', trailing === '' ? after : ' ');

  let wrapped = body;
  if (node.italic) {
    wrapped = asMarkers ? `*${wrapped}*` : `<em>${wrapped}</em>`;
  }
  if (node.bold) {
    wrapped = asMarkers ? `**${wrapped}**` : `<strong>${wrapped}</strong>`;
  }
  if (node.underline) {
    wrapped = `<u>${wrapped}</u>`;
  }

  return `${leading}${wrapped}${trailing}`;
};

const sameMarks = (a: RichTextText, b: RichTextText): boolean =>
  !a.raw && !b.raw && !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.underline === !!b.underline;

/**
 * Runs of text that carry the same marks are written as one. Wrapping them separately would put
 * two sets of markers next to each other, which Markdown reads as neither of them.
 */
const coalesce = (nodes: (RichTextText | RichTextLink)[]): (RichTextText | RichTextLink)[] =>
  nodes.reduce<(RichTextText | RichTextLink)[]>((runs, node) => {
    const previous = runs[runs.length - 1];

    if (previous && !isRichTextLink(previous) && !isRichTextLink(node) && sameMarks(previous, node)) {
      runs[runs.length - 1] = { ...previous, text: previous.text + node.text };

      return runs;
    }

    runs.push(node);

    return runs;
  }, []);

const serializeInline = (nodes: (RichTextText | RichTextLink)[]): string => {
  const run = coalesce(nodes);

  return run.reduce((text, node, index) => {
    if (isRichTextLink(node)) {
      return `${text}[${serializeInline(node.children)}](${linkDestination(node.url)})`;
    }

    const next = run[index + 1];
    const after = next === undefined ? '' : (isRichTextLink(next) ? '[' : next.text).charAt(0);

    return text + (node.raw ? node.text : withMarks(escapeText(node.text), node, text.slice(-1), after));
  }, '');
};

/** Whether what has been added leaves the line it is on holding nothing but whitespace. */
const leavesLineBlank = (addition: string, wasBlank: boolean): boolean => {
  const lastBreak = addition.lastIndexOf('\n');

  return lastBreak === -1 ? wasBlank && /^\s*$/.test(addition) : /^\s*$/.test(addition.slice(lastBreak + 1));
};

/**
 * A run of nodes, protecting the start of every line its own text begins. Which lines those are
 * depends on what has been written before it: a line is still a line of the paragraph when all
 * that precedes it is indentation, and a line beginning after text carried through verbatim is
 * one as well. Verbatim text is left alone, since a backslash would be part of what it says.
 */
const writeNodes = (
  nodes: (RichTextText | RichTextLink)[],
  startsLine: boolean
): { lineBlank: boolean; text: string } => {
  let lineBlank = startsLine;
  let text = '';

  const run = coalesce(nodes);

  run.forEach((node, index) => {
    if (isRichTextLink(node)) {
      // the label never starts a line, since the bracket opening it is already on one
      const label = writeNodes(node.children, false);

      text += `[${label.text}](${linkDestination(node.url)})`;
      lineBlank = false;

      return;
    }

    const next = run[index + 1];
    const after = next === undefined ? '' : (isRichTextLink(next) ? '[' : next.text).charAt(0);
    const written = node.raw
      ? node.text
      : withMarks(escapeTextLines(escapeText(node.text), lineBlank), node, text.slice(-1), after);

    text += written;
    lineBlank = leavesLineBlank(written, lineBlank);
  });

  return { lineBlank, text };
};

const serializeParagraph = (nodes: (RichTextText | RichTextLink)[]): string => writeNodes(nodes, true).text;

const HEADING_CLOSE = /(^|\s)(#+)(\s*)$/;

const isSameListAs = (previous: RichTextBlock | undefined, block: RichTextBlock): boolean =>
  previous !== undefined &&
  !previous.raw &&
  !block.raw &&
  previous.type === block.type &&
  (block.type === 'bulleted-list' || block.type === 'numbered-list');

const serializeBlock = (block: RichTextBlock, afterSameList: boolean): string => {
  const children = block.children as (RichTextText | RichTextLink)[];

  if (block.raw) {
    return children.map((child) => (isRichTextLink(child) ? child.url : child.text)).join('');
  }

  if (block.type === 'bulleted-list' || block.type === 'numbered-list') {
    const items = block.children as RichTextBlock[];
    // Two lists of a kind, one after the other, read as one list however they are spaced apart.
    // The second takes the other marker Markdown offers, which is what keeps it a list of its own.
    const ordered = block.type === 'numbered-list';
    const marker = (index: number) =>
      ordered ? `${index + 1}${afterSameList ? ')' : '.'}` : afterSameList ? '*' : '-';

    return items
      .map((item, index) => {
        // the item's words start a line of their own, where a marker of theirs would open a list
        // inside this one and take the words that made it out of what the item says
        const line = writeNodes(item.children as (RichTextText | RichTextLink)[], true).text;

        // an item with nothing in it is still an item, but it isn't a line with a space on the end
        return line === '' ? marker(index) : `${marker(index)} ${line}`;
      })
      .join('\n');
  }

  if (isHeading(block.type)) {
    // a hash run at the end would close the heading and be dropped from what it says
    const text = serializeInline(children).replace(
      HEADING_CLOSE,
      (_match, before, hashes, after) => `${before}\\${hashes}${after}`
    );

    return `${'#'.repeat(headingDepth(block.type))} ${text}`;
  }

  // a line the author meant as text must not come back as a list or a heading
  return serializeParagraph(children);
};

/** The blocks the editor works in as the Markdown that gets stored. */
export const slateToMarkdown = (blocks: RichTextBlock[]): string => {
  const written = blocks.map((block, index) => ({
    raw: !!block.raw,
    // Whitespace is what a raw block is made of — the indentation of a code block, the blank lines
    // inside a fence — so only the blocks this editor wrote itself are tidied up.
    text: serializeBlock(block, isSameListAs(blocks[index - 1], block)),
  }));

  const separated = written.map(({ raw, text }) => (raw ? text : text.replace(/^\n+|\n+$/g, ''))).join('\n\n');
  const withoutLeading = written[0]?.raw ? separated : separated.replace(/^\s+/, '');

  return written[written.length - 1]?.raw ? withoutLeading : withoutLeading.replace(/\s+$/, '');
};

/** One piece of a line, and whether it says something the Markdown spells out character by character. */
type InlinePart = { literal?: boolean; text: string };

const inlineParts = (tokens: Token[] = []): InlinePart[] =>
  tokens.flatMap((token): InlinePart[] => {
    switch (token.type) {
      case 'link': {
        const link = token as Tokens.Link;
        const label = plainInline(link.tokens);

        // a spreadsheet can't be clicked, so a link has to say where it goes
        return [{ text: label === link.href ? link.href : `${label} (${link.href})` }];
      }
      case 'image': {
        const image = token as Tokens.Image;

        // a spreadsheet shows no pictures, so an image is where it is as much as what it shows
        return [{ text: image.text ? `${image.text} (${image.href})` : image.href }];
      }
      case 'codespan':
        // the spaces inside the backticks are as much a part of the code as its words
        return [{ literal: true, text: (token as Tokens.Codespan).text }];
      case 'br':
        return [{ text: '\n' }];
      case 'html':
        // the tags the editor writes for emphasis say nothing once the formatting is gone
        return (markOfTag((token as Tokens.HTML).raw, OPEN_TAG) ?? markOfTag((token as Tokens.HTML).raw, CLOSE_TAG))
          ? []
          : [{ text: (token as Tokens.HTML).raw }];
      default: {
        const nested = (token as Tokens.Generic).tokens;

        return nested?.length ? inlineParts(nested) : [{ text: (token as Tokens.Generic).text ?? '' }];
      }
    }
  });

const plainInline = (tokens: Token[] = []): string => inlineParts(tokens).reduce((line, part) => line + part.text, '');

/** A line of prose without the space around it, which stops at the first thing written literally. */
const trimmedInline = (tokens: Token[] = []): string => {
  const parts = inlineParts(tokens);

  const trimEdge = (from: number, step: number, trim: (text: string) => string) => {
    for (let index = from; index >= 0 && index < parts.length && !parts[index].literal; index += step) {
      parts[index] = { ...parts[index], text: trim(parts[index].text) };

      if (parts[index].text !== '') {
        return;
      }
    }
  };

  trimEdge(0, 1, (text) => text.replace(/^\s+/, ''));
  trimEdge(parts.length - 1, -1, (text) => text.replace(/\s+$/, ''));

  return parts.reduce((line, part) => line + part.text, '');
};

const plainList = (list: Tokens.List): string =>
  list.items
    .map((item, index) => {
      // a hyphen would make a spreadsheet read the cell as a formula, and the number is the one written
      const marker = list.ordered ? `${Number(list.start || 1) + index}.` : '\u2022';
      // a list of things to do says which of them are done
      const box = item.task ? (item.checked ? '[x] ' : '[ ] ') : '';
      const [first, ...rest] = plainBlocks(item.tokens, '\n').split('\n');

      return [`${marker} ${box}${first}`, ...rest.map((line) => `  ${line}`)].join('\n');
    })
    .join('\n');

const plainBlocks = (tokens: Token[] = [], separator = '\n\n'): string =>
  tokens
    .map((token) => {
      switch (token.type) {
        case 'space':
        case 'hr':
          return '';
        case 'list':
          return plainList(token as Tokens.List);
        case 'blockquote':
          return plainBlocks((token as Tokens.Blockquote).tokens, separator);
        case 'code':
          return (token as Tokens.Code).text;
        case 'table': {
          const table = token as Tokens.Table;

          return [table.header, ...table.rows]
            .map((row) => row.map((cell) => plainInline(cell.tokens)).join('\t'))
            .join('\n');
        }
        case 'def':
          // a link definition is only an address the text above it already spells out
          return '';
        default: {
          const nested = (token as Tokens.Generic).tokens;

          // prose is trimmed here rather than over the whole export, where the space that opens a
          // line of code or stands for an empty cell of a table would be trimmed away with it
          return nested?.length ? trimmedInline(nested) : ((token as Tokens.Generic).text ?? '').trim();
        }
      }
    })
    .filter((text) => text !== '')
    .join(separator);

const linksIn = (tokens: Token[] = []): string[] =>
  tokens.flatMap((token) => {
    const table = token.type === 'table' ? (token as Tokens.Table) : undefined;
    const cells = table ? [...table.header, ...table.rows.flat()] : [];

    return [
      ...(token.type === 'link' ? [(token as Tokens.Link).href] : []),
      ...linksIn((token as Tokens.Generic).tokens),
      ...((token as Tokens.List).items ?? []).flatMap((item) => linksIn(item.tokens)),
      ...cells.flatMap((cell) => linksIn(cell.tokens)),
    ];
  });

/**
 * Every address the text links to, in the order the links are written, including the links of
 * something the editor keeps as written, such as a quote or a table.
 */
export const markdownLinks = (markdown: string): string[] => linksIn(marked.lexer(markdown ?? ''));

/**
 * Stored report text as the plain text an export carries, since a spreadsheet has no formatting.
 * This reads the Markdown itself rather than the blocks the editor shows, so the markup of
 * something the editor keeps as written — a quote, a table, a nested list — is gone here too.
 */
export const markdownToPlainText = (markdown: string): string => plainBlocks(marked.lexer(markdown ?? ''));
