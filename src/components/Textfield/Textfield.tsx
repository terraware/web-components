import React, { type JSX, useMemo } from 'react';

import { Box, SxProps, TooltipProps } from '@mui/material';
import classNames from 'classnames';

import { isWhitespaces } from '../../utils';
import Icon from '../Icon/Icon';
import { IconName } from '../Icon/icons';
import IconTooltip from '../IconTooltip';
import Markdown from '../Markdown';
import TruncatedTextArea from './TruncatedTextArea';
import './styles.scss';

type TextfieldType = 'text' | 'textarea' | 'number';

type Handler = (value: unknown) => void;

export interface TruncateConfig {
  maxHeight: number;
  showMoreText: string;
  showLessText: string;
  showTextStyle?: Record<string, any>;
  alignment?: 'left' | 'right';
  // When true, expanded text re-collapses as soon as the show more/less control loses focus.
  // Defaults to false, which keeps the text expanded until the reader collapses it.
  collapseOnBlur?: boolean;
}

export interface Props {
  ariaLabel?: string;
  autoFocus?: boolean;
  className?: string;
  disabled?: boolean;
  disabledCharacters?: string[];
  display?: boolean;
  endAdornment?: string;
  errorText?: string;
  helperText?: string;
  iconLeft?: IconName;
  iconRight?: IconName;
  id: string;
  label: string;
  markdown?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  numeric?: boolean;
  onBlur?: () => void;
  onChange?: Handler;
  onClickRightIcon?: () => void;
  onFocus?: () => void;
  onKeyDown?: (key: string) => void;
  placeholder?: string;
  preserveNewlines?: boolean;
  readonly?: boolean;
  required?: boolean;
  // Since useStyles is deprecated, we can start passing in element specific styles in here
  // Supported keys: `textarea`, and `markdown` for the markdown display branch
  styles?: Record<string, Record<string, unknown>>;
  sx?: SxProps;
  tooltipTitle?: TooltipProps['title'];
  truncateConfig?: TruncateConfig;
  type: TextfieldType;
  warningText?: string;
  value?: string | number;
}

