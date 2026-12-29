import { useState } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import FileChooser from '.';

const first = new File(['first'], 'first.txt', { type: 'text/plain' });
const second = new File(['second'], 'second.txt', { type: 'text/plain' });
const third = new File(['third'], 'third.txt', { type: 'text/plain' });

const fileList = (files: File[]) => ({ ...files, length: files.length, item: (index: number) => files[index] ?? null });

const renderChooser = (multipleSelection = false, maxFiles?: number) => {
  const onFiles = rstest.fn();
  const onChoosingFiles = rstest.fn();
  const Example = () => {
    const [files, setFiles] = useState<File[]>([]);

    return (
      <FileChooser
        chooseFileText='Choose file'
        replaceFileText='Replace file'
        files={files}
        maxFiles={maxFiles}
        multipleSelection={multipleSelection}
        onChoosingFiles={onChoosingFiles}
        setFiles={(next) => {
          setFiles(next);
          onFiles(next);
        }}
      />
    );
  };
  const view = render(<Example />);
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;

  return { ...view, input, onFiles, onChoosingFiles };
};

test('chooses a file and replaces it with a later selection, even at the limit', async () => {
  const user = userEvent.setup();
  const { input, onFiles, onChoosingFiles } = renderChooser(false, 1);
  await user.click(screen.getByRole('button', { name: 'Choose file' }));
  expect(onChoosingFiles).toHaveBeenCalledTimes(1);
  await user.upload(input, first);
  expect(onFiles).toHaveBeenLastCalledWith([first]);
  expect(screen.getByText('first.txt')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Replace file' })).toBeEnabled();
  await user.upload(input, second);
  expect(onFiles).toHaveBeenLastCalledWith([second]);
  expect(screen.getByText('second.txt')).toBeInTheDocument();
});

test('accumulates selected and dropped files up to the maximum', async () => {
  const user = userEvent.setup();
  const { container, input, onFiles } = renderChooser(true, 2);
  await user.upload(input, first);
  expect(onFiles).toHaveBeenLastCalledWith([first]);
  fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: fileList([second, third]) } });
  expect(onFiles).toHaveBeenLastCalledWith([first, second]);
  expect(screen.getByRole('button', { name: 'Choose file' })).toBeDisabled();
  fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: fileList([third]) } });
  expect(onFiles).toHaveBeenLastCalledWith([first, second]);
});

test('replaces a single selection when files are dropped', async () => {
  const user = userEvent.setup();
  const { container, input, onFiles } = renderChooser();
  await user.upload(input, first);
  fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: fileList([second, third]) } });
  expect(onFiles).toHaveBeenLastCalledWith([second]);
});
