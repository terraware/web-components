import React from 'react';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RichTextEditor from '.';
import { strings } from '../../strings/strings-en';

const openLinkDialog = async (value = 'Some text') => {
  const user = userEvent.setup();
  render(<RichTextEditor id='highlights' onChange={() => undefined} value={value} />);
  await user.click(screen.getByRole('button', { name: strings.LINK }));
  return { user };
};

describe('RichTextEditor link dialog', () => {
  it('asks for an address, and for the words to show when nothing is selected', async () => {
    await openLinkDialog();

    const dialog = screen.getByRole('dialog');

    expect(within(dialog).getByText(strings.URL)).toBeVisible();
    expect(within(dialog).getByText(strings.LINK_TEXT)).toBeVisible();
  });

  it('will not apply an empty address', async () => {
    const { user } = await openLinkDialog();

    await user.click(screen.getByRole('button', { name: strings.APPLY }));

    expect(screen.getByText(strings.REQUIRED_FIELD)).toBeVisible();
    expect(screen.getByRole('dialog')).toBeVisible();
  });

  it('closes without touching the text when the dialog is cancelled', async () => {
    const { user } = await openLinkDialog();

    await user.click(screen.getByRole('button', { name: strings.CANCEL }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a link in the text as a link', () => {
    render(<RichTextEditor id='highlights' onChange={() => undefined} value='See [the docs](https://example.com)' />);

    expect(screen.getByRole('link', { name: 'the docs' })).toHaveAttribute('href', 'https://example.com');
  });
});
