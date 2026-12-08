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

  describe('the address it is given', () => {
    const applyAddress = async (address: string) => {
      const changes: string[] = [];
      const user = userEvent.setup();

      render(<RichTextEditor id='highlights' onChange={(markdown) => changes.push(markdown)} value='Some text' />);
      await user.click(screen.getByRole('button', { name: strings.LINK }));

      const dialog = screen.getByRole('dialog');
      const [url, text] = within(dialog).getAllByRole('textbox');

      await user.type(url, address);
      await user.type(text, 'the docs');
      await user.click(within(dialog).getByRole('button', { name: strings.APPLY }));

      return changes[changes.length - 1] ?? '';
    };

    test.each([
      ['takes an address with no scheme for a web address', 'example.com/docs', 'https://example.com/docs'],
      ['reads a port as a port rather than a scheme', 'example.com:8080/docs', 'https://example.com:8080/docs'],
      ['does the same for a host with no dots', 'localhost:3000', 'https://localhost:3000'],
      ['leaves a place in this page alone', '#summary', '#summary'],
      ['leaves a path alone', '/reports/3', '/reports/3'],
      ['leaves an address that names its scheme alone', 'mailto:someone@example.com', 'mailto:someone@example.com'],
    ])('%s', async (_name, typed, expected) => {
      expect(await applyAddress(typed)).toContain(`(${expected})`);
    });
  });
});
