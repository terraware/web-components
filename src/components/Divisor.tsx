import { type JSX } from 'react';

import { Box, Divider } from '@mui/material';

export interface Props {
  mt?: number;
}
export default function Divisor({ mt = 3 }: Props): JSX.Element {
  return (
    <>
      <Box
        sx={{
          mt,
        }}
      />
      <Divider sx={(theme) => ({ borderColor: theme.alpha((theme.vars || theme).palette.divider, 0.08) })} />
      <Box
        sx={{
          mt,
        }}
      />
    </>
  );
}
