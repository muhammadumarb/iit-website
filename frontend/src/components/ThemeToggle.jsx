import { FaMoon, FaSun } from 'react-icons/fa'
import { useTheme } from '../hooks/useTheme'

// Sun/moon button in the navbar. Dark mode is switched with a class on <html>, see index.css.
const ThemeToggle = ({ className = '' }) => {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
      className={`flex h-11 w-11 items-center justify-center rounded-lg border border-[#65D9B5]/40 text-[#65D9B5] transition hover:bg-[#269079]/20 ${className}`}
    >
      {dark ? <FaSun className="text-lg" /> : <FaMoon className="text-lg" />}
    </button>
  )
}

export default ThemeToggle
