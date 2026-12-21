import React, { type JSX, KeyboardEventHandler, useState } from 'react';

import { Box, SxProps } from '@mui/material';
import { DesktopDatePicker, DesktopDateTimePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterLuxon } from '@mui/x-date-pickers/AdapterLuxon';
import { DateTime } from 'luxon';

import { DateType, getDate, tz } from '../../utils/date';
import Icon from '../Icon/Icon';
import './styles.scss';

/**
 * TODO: remove support for JS Date in DatePickerDateType once
 * clients have moved to only using DateTime objects in input props
 * and callback arguments.
 * export type DatePickerDateType = Exclude<DateType, Date> | null;
 */
export type DatePickerDateType = DateType | null;

export interface Props {
  'aria-label': string;
  autoFocus?: boolean;
  className?: string;
  defaultTimeZone?: string;
  disabled?: boolean;
  errorText?: string;
  helperText?: string;
  id: string;
  label: React.ReactNode;
  locale?: string;
  maxDate?: DatePickerDateType;
  minDate?: DatePickerDateType;
  /**
   * @deprecated Use onDateChange and switch to
   *  handling luxon DateTime arguments.
   */
  onChange?: (value?: Date | null) => void;
  /**
   * TODO: remove deprecated onChange and
   * make onDateChange required once all clients
   * have migrated to using onDateChange.
   */
  onDateChange?: (value?: DateTime) => void;
  onError?: (reason: any, value: any) => void;
  /** Called when an invalid date paste is rejected in the date-only picker. */
  onInvalidDate?: () => void;
  onKeyPress?: KeyboardEventHandler;
  sx?: SxProps;
  value?: DatePickerDateType;
  showTime?: boolean;
  /** Use a year-first date-time hint of the form YYYY-MM-DD hh:mm, with 24-hour time. */
  placeholder?: string;
}

const dateFormat = 'yyyy-MM-dd';
const dateTimeFormat = `${dateFormat} HH:mm`;

class DateTimeHintAdapter extends AdapterLuxon {
  constructor(...args: ConstructorParameters<typeof AdapterLuxon>) {
    super(...args);
    const parse = this.parse;
    this.parse = (value, format) => parse(format === dateTimeFormat ? value.replace(/\s+/g, ' ') : value, format);
  }
}

const initializeDate = (value?: DatePickerDateType, timeZoneId?: string): DateTime | null => {
  if (!value) {
    return null;
  }

  const date = getDate(value, timeZoneId);

  return date?.isValid ? date : null;
};

