import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import MapComponent, { MapFeatureSection } from '.';
import { MapBoxProps } from './MapBox';

let mapProps: MapBoxProps;
rstest.mock('./MapBox', () => ({
  default: (props: MapBoxProps) => {
    mapProps = props;

    return <div>Map viewer</div>;
  },
}));

const features: MapFeatureSection[] = [
  {
    type: 'layer',
    sectionTitle: 'Boundaries',
    layers: [
      { layerId: 'site', label: 'Site', features: [], style: { type: 'fill' } },
      { layerId: 'zone', label: 'Zone', features: [], style: { type: 'fill' } },
      { layerId: 'disabled', label: 'Disabled layer', disabled: true, features: [], style: { type: 'fill' } },
    ],
  },
  {
    type: 'marker',
    sectionTitle: 'Markers',
    groups: [
      {
        markerGroupId: 'photos',
        label: 'Photos',
        markers: [],
        style: { type: 'icon', iconName: 'iconPhoto', iconColor: '#000' },
      },
    ],
  },
  {
    type: 'highlight',
    sectionTitle: 'Observations',
    highlight: { highlightId: 'observations', highlights: [] },
    legendItems: [{ label: 'Recent', style: { type: 'fill' } }],
  },
];

test('changes the layers, markers and highlights passed to the viewer through the legend', async () => {
  const user = userEvent.setup();
  render(<MapComponent token='test' features={features} initialSelectedLayerId='site' />);
  expect(screen.getByText('Map viewer')).toBeInTheDocument();
  expect(mapProps.layers?.map((layer) => layer.layerId)).toEqual(['site']);
  expect(mapProps.markerGroups).toEqual([]);
  expect(mapProps.highlightGroups).toEqual([]);
  await user.click(screen.getByText('Zone'));
  expect(mapProps.layers?.map((layer) => layer.layerId)).toEqual(['zone']);
  await user.click(screen.getByText('Disabled layer'));
  expect(mapProps.layers?.map((layer) => layer.layerId)).toEqual(['zone']);
  await user.click(screen.getByText('Photos'));
  expect(mapProps.markerGroups?.map((group) => group.markerGroupId)).toEqual(['photos']);
  await user.click(screen.getByText('Photos'));
  expect(mapProps.markerGroups).toEqual([]);
  await user.click(screen.getByRole('switch'));
  expect(mapProps.highlightGroups?.map((group) => group.highlightId)).toEqual(['observations']);
  await user.click(screen.getByRole('switch'));
  expect(mapProps.highlightGroups).toEqual([]);
});

test('renders an open drawer and requests closing it', async () => {
  const user = userEvent.setup();
  const setDrawerOpen = rstest.fn();
  const { rerender } = render(
    <MapComponent
      token='test'
      drawerOpen
      drawerTitle='Details'
      drawerChildren='Drawer content'
      setDrawerOpen={setDrawerOpen}
    />
  );
  expect(screen.getByText('Details')).toBeInTheDocument();
  expect(screen.getByText('Drawer content')).toBeInTheDocument();
  await user.click(screen.getByRole('button'));
  expect(setDrawerOpen).toHaveBeenCalledWith(false);
  rerender(<MapComponent token='test' drawerOpen={false} drawerTitle='Details' setDrawerOpen={setDrawerOpen} />);
  expect(screen.queryByText('Details')).not.toBeInTheDocument();
});
