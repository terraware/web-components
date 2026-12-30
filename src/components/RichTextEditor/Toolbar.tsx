import { type JSX, useCallback, useMemo, useState } from 'react';

import {
  FormatBold,
  FormatItalic,
  FormatListBulleted,
  FormatListNumbered,
  FormatUnderlined,
  Link as LinkIcon,
} from '@mui/icons-material';
import { Box, IconButton, MenuItem, Select, useTheme } from '@mui/material';
import { Range } from 'slate';
import { useSlate } from 'slate-react';

import { useStrings } from '../../strings';
import LinkDialog from './LinkDialog';
import {
  canInsertLink,
  canMark,
  currentBlockType,
  currentTextStyle,
  insertLink,
  isLinkActive,
  isMarkActive,
  linkAtCursor,
  removeLink,
  setBlockType,
  toggleBlock,
  toggleMark,
} from './commands';
import { type HeadingType, type RichTextBlockType, type RichTextEditorType, type RichTextMark } from './types';

type ToolbarButtonProps = {
  active: boolean;
  children: JSX.Element;
  disabled?: boolean;
  label: string;
  onPress: () => void;
};

const ToolbarButton = ({ active, children, disabled, label, onPress }: ToolbarButtonProps): JSX.Element => {
  const theme = useTheme();

  return (
    <IconButton
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // the editor loses the selection the moment the button takes focus, so it never does
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      size='small'
      sx={{
        borderRadius: theme.spacing(0.5),
        color: active ? theme.palette.TwClrIcnInverse : theme.palette.TwClrIcnSecondary,
        backgroundColor: active ? theme.palette.TwClrBgSelected : 'transparent',
        ...(active && { '&:hover': { backgroundColor: theme.palette.TwClrBgSelected } }),
      }}
    >
      {children}
    </IconButton>
  );
};

/** The formatting controls above a rich text editor, acting on whatever the cursor is in. */
const Toolbar = (): JSX.Element => {
  // inside this editor it is always a React editor, which Slate only knows once an application says so
  const editor = useSlate() as RichTextEditorType;
  const theme = useTheme();
  const strings = useStrings();
  const [linkOpen, setLinkOpen] = useState(false);

  const styleOptions: { label: string; value: 'paragraph' | HeadingType }[] = useMemo(
    () => [
      { label: strings.NORMAL_TEXT, value: 'paragraph' },
      { label: strings.HEADING_1, value: 'heading-one' },
      { label: strings.HEADING_2, value: 'heading-two' },
      { label: strings.HEADING_3, value: 'heading-three' },
      { label: strings.HEADING_4, value: 'heading-four' },
    ],
    [strings]
  );

  const chooseStyle = useCallback((style: 'paragraph' | HeadingType) => () => setBlockType(editor, style), [editor]);

  const closeLink = useCallback(() => setLinkOpen(false), []);

  const onInsertLink = useCallback(
    (url: string, text?: string) => {
      insertLink(editor, url, text);
      setLinkOpen(false);
    },
    [editor]
  );

  const onRemoveLink = useCallback(() => {
    removeLink(editor);
    setLinkOpen(false);
  }, [editor]);

  const selection = editor.selection;
  const nothingSelected = !selection || Range.isCollapsed(selection);

  const mark = (name: RichTextMark, label: string, icon: JSX.Element) => (
    <ToolbarButton
      active={isMarkActive(editor, name)}
      // text carried through as it was written is saved as itself, with no room for a mark
      disabled={!!editor.selection && !canMark(editor)}
      label={label}
      onPress={() => toggleMark(editor, name)}
    >
      {icon}
    </ToolbarButton>
  );

  const block = (type: RichTextBlockType, label: string, icon: JSX.Element) => (
    <ToolbarButton active={currentBlockType(editor) === type} label={label} onPress={() => toggleBlock(editor, type)}>
      {icon}
    </ToolbarButton>
  );

  return (
    <Box
      sx={{
        alignItems: 'center',
        borderBottom: `1px solid ${theme.palette.TwClrBrdrSecondary}`,
        display: 'flex',
        gap: theme.spacing(0.5),
        padding: theme.spacing(0.5, 1),
      }}
    >
      {/*
        MUI's select rather than the library's own, which can only be opened and chosen from with a
        pointer: its key handling scrolls to a letter and the options are picked by click. Worth
        fixing in Select itself, where every consumer would get it.
      */}
      <Select
        inputProps={{ 'aria-label': strings.TEXT_STYLE }}
        // The style shown is a summary of the selection rather than a promise that every block
        // already has it, so choosing the one on display has to do something. Select keeps quiet
        // when the value hasn't changed; the options answer for themselves instead.
        onChange={() => undefined}
        onMouseDown={(event) => event.preventDefault()}
        size='small'
        sx={{ fontSize: '14px', minWidth: '150px' }}
        value={currentTextStyle(editor)}
      >
        {styleOptions.map((option) => (
          <MenuItem
            key={option.value}
            onClick={chooseStyle(option.value)}
            sx={{ fontSize: '14px' }}
            value={option.value}
          >
            {option.label}
          </MenuItem>
        ))}
      </Select>

      {mark('bold', strings.BOLD, <FormatBold fontSize='small' />)}
      {mark('italic', strings.ITALIC, <FormatItalic fontSize='small' />)}
      {mark('underline', strings.UNDERLINE, <FormatUnderlined fontSize='small' />)}
      {block('bulleted-list', strings.BULLETED_LIST, <FormatListBulleted fontSize='small' />)}
      {block('numbered-list', strings.NUMBERED_LIST, <FormatListNumbered fontSize='small' />)}

      <ToolbarButton
        active={isLinkActive(editor)}
        // text carried through as it was written has nowhere to put a link, but a link already
        // sitting in the selection can still be taken away
        disabled={!!editor.selection && !canInsertLink(editor) && !isLinkActive(editor)}
        label={strings.LINK}
        onPress={() => setLinkOpen(true)}
      >
        <LinkIcon fontSize='small' />
      </ToolbarButton>

      {linkOpen && (
        <LinkDialog
          canApply={canInsertLink(editor)}
          initialUrl={linkAtCursor(editor)?.url}
          needsText={nothingSelected && !isLinkActive(editor)}
          onClose={closeLink}
          onInsert={onInsertLink}
          onRemove={isLinkActive(editor) ? onRemoveLink : undefined}
        />
      )}
    </Box>
  );
};

export default Toolbar;
