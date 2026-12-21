import { useState } from 'react';

import { Box, Typography } from '@mui/material';
import { Story } from '@storybook/react';

import RichTextEditor, { RichTextEditorProps } from '../components/RichTextEditor';

export default {
  title: 'RichTextEditor',
  component: RichTextEditor,
};

const Template: Story<RichTextEditorProps> = (args) => {
  const [value, setValue] = useState(args.value);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <RichTextEditor {...args} onChange={setValue} value={value} />

      <Box>
        <Typography
          sx={{
            fontWeight: 600,
          }}
        >
          Stored as
        </Typography>
        <Typography
          component='pre'
          sx={{
            fontFamily: 'monospace',
            fontSize: '13px',
            whiteSpace: 'pre-wrap',
          }}
        >
          {value}
        </Typography>
      </Box>
    </Box>
  );
};

export const Default = Template.bind({});
Default.args = {
  id: 'story',
  placeholder: 'Write something',
  value:
    '## A quarter in review\n\nWe planted **410 hectares** and [opened a nursery](https://example.com).\n\n- Rains came late\n- Two rangers hired',
};

export const Empty = Template.bind({});
Empty.args = { id: 'empty', placeholder: 'Write something', value: '' };

export const ReadOnly = Template.bind({});
ReadOnly.args = { disabled: true, id: 'read-only', value: 'This field is being read, so it has no controls.' };
