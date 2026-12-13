import { useState } from 'react'

const KEY = 'theme'

// The page already has (or has not) the "dark" class when React starts, because index.html sets it
// before the first paint. This hook only reads it and lets the button switch it.
export const useTheme = () => {
  const [theme, setTheme] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // private mode: the choice just will not be remembered
    }
    setTheme(next)
  }

  return { theme, toggle }
}