export default function DatePicker(props: Props): JSX.Element {
  const [temporalValue, setTemporalValue] = useState<DateTime | null>(
    initializeDate(props.value, props.defaultTimeZone)
  );
  const [minDateTime, setMinDateTime] = useState<DateTime | null>(initializeDate(props.minDate, props.defaultTimeZone));
  const [maxDateTime, setMaxDateTime] = useState<DateTime | null>(initializeDate(props.maxDate, props.defaultTimeZone));
  const locale = props.locale ?? 'en';
  const timezone = tz(props.defaultTimeZone);
  const dateTimeHint = props.showTime ? /^(yyyy)-(mm)-(dd) +(hh):(mm)$/i.exec(props.placeholder ?? '') : null;

  React.useEffect(() => {
    setTemporalValue((prev) => {
      // Keep a partially-entered date instead of clearing every field section.
      if (!props.value && prev && !prev.isValid) {
        return prev;
      } else if (props.value !== prev) {
        return initializeDate(props.value, props.defaultTimeZone);
      } else {
        return prev;
      }
    });
  }, [props.defaultTimeZone, props.value]);

  React.useEffect(() => {
    setMinDateTime(initializeDate(props.minDate, props.defaultTimeZone));
  }, [props.defaultTimeZone, props.minDate]);

  React.useEffect(() => {
    setMaxDateTime(initializeDate(props.maxDate, props.defaultTimeZone));
  }, [props.defaultTimeZone, props.maxDate]);

  const onPasteCapture = (event: React.ClipboardEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.closest('[contenteditable="true"]')) {
      return;
    }

    const text = event.clipboardData.getData('text');
    const isSectionPaste = target.matches('[role="spinbutton"][contenteditable="true"]') && /^\d{1,4}$/.test(text);
    if (!isSectionPaste && !DateTime.fromFormat(text.trim(), dateFormat, { locale }).isValid) {
      event.preventDefault();
      event.stopPropagation();
      props.onInvalidDate?.();
    }
  };

  const labelId = props.label ? `${props.id}-label` : undefined;
  const textField = {
    sx: {
      '& fieldset': {
        border: 'none',
      },
      '& .MuiFormHelperText-root': {
        marginLeft: 0,
      },
    },
    helperText: props.errorText ? (
      <span className='textfield-error-text-container'>
        <Icon name='error' className='textfield-error-text--icon' />
        <span className='textfield-error-text'>{props.errorText}</span>
      </span>
    ) : (
      props.helperText
    ),
    id: props.id,
    autoFocus: props.autoFocus,
    onKeyPress: props.onKeyPress,
    slotProps: {
      input: {
        'aria-label': props['aria-label'],
        'aria-labelledby': labelId,
        slotProps: {
          input: { className: props.showTime ? 'date-picker-time' : undefined },
        },
      },
    },
  };

  return (
    <Box
      className={`date-picker ${props.className} ${props.errorText ? 'date-picker--error' : ''}`}
      onPasteCapture={!props.showTime && props.onInvalidDate ? onPasteCapture : undefined}
      sx={props.sx}
    >
      <LocalizationProvider dateAdapter={dateTimeHint ? DateTimeHintAdapter : AdapterLuxon} adapterLocale={locale}>
        {props.label && (
          <label id={labelId} htmlFor={props.id} className='textfield-label'>
            {props.label}
          </label>
        )}
        {props.showTime ? (
          <DesktopDateTimePicker
            disabled={props.disabled}
            ampm={dateTimeHint ? false : undefined}
            format={dateTimeHint ? dateTimeFormat : undefined}
            localeText={
              dateTimeHint
                ? {
                    fieldYearPlaceholder: () => dateTimeHint[1],
                    fieldMonthPlaceholder: () => dateTimeHint[2],
                    fieldDayPlaceholder: () => dateTimeHint[3],
                    fieldHoursPlaceholder: () => dateTimeHint[4],
                    fieldMinutesPlaceholder: () => dateTimeHint[5],
                  }
                : undefined
            }
            minDate={minDateTime && minDateTime.isValid ? minDateTime : undefined}
            maxDate={maxDateTime && maxDateTime.isValid ? maxDateTime : undefined}
            onChange={(newValue: DateTime | null) => {
              setTemporalValue(newValue);
              // TODO: remove onChange and make onDateChange required
              if (props.onChange) {
                props.onChange(newValue && newValue.isValid ? newValue.toJSDate() : null);
              }
              if (props.onDateChange) {
                props.onDateChange(newValue && newValue.isValid ? newValue : undefined);
              }
            }}
            onError={props.onError}
            timezone={timezone}
            slotProps={{ textField }}
            value={temporalValue}
          />
        ) : (
          <DesktopDatePicker
            disabled={props.disabled}
            format={dateFormat}
            minDate={minDateTime && minDateTime.isValid ? minDateTime : undefined}
            maxDate={maxDateTime && maxDateTime.isValid ? maxDateTime : undefined}
            onChange={(newValue: DateTime | null) => {
              setTemporalValue(newValue);
              // TODO: remove onChange and make onDateChange required
              if (props.onChange) {
                props.onChange(newValue && newValue.isValid ? newValue.toJSDate() : null);
              }
              if (props.onDateChange) {
                props.onDateChange(newValue && newValue.isValid ? newValue : undefined);
              }
            }}
            onError={props.onError}
            timezone={timezone}
            slotProps={{ textField }}
            value={temporalValue}
          />
        )}
      </LocalizationProvider>
    </Box>
  );
}
