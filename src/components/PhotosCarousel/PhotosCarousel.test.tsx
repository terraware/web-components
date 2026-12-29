import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PhotosCarousel from '.';
import ViewPhotosDialog from '../ViewPhotosDialog';

let selected = 0;
const listeners = new Map<string, Set<() => void>>();
const api = {
  selectedScrollSnap: () => selected,
  scrollSnapList: () => [0, 0.5, 1],
  canScrollPrev: () => selected > 0,
  canScrollNext: () => selected < 2,
  scrollTo: (index: number) => {
    selected = index;
    listeners.get('select')?.forEach((listener) => listener());
  },
  scrollPrev: () => api.scrollTo(Math.max(0, selected - 1)),
  scrollNext: () => api.scrollTo(Math.min(2, selected + 1)),
  reInit: () => listeners.get('reInit')?.forEach((listener) => listener()),
  on: (event: string, listener: () => void) => {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event)!.add(listener);

    return api;
  },
  off: (event: string, listener: () => void) => {
    listeners.get(event)?.delete(listener);

    return api;
  },
};

rstest.mock('embla-carousel-react', () => ({ default: () => [() => undefined, api] }));

const photos = [
  { url: '/one.jpg', alt: 'One' },
  { url: '/two.jpg', alt: 'Two' },
  { url: '/three.jpg', alt: 'Three' },
];

beforeEach(() => {
  selected = 0;
  listeners.clear();
});

test('navigates with arrows, dots and keyboard and reports selected slides', async () => {
  const user = userEvent.setup();
  const onSlideChange = rstest.fn();
  render(<PhotosCarousel photos={photos} showArrows numbered onSlideChange={onSlideChange} />);
  const previous = screen.getByRole('button', { name: 'Previous photo' });
  const next = screen.getByRole('button', { name: 'Next photo' });
  expect(previous).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Go to photo 1' })).toHaveAttribute('aria-current', 'true');
  await user.click(next);
  expect(onSlideChange).toHaveBeenLastCalledWith(1);
  expect(screen.getByText('2/3')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Two' })).toHaveAttribute('tabindex', '0');
  expect(screen.getByRole('link', { name: 'One' })).toHaveAttribute('tabindex', '-1');
  await user.click(screen.getByRole('button', { name: 'Go to photo 3' }));
  expect(onSlideChange).toHaveBeenLastCalledWith(2);
  expect(next).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('link', { name: 'Three' }), { key: 'ArrowLeft' });
  expect(onSlideChange).toHaveBeenLastCalledWith(1);
  expect(previous).toBeEnabled();
});

test('opens at the requested photo, navigates, closes, and resets when reopened', async () => {
  const user = userEvent.setup();
  const onClose = rstest.fn();
  const { rerender } = render(
    <ViewPhotosDialog open title='Gallery' photos={photos} initialSelectedSlide={1} onClose={onClose} numbered />
  );
  const dialog = screen.getByRole('dialog', { name: 'Gallery' });
  expect(within(dialog).getByText('2/3')).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Next photo' }));
  expect(within(dialog).getByText('3/3')).toBeInTheDocument();
  await user.click(within(dialog).getAllByRole('button')[0]);
  expect(onClose).toHaveBeenCalledTimes(1);
  rerender(
    <ViewPhotosDialog
      open={false}
      title='Gallery'
      photos={photos}
      initialSelectedSlide={1}
      onClose={onClose}
      numbered
    />
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  rerender(
    <ViewPhotosDialog open title='Gallery' photos={photos} initialSelectedSlide={0} onClose={onClose} numbered />
  );
  expect(screen.getByText('1/3')).toBeInTheDocument();
});
