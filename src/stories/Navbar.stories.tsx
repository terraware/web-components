import React from 'react';

import { Story } from '@storybook/react';

import Button from '../components/Button/Button';
import NavFooter from '../components/Navbar/NavFooter';
import NavItem from '../components/Navbar/NavItem';
import NavSection from '../components/Navbar/NavSection';
import Navbar, { Props as NavbarProps } from '../components/Navbar/Navbar';
import SubNavbar from '../components/Navbar/SubNavbar';

export default {
  title: 'Navbar',
  component: Navbar,
  argTypes: {
    backgroundTransparent: false,
  },
};

const Template = (args: NavbarProps & { title?: boolean }) => {
  const [selectedItem, setSelectedItem] = React.useState('accessions');

  const showNavbar = () => undefined;

  return (
    <Navbar setShowNavBar={showNavbar} backgroundTransparent={args.backgroundTransparent}>
      {args.title && <NavSection title='Account' separator={false} />}
      <NavItem label='Home' icon='home' selected={selectedItem === 'home'} onClick={() => setSelectedItem('home')} />
      <NavItem
        label='Species'
        icon='species'
        selected={selectedItem === 'species'}
        onClick={() => setSelectedItem('species')}
      />
      <NavSection />
      <NavItem label='Seeds' icon='seeds'>
        <SubNavbar>
          <NavItem
            label='Dashboard'
            selected={selectedItem === 'seeds-dashboard'}
            onClick={() => setSelectedItem('seeds-dashboard')}
          />
          <NavItem
            label='Accessions'
            selected={selectedItem === 'accessions'}
            onClick={() => setSelectedItem('accessions')}
          />
          <NavItem
            label='Monitoring'
            selected={selectedItem === 'monitoring'}
            onClick={() => setSelectedItem('monitoring')}
          />
        </SubNavbar>
      </NavItem>
      <NavItem label='Seedlings' icon='iconSeedling'>
        <SubNavbar>
          <NavItem
            label='Inventory'
            selected={selectedItem === 'inventory'}
            onClick={() => setSelectedItem('inventory')}
          />
          <NavItem
            label='Withdrawal Log'
            selected={selectedItem === 'withdrawallog'}
            onClick={() => setSelectedItem('withdrawallog')}
          />
        </SubNavbar>
      </NavItem>
      <NavSection title='Settings' />
      <NavItem
        label='Organization'
        icon='organizationNav'
        selected={selectedItem === 'organization'}
        onClick={() => setSelectedItem('organization')}
      />
      <NavItem
        label='People'
        icon='peopleNav'
        selected={selectedItem === 'people'}
        onClick={() => setSelectedItem('people')}
        disabled
      />
      <NavItem label='Locations' icon='seedbankNav'>
        <SubNavbar>
          <NavItem
            label='Seed Bank'
            selected={selectedItem === 'seedbank'}
            onClick={() => setSelectedItem('seedbank')}
            disabled
          />
          <NavItem
            label='Nurseries'
            selected={selectedItem === 'nurseries'}
            onClick={() => setSelectedItem('nurseries')}
          />
          <NavItem
            label='Planting Sites'
            selected={selectedItem === 'plantingsites'}
            onClick={() => setSelectedItem('plantingsites')}
          />
        </SubNavbar>
      </NavItem>
      <NavSection />
      <NavItem label='Contact Us' href={'mailto:hello@world.com'} />
      <NavItem
        label={
          <Button
            label='Logout'
            type='productive'
            priority='primary'
            size='small'
            disabled={false}
            onClick={() => {
              window.alert('nav click');
            }}
          />
        }
      />
    </Navbar>
  );
};

const WithoutTitle: Story<NavbarProps> = (args) => <Template {...args} />;
const WithTitle: Story<NavbarProps> = (args) => <Template {...args} title={true} />;

export const Default = WithoutTitle.bind({});

export const Title = WithTitle.bind({});

const FooterExample = () => {
  const [selectedItem, setSelectedItem] = React.useState('home');

  return (
    <Navbar setShowNavBar={() => undefined}>
      <NavSection title='Workspace' separator={false} />
      {['Home', 'Species', 'Seeds', 'Seedlings', 'Planting sites', 'Reports'].map((label) => (
        <NavItem
          key={label}
          label={label}
          selected={selectedItem === label.toLowerCase()}
          onClick={() => setSelectedItem(label.toLowerCase())}
        />
      ))}
      <NavFooter>
        <NavSection title='Account' />
        <NavItem label='Help' isFooter selected={selectedItem === 'help'} onClick={() => setSelectedItem('help')} />
        <NavItem
          label='Sign out'
          isFooter
          selected={selectedItem === 'sign out'}
          onClick={() => setSelectedItem('sign out')}
        />
      </NavFooter>
    </Navbar>
  );
};

export const WithFooter = () => <FooterExample />;

export const WithFooterShortViewport = () => (
  <div
    style={{
      height: 320,
      position: 'relative',
      transform: 'translateZ(0)',
      border: '1px solid #ccc',
      overflow: 'hidden',
    }}
  >
    <FooterExample />
  </div>
);
