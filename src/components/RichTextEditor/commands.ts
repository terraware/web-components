import { Editor, type Path, Range, Element as SlateElement, Text, Transforms } from 'slate';

import {
  type HeadingType,
  type RichTextBlock,
  type RichTextBlockType,
  type RichTextEditorType,
  type RichTextLink,
  type RichTextMark,
  type RichTextText,
  isHeading,
  isRichTextLink,
} from './types';

const LIST_TYPES: RichTextBlockType[] = ['bulleted-list', 'numbered-list'];

const isList = (type: RichTextBlockType): boolean => LIST_TYPES.includes(type);

/**
 * A block asked for a style of its own is no longer Markdown carried through as it was written,
 * or the style would be lost the moment it was saved.
 */
const asBlockChange = (type: Partial<RichTextBlock>): Partial<SlateElement> =>
  ({ ...type, raw: null }) as unknown as Partial<SlateElement>;

/**
 * Whether a mark could live on this text. Anything carried through as it was written is saved as
 * itself — a code span or an image, and every line of a quote or a table — so a mark on it would
 * be shown and then lost on the way out. The run says so itself, or the block it is written in.
 */
const isMarkable = (editor: RichTextEditorType, node: unknown, path: Path): boolean =>
  Text.isText(node) &&
  !Array.from(Editor.levels(editor, { at: path }), ([level]) => level).some(
    (level) => (level as RichTextBlock).raw === true
  );

/** The runs of the selection a mark would be put on, in the order they are written. */
const markableTexts = (editor: RichTextEditorType): RichTextText[] =>
  Array.from(Editor.nodes(editor, { match: Text.isText }))
    .filter(([node, path]) => isMarkable(editor, node, path))
    .map(([node]) => node as RichTextText);

/** Whether the selection holds any text a mark could live on, which is when the toolbar offers one. */
export const canMark = (editor: RichTextEditorType): boolean => !!editor.selection && markableTexts(editor).length > 0;

/**
 * Whether the button shows as pressed, and which way the next press goes. A selection is read from
 * the first run a mark would be put on: the run it starts in may be one the mark would skip, which
 * says nothing about what pressing the button will do.
 */
export const isMarkActive = (editor: RichTextEditorType, mark: RichTextMark): boolean => {
  const { selection } = editor;

  if (selection && Range.isExpanded(selection)) {
    return markableTexts(editor)[0]?.[mark] === true;
  }

  // a cursor carries whatever Slate is holding for the next thing typed
  return (Editor.marks(editor) as RichTextText | null)?.[mark] === true;
};

export const toggleMark = (editor: RichTextEditorType, mark: RichTextMark): void => {
  if (!canMark(editor)) {
    return;
  }

  const active = isMarkActive(editor, mark);
  const { selection } = editor;

  // a cursor carries the mark to whatever is typed next, which is Slate's own business
  if (!selection || Range.isCollapsed(selection)) {
    if (active) {
      Editor.removeMark(editor, mark);
    } else {
      Editor.addMark(editor, mark, true);
    }

    return;
  }

  Transforms.setNodes(
    editor,
    { [mark]: active ? null : true },
    {
      match: (node, path) => isMarkable(editor, node, path),
      split: true,
    }
  );
};

/**
 * The blocks a command would act on. A selection can end at the very start of the block after it,
 * which a triple click does, and Slate's own transforms leave that block alone; reading the same
 * range keeps what a command decides and what it changes in step.
 */
const blockEntries = (editor: RichTextEditorType) =>
  Editor.nodes(editor, {
    at: editor.selection ? Editor.unhangRange(editor, editor.selection) : undefined,
    match: (node) =>
      !Editor.isEditor(node) &&
      SlateElement.isElement(node) &&
      !isRichTextLink(node) &&
      (node as RichTextBlock).type !== 'list-item',
    mode: 'lowest',
  });

/** The type of the block the cursor sits in, reading a list item as the list it belongs to. */
export const currentBlockType = (editor: RichTextEditorType): RichTextBlockType => {
  const [entry] = Editor.nodes(editor, {
    match: (node) =>
      !Editor.isEditor(node) &&
      SlateElement.isElement(node) &&
      !isRichTextLink(node) &&
      (node as RichTextBlock).type !== 'list-item',
    mode: 'lowest',
  });

  const block = entry?.[0] as RichTextBlock | undefined;

  return block?.type ?? 'paragraph';
};

