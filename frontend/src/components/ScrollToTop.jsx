import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// React Router changes the page but keeps the old scroll position.
// This puts every new page at the top, like a normal website.
// location.key changes on every click, so a link to the page you are already on also scrolls up.
const ScrollToTop = () => {
  const { pathname, hash, key } = useLocation()

  useEffect(() => {
    // a link like /page#section should land on that section instead of the top
    if (hash) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (target) {
        target.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash, key])

  return null
}

export default ScrollToTop
