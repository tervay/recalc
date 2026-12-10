import { Link, useLocation } from 'react-router';
import CarbonTimingBelt from '~icons/carbon/timing-belt';
import EmojioneMonotoneChains from '~icons/emojione-monotone/chains';
import Fa7SolidGears from '~icons/fa7-solid/gears';
import Disc3Icon from '~icons/lucide/disc-3';
import Home from '~icons/lucide/home';
import InfoIcon from '~icons/lucide/info';
import MoveVerticalIcon from '~icons/lucide/move-vertical';
import RatioIcon from '~icons/lucide/ratio';
import RotateCwIcon from '~icons/lucide/rotate-cw';
import SearchIcon from '~icons/lucide/search';
import ZapIcon from '~icons/lucide/zap';
import StreamlineUltimateFactoryIndustrialRobotArm1 from '~icons/streamline-ultimate/factory-industrial-robot-arm-1';

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '~/components/ui/sidebar';
import type { MessageKey } from '~/i18n/i18n';
import { useT } from '~/i18n/react';

interface SidebarLink {
  titleKey: MessageKey;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
}

const calculatorLinks: SidebarLink[] = [
  { titleKey: 'Belt Calculator', url: '/belts', icon: CarbonTimingBelt },
  {
    titleKey: 'Chain Calculator',
    url: '/chains',
    icon: EmojioneMonotoneChains,
  },
  {
    titleKey: 'Linear Mechanism Calculator',
    url: '/linear',
    icon: MoveVerticalIcon,
  },
  {
    titleKey: 'Arm Calculator',
    url: '/arm',
    icon: StreamlineUltimateFactoryIndustrialRobotArm1,
  },
  { titleKey: 'Flywheel Calculator', url: '/flywheel', icon: Disc3Icon },
  {
    titleKey: 'Ratio Finder',
    url: '/ratio-finder',
    icon: SearchIcon,
  },
  {
    titleKey: 'Ratio Calculator',
    url: '/ratio',
    icon: RatioIcon,
  },
  { titleKey: 'Gears Calculator', url: '/gears', icon: Fa7SolidGears },
  { titleKey: 'Intake Calculator', url: '/intake', icon: RotateCwIcon },
];

const informationLinks: SidebarLink[] = [
  { titleKey: 'Motors', url: '/motors', icon: ZapIcon },
  { titleKey: 'About', url: '/about', icon: InfoIcon },
];

export function AppSidebar() {
  const location = useLocation();
  const t = useT();
  const currentPath = location.pathname;

  function isActive(url: string) {
    if (url === '/') {
      return currentPath === '/';
    }
    return currentPath.startsWith(url);
  }

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={isActive('/')}
              render={
                <Link to="/">
                  <Home className="size-4" />
                  <span>{t('Home')}</span>
                </Link>
              }
            />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('Calculators')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {calculatorLinks.map((link) => {
                const Icon = link.icon;
                const title = t(link.titleKey);
                return (
                  <SidebarMenuItem key={link.url}>
                    <SidebarMenuButton
                      isActive={isActive(link.url)}
                      tooltip={title}
                      render={
                        <Link to={link.url}>
                          <Icon className="size-4" />
                          <span>{title}</span>
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>{t('Information')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {informationLinks.map((link) => {
                const Icon = link.icon;
                const title = t(link.titleKey);
                return (
                  <SidebarMenuItem key={link.url}>
                    <SidebarMenuButton
                      isActive={isActive(link.url)}
                      tooltip={title}
                      render={
                        <Link to={link.url}>
                          <Icon className="size-4" />
                          <span>{title}</span>
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
