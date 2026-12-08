import React from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RichTextEditor from '.';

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
