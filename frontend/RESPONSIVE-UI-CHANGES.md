# IIT responsive UI update

This update targets the public homepage and shared navigation/footer without changing API calls, routes, authentication, or existing business logic.

## Changes

- Added a mobile-first responsive layer in `src/index.css`.
- Added stable layout hooks to the navbar, hero slider, About, Popular Courses, Stats, Success Stories, Contact, and Footer components.
- Reduced the hero slider's mobile height and typography, kept its arrows inside the slider, and protected the text from arrow overlap.
- Made the course grid use one column on narrow phones, two columns on larger phones/tablets, and wider grids on desktop.
- Made About and Contact layouts stack cleanly on mobile and adjusted spacing, form width, and button sizing.
- Kept the Success Stories heading centered and made the story cards fit one-at-a-time on phones with touch scrolling and accessible previous/next controls.
- Improved footer and mobile navigation spacing and overflow handling.
- Updated page title and description metadata.

## Test checklist

After installing dependencies, run:

```bash
npm ci
npm run build
```

Then test the homepage at these viewport widths in browser devtools:

- 320px and 375px: narrow phones
- 390px and 430px: common phones
- 768px: tablet portrait
- 1024px: tablet landscape / small laptop
- 1440px: desktop

Check the hero arrows, mobile menu, course cards, success-story carousel, contact form, and footer. Confirm there is no horizontal page scrolling at any width.

A production build and live browser/device test could not be completed in the editing environment because dependency installation timed out. The original routes and API integration were left unchanged.