export const toggleBlock = (editor: RichTextEditorType, type: RichTextBlockType): void => {
  const selected = Array.from(blockEntries(editor), ([node]) => (node as RichTextBlock).type);
  // a selection reaching past the list turns the rest into one rather than taking the bullets off
  const active = selected.length > 0 && selected.every((selectedType) => selectedType === type);
  const nextType: RichTextBlockType = active ? 'paragraph' : type;

  Transforms.unwrapNodes(editor, {
    match: (node) => !Editor.isEditor(node) && SlateElement.isElement(node) && isList((node as RichTextBlock).type),
    split: true,
  });

  if (isList(nextType)) {
    Transforms.setNodes(editor, asBlockChange({ type: 'list-item' }));
    Transforms.wrapNodes(editor, { type: nextType, children: [] } as SlateElement);
  } else {
    Transforms.setNodes(editor, asBlockChange({ type: nextType }));
  }
};

export const setBlockType = (editor: RichTextEditorType, type: 'paragraph' | HeadingType): void => {
  Transforms.unwrapNodes(editor, {
    match: (node) => !Editor.isEditor(node) && SlateElement.isElement(node) && isList((node as RichTextBlock).type),
    split: true,
  });

  // A block already of this style is being asked for nothing, and asking a quote to be the
  // paragraph it already is would end the passthrough that keeps it a quote.
  Transforms.setNodes(editor, asBlockChange({ type }), {
    match: (node) =>
      !Editor.isEditor(node) &&
      SlateElement.isElement(node) &&
      Editor.isBlock(editor, node) &&
      (node as RichTextBlock).type !== type,
  });
};

/** The style the dropdown shows: a heading when the cursor is in one, plain text otherwise. */
export const currentTextStyle = (editor: RichTextEditorType): 'paragraph' | HeadingType => {
  const type = currentBlockType(editor);

  return isHeading(type) ? type : 'paragraph';
};

export const isLinkActive = (editor: RichTextEditorType): boolean => {
  const [link] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });

  return !!link;
};

/** The link the cursor is in, for a dialog that offers to change where it points. */
export const linkAtCursor = (editor: RichTextEditorType): RichTextLink | undefined => {
  const [entry] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });

  return entry?.[0];
};

export const removeLink = (editor: RichTextEditorType): void => {
  const [link] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });

  // A cursor in a link means that link, however many runs of formatting its words are written in;
  // splitting there would leave the rest of them pointing where they did.
  if (link && (!editor.selection || Range.isCollapsed(editor.selection))) {
    Transforms.unwrapNodes(editor, { at: link[1] });

    return;
  }

  // splitting leaves whatever the selection doesn't cover pointing where it did
  Transforms.unwrapNodes(editor, { match: (node) => isRichTextLink(node), split: true });
};

/**
 * Whether anything the selection covers refuses a link. Text carried through as it was written is
 * saved as itself, which leaves a link nowhere to live, so one is refused rather than dropped on
 * the way out. Taking a link away is a different matter, and is offered either way.
 */
export const canInsertLink = (editor: RichTextEditorType): boolean =>
  !Array.from(blockEntries(editor)).some(([node]) => (node as RichTextBlock).raw === true);

export const insertLink = (editor: RichTextEditorType, url: string, text?: string): void => {
  if (!canInsertLink(editor)) {
    return;
  }

  const [existing] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });

  if (existing) {
    // A cursor sitting in a link means that link, not the gap between two of its characters, so
    // the whole of it is replaced. A selection of the author's own is left exactly as they made it.
    if (!editor.selection || Range.isCollapsed(editor.selection)) {
      Transforms.select(editor, existing[1]);
    }

    removeLink(editor);
  }

  const { selection } = editor;
  const collapsed = !selection || Range.isCollapsed(selection);
  const label = text?.trim() || url;

  if (collapsed || text !== undefined) {
    if (!collapsed) {
      // the dialog was given text of its own, which stands in for what was selected
      Transforms.delete(editor);
    }

    Transforms.insertNodes(editor, { type: 'link', url, children: [{ text: label }] } as SlateElement);

    return;
  }

  Transforms.wrapNodes(editor, { type: 'link', url, children: [] } as SlateElement, { split: true });
  Transforms.collapse(editor, { edge: 'end' });
};

/** Links sit inside a line of text rather than standing on their own as a block. */
export const withLinks = (editor: RichTextEditorType): RichTextEditorType => {
  const { isInline } = editor;

  editor.isInline = (element) => isRichTextLink(element) || isInline(element);

  return editor;
};
