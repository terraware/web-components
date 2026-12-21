import { CSSProperties, ReactNode } from 'react';

import { Box, IconButton, useTheme } from '@mui/material';

import { useDeviceInfo } from '../../utils';
import Icon from '../Icon/Icon';
import './styles.scss';

export type MapDrawerSize = 'small' | 'medium';

export type MapDrawerProp = {
  children?: ReactNode;
  onClose?: () => void;
  open: boolean;
  size: MapDrawerSize;
  style?: CSSProperties;
  title: string;
};

const MapDrawer = (props: MapDrawerProp) => {
  const { children, onClose, open, size, style, title } = props;
  const theme = useTheme();
  const { isDesktop } = useDeviceInfo();

  return open ? (
    <Box
      className={`map-drawer map-drawer${isDesktop ? `--${size}` : '--mobile'}`}
      style={style}
      sx={{
        borderLeft: isDesktop ? `1px solid ${theme.palette.TwClrBrdrTertiary}` : undefined,
        borderRight: isDesktop ? `1px solid ${theme.palette.TwClrBrdrTertiary}` : undefined,
      }}
    >
      <Box className='map-drawer--header'>
        <p className='title'>{title}</p>
        <IconButton onClick={onClose} size='small'>
          <Icon name='close' className='icon-close' />
        </IconButton>
      </Box>
      <Box className={'map-drawer--body'}>{children}</Box>
    </Box>
  ) : null;
};

export default MapDrawer;
