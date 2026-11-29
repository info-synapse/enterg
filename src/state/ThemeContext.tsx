import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Theme = 'system' | 'dark' | 'light';
export type VisualColor = 'default' | 'blue' | 'green';
export type NavGroup = 'mine' | 'top' | 'sports';
type Preferences = { theme: Theme; color: VisualColor; collapsed: Record<NavGroup, boolean> };
const defaults: Preferences = { theme: 'system', color: 'default', collapsed: { mine: false, top: false, sports: false } };
const cookieName = 'enterg-ui-preferences';
function read(): Preferences {
  try {
    const raw = document.cookie.split(';').map(s => s.trim()).find(s => s.startsWith(`${cookieName}=`));
    const value = raw ? JSON.parse(decodeURIComponent(raw.slice(cookieName.length + 1))) : {};
    const legacy = raw ? null : localStorage.getItem('enterg-theme');
    return { theme: ['system', 'dark', 'light'].includes(value.theme ?? legacy) ? value.theme ?? legacy : 'system',
      color: ['default', 'blue', 'green'].includes(value.color) ? value.color : 'default',
      collapsed: { mine: value.collapsed?.mine === true, top: value.collapsed?.top === true, sports: value.collapsed?.sports === true } };
  } catch { return defaults; }
}
const Ctx = createContext({ theme: 'system' as Theme, setTheme: (_: Theme) => {}, color: 'default' as VisualColor,
  setColor: (_: VisualColor) => {}, collapsed: defaults.collapsed, toggleGroup: (_: NavGroup) => {} });
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(read);
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', prefs.theme);
    root.setAttribute('data-visual-color', prefs.color);
    try {
      document.cookie = `${cookieName}=${encodeURIComponent(JSON.stringify(prefs))}; Path=/; Max-Age=1728000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
      localStorage.removeItem('enterg-theme');
    } catch { /* Preferences still work for this visit when storage is unavailable. */ }
  }, [prefs]);
  return <Ctx.Provider value={{ theme: prefs.theme, setTheme: theme => setPrefs(p => ({ ...p, theme })),
    color: prefs.color, setColor: color => setPrefs(p => ({ ...p, color })), collapsed: prefs.collapsed,
    toggleGroup: group => setPrefs(p => ({ ...p, collapsed: { ...p.collapsed, [group]: !p.collapsed[group] } })) }}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
