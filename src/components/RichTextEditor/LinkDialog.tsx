import { type JSX, useCallback, useState } from 'react';

import { Box } from '@mui/material';

import { useStrings } from '../../strings';
import Button from '../Button/Button';
import DialogBox from '../DialogBox/DialogBox';
import Textfield from '../Textfield/Textfield';

export type LinkDialogProps = {
  /** False where a new link would have nowhere to live, leaving removal as the only thing offered. */
  canApply?: boolean;
  /** The address the cursor's link already points at, when it is in one. */
  initialUrl?: string;
  /** True when nothing is selected, so the link needs words of its own as well as an address. */
  needsText: boolean;
  onClose: () => void;
  onInsert: (url: string, text?: string) => void;
  onRemove?: () => void;
};

const RELATIVE = /^[/#?]|^\.{1,2}\//;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/** A host and a port look like a scheme, but the part after the colon is a number. */
const HOST_AND_PORT = /^(?:localhost|[\w-]+(?:\.[\w-]+)+):\d+(?:[/?#]|$)/i;

/**
 * An address without a scheme is taken as a web address rather than a path on this site, unless
 * it is plainly a part of one: somewhere in this page, or a path.
 */
const withScheme = (url: string): string =>
  RELATIVE.test(url) || (SCHEME.test(url) && !HOST_AND_PORT.test(url)) ? url : `https://${url}`;

const LinkDialog = ({
  canApply = true,
  initialUrl,
  needsText,
  onClose,
  onInsert,
  onRemove,
}: LinkDialogProps): JSX.Element => {
  const strings = useStrings();
  const [url, setUrl] = useState(initialUrl ?? '');
  const [text, setText] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const apply = useCallback(() => {
    if (url.trim() === '') {
      setShowErrors(true);

      return;
    }

    onInsert(withScheme(url.trim()), needsText ? text : undefined);
  }, [needsText, onInsert, text, url]);

  return (
    <DialogBox
      middleButtons={[
        <Button
          id='cancelLink'
          key='cancel'
          label={strings.CANCEL}
          onClick={onClose}
          priority='secondary'
          type='passive'
        />,
        ...(onRemove
          ? [
              <Button
                id='removeLink'
                key='remove'
                label={strings.REMOVE_LINK}
                onClick={onRemove}
                priority='secondary'
                type='destructive'
              />,
            ]
          : []),
        <Button disabled={!canApply} id='applyLink' key='apply' label={strings.APPLY} onClick={apply} />,
      ]}
      onClose={onClose}
      open
      size='medium'
      title={strings.LINK}
    >
      <Box
        sx={{
          textAlign: 'left',
        }}
      >
        <Textfield
          autoFocus
          disabled={!canApply}
          errorText={showErrors && url.trim() === '' ? strings.REQUIRED_FIELD : undefined}
          id='linkUrl'
          label={strings.URL}
          onChange={
            // eslint-disable-next-line @typescript-eslint/no-base-to-string -- Textfield emits a text value when type is text.
            (value) => setUrl(String(value ?? ''))
          }
          type='text'
          value={url}
        />

        {needsText && (
          <Textfield
            id='linkText'
            label={strings.LINK_TEXT}
            onChange={
              // eslint-disable-next-line @typescript-eslint/no-base-to-string -- Textfield emits a text value when type is text.
              (value) => setText(String(value ?? ''))
            }
            type='text'
            value={text}
          />
        )}
      </Box>
    </DialogBox>
  );
};

export default LinkDialog;
