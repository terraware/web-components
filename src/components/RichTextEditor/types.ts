import { BaseEditor, Descendant } from 'slate';
import { ReactEditor } from 'slate-react';

/**
 * The nodes this editor works in. Slate takes one set of node types for a whole application, so
 * they are described here rather than declared to Slate itself: an application using this editor
 * keeps its own node types, and its other editors go on working.
 */
export const HEADING_TYPES = ['heading-one', 'heading-two', 'heading-three', 'heading-four'] as const;

export type HeadingType = (typeof HEADING_TYPES)[number];

export type RichTextBlockType = 'paragraph' | HeadingType | 'bulleted-list' | 'numbered-list' | 'list-item';

export type RichTextMark = 'bold' | 'italic' | 'underline';

export type RichTextText = {
  text: string;
  /** Set on text holding Markdown the editor has no node for, which is stored as it came. */
  raw?: boolean;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export type RichTextLink = {
  type: 'link';
  url: string;
  children: RichTextText[];
};

export type RichTextBlock = {
  type: RichTextBlockType;
  /** Set on a block holding Markdown the editor has no block for, which is stored as it came. */
  raw?: boolean;
  children: (RichTextText | RichTextLink | RichTextBlock)[];
};

export type RichTextElement = RichTextBlock | RichTextLink;

export type RichTextEditorType = BaseEditor & ReactEditor;

/** The nodes as Slate takes them, which are its own types until an application narrows them. */
export const asSlateNodes = (blocks: RichTextBlock[]): Descendant[] => blocks;

export const asRichTextBlocks = (nodes: Descendant[]): RichTextBlock[] => nodes as unknown as RichTextBlock[];

export const isRichTextLink = (node: unknown): node is RichTextLink =>
  typeof node === 'object' && node !== null && (node as RichTextLink).type === 'link';

export const isHeading = (type: RichTextBlockType): type is HeadingType =>
  (HEADING_TYPES as readonly string[]).includes(type);

export const headingDepth = (type: HeadingType): number => HEADING_TYPES.indexOf(type) + 1;

export const headingOfDepth = (depth: number): HeadingType | undefined => HEADING_TYPES[depth - 1];
