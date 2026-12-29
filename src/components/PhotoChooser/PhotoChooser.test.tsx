import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PhotoChooser from '.';

const first = new File(['first'], 'first.png', { type: 'image/png' });
const second = new File(['second'], 'second.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  rstest.spyOn(URL, 'createObjectURL').mockImplementation((file) => `blob:${(file as File).name}`);
  rstest.spyOn(URL, 'revokeObjectURL').mockImplementation(rstest.fn());
});

afterEach(() => {
  rstest.restoreAllMocks();
});

test('reports accumulated photos and removal of a new photo', async () => {
  const user = userEvent.setup();
  const onPhotosChanged = rstest.fn();
  const { container } = render(
    <PhotoChooser multipleSelection maxPhotos={2} chooseFileText='Choose' onPhotosChanged={onPhotosChanged} />
  );
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await user.upload(input, first);
  await user.upload(input, second);
  await waitFor(() => expect(onPhotosChanged).toHaveBeenLastCalledWith([first, second]));
  expect(screen.getByRole('img', { name: 'first.png' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'second.jpg' })).toBeInTheDocument();
  const firstImage = screen.getByRole('img', { name: 'first.png' });
  fireEvent.click(firstImage.parentElement!.querySelector('button')!);
  await waitFor(() => expect(onPhotosChanged).toHaveBeenLastCalledWith([second]));
  expect(screen.getByRole('button', { name: 'Choose' })).toBeEnabled();
});

test('reports the replacement photo in single selection mode', async () => {
  const user = userEvent.setup();
  const onPhotosChanged = rstest.fn();
  const { container } = render(
    <PhotoChooser maxPhotos={1} chooseFileText='Choose' replaceFileText='Replace' onPhotosChanged={onPhotosChanged} />
  );
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await user.upload(input, first);
  await user.upload(input, second);
  await waitFor(() => expect(onPhotosChanged).toHaveBeenLastCalledWith([second]));
});
