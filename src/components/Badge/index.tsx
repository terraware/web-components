import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

export interface BadgeProps {
  backgroundColor?: string;
  borderColor?: string;
  label: string;
  labelColor?: string;
}

const Badge = (props: BadgeProps): JSX.Element => {
  const theme = useTheme();
  const backgroundColor = props.backgroundColor || theme.palette.TwClrBgSecondary;
  const borderColor = props.borderColor || theme.palette.TwClrBrdrSecondary;
  const labelColor = props.labelColor || borderColor;

  return (
    <Box
      component='span'
      sx={{
        backgroundColor,
        border: `1px solid ${borderColor}`,
        borderRadius: theme.spacing(1),
        display: 'inline-block',
        padding: theme.spacing(0.5, 1),
        width: 'fit-content',
      }}
    >
      <Typography
        component='span'
        sx={{
          color: labelColor,
          fontSize: '14px',
          fontWeight: 500,
        }}
      >
        {props.label}
      </Typography>
    </Box>
  );
};

export default Badge;
