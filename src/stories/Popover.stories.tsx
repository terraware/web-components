import { useState } from 'react';

import { Box, Button, Typography } from '@mui/material';
import { Story } from '@storybook/react';
import { action } from 'storybook/actions';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import Popover, { PopoverProps } from '../components/PopoverMenu/Popover';
import { DropdownItem } from '../components/types';

export default {
  title: 'Popover',
  component: Popover,
};

const Template: Story<Pick<PopoverProps, 'menuAlign'>> = ({ menuAlign }) => {
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);
  const [selectedValue, setSelectedValue] = useState('satellite');
  const handleClick = (item: DropdownItem) => {
    setSelectedValue(item.value);
    action('select item')(item);
    setAnchorElement(null);
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', padding: 4 }}>
      <Button variant='outlined' onClick={(event) => setAnchorElement(event.currentTarget)}>
        Choose map view
      </Button>
      <Popover
        anchorElement={anchorElement}
        setAnchorElement={setAnchorElement}
        handleClick={handleClick}
        menuAlign={menuAlign}
        selectedValue={selectedValue}
        sections={[
          [
            { label: 'Street map', value: 'streets' },
            { label: 'Satellite', value: 'satellite' },
            { label: 'Terrain', value: 'terrain', disabled: true },
          ],
        ]}
        itemRenderer={(item) => (
          <Box sx={{ minWidth: 180 }}>
            <Typography variant='body2'>{item.label}</Typography>
            <Typography variant='caption' sx={{ color: 'text.secondary' }}>
              {item.value === 'streets'
                ? 'Roads and places'
                : item.value === 'satellite'
                  ? 'Aerial imagery'
                  : 'Coming soon'}
            </Typography>
          </Box>
        )}
      />
    </Box>
  );
};

export const CustomAnchor = Template.bind({});
CustomAnchor.args = { menuAlign: 'right' };
CustomAnchor.play = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Choose map view' }));
  const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
  await expect(within(menu).getByRole('menuitem', { name: /Satellite/ })).toHaveClass('Mui-selected');
  await expect(within(menu).getByRole('menuitem', { name: /Terrain/ })).toHaveAttribute('aria-disabled', 'true');
  await userEvent.click(within(menu).getByRole('menuitem', { name: /Street map/ }));
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Choose map view' }));
  const reopenedMenu = await within(canvasElement.ownerDocument.body).findByRole('menu');
  await expect(within(reopenedMenu).getByRole('menuitem', { name: /Street map/ })).toHaveClass('Mui-selected');
  await userEvent.click(within(reopenedMenu).getByRole('menuitem', { name: /Satellite/ }));
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Choose map view' }));
  const finalMenu = await within(canvasElement.ownerDocument.body).findByRole('menu');
  await waitFor(() => expect(finalMenu.parentElement).toHaveStyle({ opacity: '1', transform: 'none' }));
};
