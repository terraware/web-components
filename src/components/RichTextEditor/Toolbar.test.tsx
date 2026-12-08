import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RichTextEditor from '.';
import { strings } from '../../strings/strings-en';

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