export default function TextField(props: Props): JSX.Element {
  const {
    ariaLabel,
    autoFocus,
    label,
    className,
    disabled,
    disabledCharacters,
    display,
    endAdornment,
    errorText,
    helperText,
    iconLeft,
    iconRight,
    id,
    markdown,
    min,
    max,
    maxLength,
    numeric,
    onBlur,
    onChange,
    onClickRightIcon,
    onFocus,
    onKeyDown,
    placeholder,
    preserveNewlines,
    readonly,
    required,
    styles,
    sx,
    tooltipTitle,
    truncateConfig,
    type,
    value,
    warningText,
  } = props;

  const adornmentId = !display && type !== 'textarea' && endAdornment ? `${id}-adornment` : undefined;
  const describedBy =
    [errorText && `${id}-error`, warningText && `${id}-warning`, helperText && `${id}-help`, adornmentId]
      .filter(Boolean)
      .join(' ') || undefined;

  const textfieldClass = classNames({
    'textfield-value': true,
    'textfield-value--disabled': disabled,
    'textfield-value--error': !!errorText,
    'textfield-value--warning': !!warningText,
    'textfield-value--readonly': readonly,
  });

  const textfieldOnChange = (event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const textValue = event.target.value;
    if (isWhitespaces(textValue)) {
      return;
    }
    if (onChange) {
      onChange(textValue);
    }
  };

  const textfieldOnFocus = (event: React.FocusEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    // for numeric fields with a value of zero, select all text on focus to make it easier for users to replace the value
    if (type === 'number' && typeof value !== 'undefined' && String(value) === '0') {
      event.currentTarget.select();
    }

    onFocus?.();
  };

  const onKeyDownHandler = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabledCharacters && disabledCharacters.includes(e.key)) {
      e?.preventDefault();

      return;
    }
    if (onKeyDown) {
      onKeyDown(e.key);
    }
  };

  const renderRightIcon = () => {
    if (iconRight === 'cancel' && !value) {
      return null;
    }

    return (
      <button onClick={onClickRightIcon} className='textfield-value--icon-container'>
        <Icon name={iconRight!} className={`textfield-value--icon-right${iconRight === 'cancel' ? '--cancel' : ''}`} />
      </button>
    );
  };

  const typeProps: { [key: string]: unknown } = {
    type,
  };

  if (type === 'number') {
    if (min !== undefined) {
      typeProps.min = min;
    }
    if (max !== undefined) {
      typeProps.max = max;
    }
  }

  const displayComponent = useMemo(() => {
    if (!display || value === undefined) {
      return null;
    }

    const component = markdown ? (
      <Markdown value={value.toString()} style={styles?.markdown} />
    ) : (
      <p className={`textfield-value--display${preserveNewlines ? ' preserve-newlines' : ''}`}>{value}</p>
    );

    if (type === 'textarea' && truncateConfig) {
      return <TruncatedTextArea truncateConfig={truncateConfig}>{component}</TruncatedTextArea>;
    } else {
      return component;
    }
  }, [display, markdown, preserveNewlines, styles, truncateConfig, type, value]);

  return (
    <Box className={`textfield ${className}`} sx={sx}>
      <label htmlFor={id} className='textfield-label'>
        {required && label ? `${label} *` : label}
        {tooltipTitle && <IconTooltip placement='top' title={tooltipTitle} />}
      </label>
      {!display &&
        (type === 'text' || type === 'number' ? (
          <div className={textfieldClass}>
            {iconLeft && <Icon name={iconLeft} className='textfield-value--icon-left' />}
            <input
              id={id}
              aria-label={ariaLabel}
              inputMode={numeric ? 'numeric' : undefined}
              pattern={numeric ? '[0-9]*' : undefined}
              aria-invalid={!!errorText}
              aria-describedby={describedBy}
              autoFocus={autoFocus}
              value={type === 'number' ? value : value || ''}
              disabled={readonly || disabled}
              placeholder={placeholder}
              onChange={textfieldOnChange}
              onBlur={onBlur}
              onFocus={textfieldOnFocus}
              onKeyDown={onKeyDownHandler}
              onWheel={(e) => e.currentTarget.blur()}
              required={required}
              maxLength={maxLength}
              {...typeProps}
            />
            {adornmentId && (
              <span id={adornmentId} className='textfield-value--end-adornment'>
                {endAdornment}
              </span>
            )}
            {iconRight ? renderRightIcon() : null}
          </div>
        ) : (
          <textarea
            id={id}
            aria-label={ariaLabel}
            inputMode={numeric ? 'numeric' : undefined}
            aria-invalid={!!errorText}
            aria-describedby={describedBy}
            autoFocus={autoFocus}
            className={textfieldClass}
            value={value}
            disabled={readonly || disabled}
            placeholder={placeholder}
            onChange={textfieldOnChange}
            onBlur={onBlur}
            onFocus={textfieldOnFocus}
            required={required}
            maxLength={maxLength}
            style={(styles || {}).textarea}
          />
        ))}
      {displayComponent}
      {errorText && (
        <div className='textfield-label-container'>
          <Icon name='error' className='textfield-error-text--icon' />
          <span id={`${id}-error`} className='textfield-error-text'>
            {errorText}
          </span>
        </div>
      )}
      {warningText && (
        <div className='textfield-label-container'>
          <Icon name='warning' className='textfield-warning-text--icon' />
          <span id={`${id}-warning`} className='textfield-warning-text'>
            {warningText}
          </span>
        </div>
      )}
      {helperText && (
        <span id={`${id}-help`} className='textfield-help-text'>
          {helperText}
        </span>
      )}
    </Box>
  );
}
