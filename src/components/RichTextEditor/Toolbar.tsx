import React, { type JSX, useCallback, useMemo, useState } from 'react';

import {
  FormatBold,
  FormatItalic,
  FormatListBulleted,
  FormatListNumbered,
  FormatUnderlined,
  Link as LinkIcon,
} from '@mui/icons-material';
import { Box, IconButton, useTheme } from '@mui/material';
import { Range } from 'slate';
import { useSlate } from 'slate-react';

import { Dropdown } from '../..';
import { useStrings } from '../../strings';
import LinkDialog from './LinkDialog';
import {
  canInsertLink,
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
        color: active ? theme.palette.TwClrIcnBrand : theme.palette.TwClrIcnSecondary,
        backgroundColor: active ? theme.palette.TwClrBgSelected : 'transparent',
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

  const styleOptions = useMemo(
    () => [
      { label: strings.NORMAL_TEXT, value: 'paragraph' },
      { label: strings.HEADING_1, value: 'heading-one' },
      { label: strings.HEADING_2, value: 'heading-two' },
      { label: strings.HEADING_3, value: 'heading-three' },
      { label: strings.HEADING_4, value: 'heading-four' },
    ],
    [strings]
  );

  const onStyleChange = useCallback(
    (value: unknown) => setBlockType(editor, value as 'paragraph' | HeadingType),
    [editor]
  );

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
    <ToolbarButton active={isMarkActive(editor, name)} label={label} onPress={() => toggleMark(editor, name)}>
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
      alignItems='center'
      borderBottom={`1px solid ${theme.palette.TwClrBrdrSecondary}`}
      display='flex'
      gap={theme.spacing(0.5)}
      padding={theme.spacing(0.5, 1)}
    >
      <Box width='160px'>
        <Dropdown
          id='text-style'
          label=''
          onChange={onStyleChange}
          options={styleOptions}
          placeholder={strings.TEXT_STYLE}
          selectedValue={currentTextStyle(editor)}
        />
      </Box>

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
