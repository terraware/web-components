import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RichTextEditor from '.';
import { strings } from '../../strings/strings-en';
import * as commands from './commands';

const renderEditor = (value = 'Some text') =>
  render(<RichTextEditor id='highlights' onChange={() => undefined} value={value} />);

describe('RichTextEditor toolbar', () => {
  it('offers every formatting control the report fields support', () => {
    renderEditor();

    [strings.BOLD, strings.ITALIC, strings.UNDERLINE, strings.BULLETED_LIST, strings.NUMBERED_LIST].forEach((label) => {
      expect(screen.getByRole('button', { name: label })).toBeVisible();
    });
  });

  it('shows the style of the block the cursor is in, starting at normal text', () => {
    renderEditor();

    expect(screen.getByRole('combobox', { name: strings.TEXT_STYLE })).toHaveTextContent(strings.NORMAL_TEXT);
  });

  it('offers normal text and four heading levels, reachable from the keyboard', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.tab();
    await user.keyboard('{Enter}');

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      strings.NORMAL_TEXT,
      strings.HEADING_1,
      strings.HEADING_2,
      strings.HEADING_3,
      strings.HEADING_4,
    ]);
  });

  it('leaves the formatting controls out of a field that cannot be edited', () => {
    render(<RichTextEditor disabled id='highlights' onChange={() => undefined} value='Some text' />);

    expect(screen.queryByRole('button', { name: strings.BOLD })).not.toBeInTheDocument();
  });
});

// The style on display summarises the selection rather than promising every block has it, so
// choosing the one already shown has to reach the command. A selection cannot be made in jsdom,
// which is where the command would show its work, so this checks that it is asked at all.
describe('choosing the style already on display', () => {
  it('still asks for that style', async () => {
    const setBlockType = rstest.spyOn(commands, 'setBlockType').mockImplementation(() => undefined);
    const user = userEvent.setup();

    render(<RichTextEditor id='highlights' onChange={() => undefined} value={'- First item'} />);

    await user.click(screen.getByRole('combobox', { name: strings.TEXT_STYLE }));
    await user.click(screen.getByRole('option', { name: strings.NORMAL_TEXT }));

    expect(setBlockType).toHaveBeenCalledWith(expect.anything(), 'paragraph');

    setBlockType.mockRestore();
  });
});
