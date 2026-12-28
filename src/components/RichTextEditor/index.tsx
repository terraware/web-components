import React, { type JSX, useCallback, useEffect, useRef, useState } from 'react';

import { Box, useTheme } from '@mui/material';
import { isHotkey } from 'is-hotkey';
import { Descendant, Editor, Transforms, createEditor } from 'slate';
import { HistoryEditor, withHistory } from 'slate-history';
import { Editable, type RenderElementProps, type RenderLeafProps, Slate, withReact } from 'slate-react';

import Toolbar from './Toolbar';
import { toggleMark, withLinks } from './commands';
import { markdownToSlate, slateToMarkdown } from './markdown';
import {
  type RichTextBlock,
  type RichTextMark,
  type RichTextText,
  headingDepth,
  isHeading,
  isRichTextLink,
} from './types';

const SHORTCUTS: Record<string, RichTextMark> = {
  'mod+b': 'bold',
  'mod+i': 'italic',
  'mod+u': 'underline',
};

export type RichTextEditorProps = {
  id: string;
  value: string;
  onChange: (markdown: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

const Element = ({ attributes, children, element }: RenderElementProps): JSX.Element => {
  if (isRichTextLink(element)) {
    return (
      <a {...attributes} href={element.url}>
        {children}
      </a>
    );
  }

  const block = element as RichTextBlock;

  if (isHeading(block.type)) {
    return React.createElement(`h${headingDepth(block.type)}`, attributes, children);
  }

  switch (block.type) {
    case 'bulleted-list':
      return <ul {...attributes}>{children}</ul>;
    case 'numbered-list':
      return <ol {...attributes}>{children}</ol>;
    case 'list-item':
      return <li {...attributes}>{children}</li>;
    default:
      return <p {...attributes}>{children}</p>;
  }
};

const Leaf = ({ attributes, children, leaf }: RenderLeafProps): JSX.Element => {
  const marks = leaf as RichTextText;
  let content = children;

  if (marks.bold) {
    content = <strong>{content}</strong>;
  }
  if (marks.italic) {
    content = <em>{content}</em>;
  }
  if (marks.underline) {
    content = <u>{content}</u>;
  }

  return <span {...attributes}>{content}</span>;
};

/**
 * Writes one of a report's narrative fields. The text is stored as Markdown, which is what the
 * rest of the product reads, so an author can format it without having to write any.
 */
const RichTextEditor = ({ id, value, onChange, disabled, placeholder }: RichTextEditorProps): JSX.Element => {
  const theme = useTheme();
  // Slate keeps the document inside the editor, so both of these are read once and then owned by it
  const [editor] = useState(() => withHistory(withLinks(withReact(createEditor()))));
  const [initialValue] = useState<Descendant[]>(() => markdownToSlate(value));

  // What the editor last handed back. Anything else arriving in `value` came from outside it — a
  // different report, or a save that was undone — and replaces what is on screen.
  const emitted = useRef(value);
  const replacing = useRef(false);

  useEffect(() => {
    if (value === emitted.current) {
      return;
    }

    emitted.current = value;
    replacing.current = true;

    // Text from outside is not something the author did, so it is neither announced as an edit of
    // theirs nor left on the undo stack for them to walk back into. What they did to the text that
    // came before goes with it: undoing into a document that is no longer here would mix the two.
    editor.history = { redos: [], undos: [] };
    HistoryEditor.withoutSaving(editor, () => {
      Editor.withoutNormalizing(editor, () => {
        // the cursor belongs to text that is about to go, so it is given up first
        Transforms.deselect(editor);

        const replaced = editor.children.length;
        Transforms.insertNodes(editor, markdownToSlate(value) as Descendant[], { at: [replaced] });

        for (let index = replaced - 1; index >= 0; index -= 1) {
          Transforms.removeNodes(editor, { at: [index] });
        }
      });
    });
  }, [editor, value]);

  const handleChange = useCallback(
    (nodes: Descendant[]) => {
      // moving the cursor is a change to Slate, but not one the caller needs to hear about
      if (!editor.operations.some((operation) => operation.type !== 'set_selection')) {
        return;
      }

      // Slate reports a change after the fact, so text the caller handed in arrives here as though
      // the author had typed it. The replacement answers for itself, once.
      if (replacing.current) {
        replacing.current = false;

        return;
      }

      const markdown = slateToMarkdown(nodes as RichTextBlock[]);
      emitted.current = markdown;
      onChange(markdown);
    },
    [editor, onChange]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      Object.entries(SHORTCUTS).forEach(([hotkey, mark]) => {
        if (isHotkey(hotkey, event.nativeEvent)) {
          event.preventDefault();
          toggleMark(editor, mark);
        }
      });
    },
    [editor]
  );

  return (
    <Slate editor={editor} initialValue={initialValue} onChange={handleChange}>
      <Box
        sx={{
          border: `1px solid ${theme.palette.TwClrBrdrSecondary}`,
          borderRadius: theme.spacing(1),
          '&:focus-within': { borderColor: theme.palette.TwClrBrdrHover },
        }}
      >
        {!disabled && <Toolbar />}

        <Box
          sx={{
            padding: theme.spacing(1, 2),
            '& h1, & h2, & h3, & h4': { margin: theme.spacing(1, 0) },
          }}
        >
          <Editable
            data-testid={id}
            id={id}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            readOnly={disabled}
            renderElement={Element}
            renderLeaf={Leaf}
            style={{ minHeight: '120px', outline: 'none' }}
          />
        </Box>
      </Box>
    </Slate>
  );
};

export default RichTextEditor;
