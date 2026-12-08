import React from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Descendant, Editor, Transforms, createEditor } from 'slate';
import { HistoryEditor, withHistory } from 'slate-history';
import { withReact } from 'slate-react';

import RichTextEditor from '.';
import { withLinks } from './commands';
import { markdownToSlate, slateToMarkdown } from './markdown';
import { RichTextBlock } from './types';

const noop = () => undefined;

describe('RichTextEditor', () => {
  it('shows stored text as the blocks it describes', () => {
    render(<RichTextEditor id='highlights' onChange={noop} value={'# A heading\n\n- first\n- second'} />);

    expect(screen.getByRole('heading', { name: 'A heading' })).toBeVisible();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['first', 'second']);
  });

  it('shows the marks a run of text carries', () => {
    const { container } = render(
      <RichTextEditor id='highlights' onChange={noop} value={'Plain **bold** and <u>underlined</u>'} />
    );

    expect(container.querySelector('strong')?.textContent).toBe('bold');
    expect(container.querySelector('u')?.textContent).toBe('underlined');
  });

  // Slate owns the document once it has it, so text arriving from outside has to replace it
  it('shows text that arrives after the first render', async () => {
    const { rerender } = render(<RichTextEditor id='highlights' onChange={noop} value='First report' />);

    expect(screen.getByText('First report')).toBeVisible();

    rerender(<RichTextEditor id='highlights' onChange={noop} value='Another report' />);

    // Slate applies a change on its own schedule rather than during the render that asked for it
    await waitFor(() => expect(screen.getByText('Another report')).toBeVisible());
    expect(screen.queryByText('First report')).not.toBeInTheDocument();
  });

  // a caller handing in text is not an edit by the author, and must not read as one
  it('says nothing when the text it is given changes', async () => {
    const changes: string[] = [];
    const { rerender } = render(
      <RichTextEditor id='highlights' onChange={(markdown) => changes.push(markdown)} value='First report' />
    );

    rerender(
      <RichTextEditor id='highlights' onChange={(markdown) => changes.push(markdown)} value={'##### Deep heading'} />
    );

    await waitFor(() => expect(screen.getByText('Deep heading')).toBeVisible());
    expect(changes).toEqual([]);
  });
});

// Typing cannot be driven in jsdom, so this mirrors what the component does to the editor when the
// text it is given changes: it is the pair of guards around that swap which has to hold.
describe('what the editor does to its history when the text is replaced', () => {
  const load = (markdown: string) => {
    const editor = withHistory(withLinks(withReact(createEditor())));

    editor.children = markdownToSlate(markdown) as Descendant[];
    editor.selection = null;

    return editor;
  };

  const replaceWith = (editor: ReturnType<typeof load>, markdown: string, clearHistory: boolean) => {
    if (clearHistory) {
      editor.history = { redos: [], undos: [] };
    }

    HistoryEditor.withoutSaving(editor, () => {
      Transforms.deselect(editor);

      const replaced = editor.children.length;
      Transforms.insertNodes(editor, markdownToSlate(markdown) as Descendant[], { at: [replaced] });

      for (let index = replaced - 1; index >= 0; index -= 1) {
        Transforms.removeNodes(editor, { at: [index] });
      }
    });
  };

  const deleteFirstParagraph = (editor: ReturnType<typeof load>) => {
    Transforms.select(editor, { anchor: { path: [0, 0], offset: 0 }, focus: { path: [1, 0], offset: 0 } });
    Editor.deleteFragment(editor);
  };

  it('leaves the text it was given alone when the author undoes', () => {
    const editor = load('old one\n\nold two\n\nold three');

    deleteFirstParagraph(editor);
    replaceWith(editor, 'new one\n\nnew two', true);
    editor.undo();

    expect(slateToMarkdown(editor.children as RichTextBlock[])).toBe('new one\n\nnew two');
  });

  // without clearing them, undo puts a paragraph of the old text back into the new
  it('would otherwise mix the old text into the new one', () => {
    const editor = load('old one\n\nold two\n\nold three');

    deleteFirstParagraph(editor);
    replaceWith(editor, 'new one\n\nnew two', false);
    editor.undo();

    expect(slateToMarkdown(editor.children as RichTextBlock[])).toContain('old one');
  });
});
