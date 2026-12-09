// The light / dark switch in the header: a sun on the light page that turns away to a moon on the dark one.
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" class={dark ? 'themeBtn dark' : 'themeBtn'} onClick={onToggle} title={label} aria-label={label}>
      <Sun className="sun" aria-hidden="true" />
      <Moon className="moon" aria-hidden="true" />
    </button>
  );
}
