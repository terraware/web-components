import React, { type JSX, useEffect, useId, useMemo, useState } from 'react';

import { Box, Tab as MuiTab, Tabs as MuiTabs, SxProps, Theme, Tooltip, styled, useTheme } from '@mui/material';

import { useDeviceInfo } from '../../utils';
import Icon from '../Icon/Icon';
import { IconName } from '../Icon/icons';

export type Tab = {
  children: React.ReactNode;
  disabled?: boolean;
  icon?: IconName;
  id: string;
  label: string;
  tooltip?: string;
};

export type TabsProps = {
  activeTab?: string;
  children?: React.ReactNode;
  onChangeTab?: (tab: string) => void;
  tabs: Tab[];
  tabStyle?: SxProps<Theme>;
  headerBorder?: boolean;
  sx?: SxProps;
};

const TabPanel = styled('div', { name: 'MuiTabPanel', slot: 'Root' })(({ theme }) => ({
  padding: theme.spacing(3),
}));

const Tabs = ({
  activeTab,
  children,
  onChangeTab,
  tabs,
  tabStyle,
  headerBorder = false,
  sx,
}: TabsProps): JSX.Element => {
  const [selectedTab, setSelectedTab] = useState<string>(activeTab ?? tabs[0]?.id ?? '');
  const idPrefix = useId();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();

  const tabStyles = [
    {
      color: theme.palette.TwClrTxtSecondary as string,
      fontSize: '16px',
      fontWeight: 600,
      lineHeight: '24px',
      minHeight: theme.spacing(4.5),
      padding: theme.spacing(1, 2),
      textTransform: 'capitalize',
      '&:hover': {
        backgroundColor: theme.palette.TwClrBgHover as string,
      },
      '&.Mui-selected': {
        color: theme.palette.TwClrTxtBrand as string,
      },
      '&.MuiTab-labelIcon': {
        alignItems: 'center',
        display: 'flex',
        flexDirection: 'row',
      },
      '& .MuiTab-iconWrapper': {
        fill: theme.palette.TwClrIcnSecondary as string,
        marginBottom: 0,
        marginRight: theme.spacing(1),
      },
      '&.Mui-selected .MuiTab-iconWrapper': {
        fill: theme.palette.TwClrIcnBrand as string,
      },
    },
    ...(Array.isArray(tabStyle) ? tabStyle : [tabStyle]),
  ];

  const tabHeaderProps = {
    borderBottom: headerBorder ? 1 : 0,
    borderColor: 'divider',
    margin: isMobile ? 0 : theme.spacing(0, 4),
  };

  const tabPanelStyles = {
    padding: 0,
  };

  const setTab = (tab: string) => {
    if (onChangeTab) {
      onChangeTab(tab);
    } else {
      setSelectedTab(tab);
    }
  };

  useEffect(() => {
    if (activeTab !== undefined) {
      setSelectedTab(activeTab);
    }
  }, [activeTab]);

  const renderedTabs = useMemo(
    () =>
      tabs.map((tab, index) => {
        const muiTab = (
          <MuiTab
            key={index}
            aria-controls={`${idPrefix}-P-${tab.id}`}
            disabled={tab.disabled}
            icon={tab.icon ? <Icon name={tab.icon} /> : undefined}
            id={`${idPrefix}-T-${tab.id}`}
            label={
              <>
                {tab.label}
                {tab.tooltip && !tab.disabled && (
                  <Tooltip title={tab.tooltip} arrow placement='top-start'>
                    <span style={{ position: 'absolute', inset: 0 }} />
                  </Tooltip>
                )}
              </>
            }
            sx={tabStyles}
            value={tab.id}
          />
        );

        return tab.disabled ? (
          <Tooltip title={tab.tooltip} key={index} arrow placement='top-start'>
            <span style={{ display: 'inline-flex' }}>{muiTab}</span>
          </Tooltip>
        ) : (
          muiTab
        );
      }),
    [idPrefix, tabs]
  );

  return (
    <Box sx={{ width: '100%', ...sx }}>
      <Box sx={tabHeaderProps} className='tab-header'>
        <MuiTabs
          onChange={(unused, value: string) => setTab(value)}
          sx={{ minHeight: theme.spacing(4.5) }}
          slotProps={{
            indicator: {
              style: {
                background: theme.palette.TwClrBgBrand,
                height: '4px',
              },
            },
          }}
          value={selectedTab}
          variant={'scrollable'}
        >
          {renderedTabs}
        </MuiTabs>
      </Box>
      {children}
      {tabs.map((tab, index) => (
        <TabPanel
          key={index}
          aria-labelledby={`${idPrefix}-T-${tab.id}`}
          className='MuiTabPanel-root'
          hidden={tab.id !== selectedTab}
          id={`${idPrefix}-P-${tab.id}`}
          role='tabpanel'
          sx={tabPanelStyles}
        >
          {tab.id === selectedTab && tab.children}
        </TabPanel>
      ))}
    </Box>
  );
};

export default Tabs;
