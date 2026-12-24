import { LazyAccountSlot } from '@/components/account/lazy';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { Container } from '@/components/ui/Container';
import { Logo } from './Logo';
import { MobileNav } from './MobileNav';
import { MobileNavPanel } from './MobileNavPanel';
import { NavLink } from './NavLink';
import { ToolsMenu } from './ToolsMenu';
import { ToolsMenuPanel } from './ToolsMenuPanel';

/**
 * Sticky site header. ≥1024px: logo, Tools, Calculators, Blog, search field, theme. 768–1023px:
 * search becomes an icon. <768px: logo, search icon and the menu drawer. Preview builds add Sign in or
 * the user menu.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
      <Container className="flex h-16 items-center gap-2">
        <Logo className="mr-3" />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          <ToolsMenu>
            <ToolsMenuPanel />
          </ToolsMenu>
          <NavLink href="/calculators/">Calculators</NavLink>
          <NavLink href="/blog/">Blog</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <div className="hidden w-72 lg:block">
            <SearchTrigger variant="field" />
          </div>
          <div className="lg:hidden">
            <SearchTrigger variant="icon" />
          </div>
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          {LazyAccountSlot && <LazyAccountSlot />}
          <div className="md:hidden">
            <MobileNav>
              <MobileNavPanel />
            </MobileNav>
          </div>
        </div>
      </Container>
    </header>
  );
}
