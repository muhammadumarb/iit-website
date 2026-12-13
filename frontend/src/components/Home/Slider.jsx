import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const slides = [
  {
    eyebrow: 'Admissions open',
    before: 'Build a career in',
    accent: 'technology',
    after: 'you can be proud of.',
    text: 'Practical IT courses, experienced trainers and certificates that employers can verify online.',
    button: 'Explore Courses',
    to: '/courses',
    image: '/images/slide-1.webp',
    position: 'center 42%',
  },
  {
    eyebrow: 'New batch starting soon',
    before: 'Learn skills that',
    accent: 'get you hired',
    after: 'faster.',
    text: 'Choose your course, pick your class timing and apply online in just a few steps.',
    button: 'Apply Now',
    to: '/admission',
    image: '/images/slide-2.webp',
    position: 'center 48%',
  },
  {
    eyebrow: 'Verified certificates',
    before: 'Turn your learning into',
    accent: 'real proof',
    after: 'of your skills.',
    text: 'Build practical skills and let employers verify your IIT certificate online.',
    button: 'Verify Certificate',
    to: '/verify-certificate',
    image: '/images/slide-3.webp',
    position: 'center 45%',
  },
]

const Arrow = ({ direction, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={direction === 'previous' ? 'Previous slide' : 'Next slide'}
    className="absolute top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/35 bg-[#071A20]/65 text-2xl  text-white shadow-lg backdrop-blur-md transition hover:border-[#65D9B5] hover:bg-[#269079] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D9B5] sm:h-12 sm:w-12"
    style={direction === 'previous' ? { left: 'clamp(10px, 2vw, 26px)' } : { right: 'clamp(10px, 2vw, 26px)' }}
  >
    {direction === 'previous' ? '‹' : '›'}
  </button>
)

const HeroSlider = () => {
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)
  const [touchStart, setTouchStart] = useState(null)

  const go = useCallback((step) => {
    setCurrent((index) => (index + step + slides.length) % slides.length)
  }, [])

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => go(1), 6500)
    return () => window.clearInterval(timer)
  }, [go, paused])

  const handleTouchEnd = (event) => {
    if (touchStart === null) return
    const difference = touchStart - event.changedTouches[0].clientX
    if (Math.abs(difference) > 45) go(difference > 0 ? 1 : -1)
    setTouchStart(null)
  }

  return (
    <section className="px-3 pb-7 pt-3 sm:px-5 lg:px-8">
      <div
        className="hero-slider home-hero-slider group relative mx-auto min-h-[540px] max-w-[1600px] overflow-hidden rounded-[22px] bg-[#071A20] text-3xl  shadow-2xl shadow-black/30 sm:min-h-[590px] sm:rounded-[28px] lg:min-h-[650px] lg:h-[min(76svh,780px)]"
        role="region"
        aria-roledescription="carousel"
        aria-label="IIT highlights"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
        }}
        onTouchStart={(event) => setTouchStart(event.touches[0].clientX)}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="home-hero-track flex h-full min-h-[540px] transition-transform duration-700 ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:transition-none sm:min-h-[590px] lg:min-h-0"
          style={{ transform: `translateX(-${current * 100}%)` }}
        >
          {slides.map((slide, index) => {
            const Heading = index === 0 ? 'h1' : 'h2'
            return (
              <article
                key={slide.eyebrow}
                className="home-hero-slide relative flex min-h-[540px] w-full shrink-0 items-center bg-cover bg-center sm:min-h-[590px] lg:min-h-0"
                style={{ backgroundImage: `url(${slide.image})`, backgroundPosition: slide.position }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${slides.length}`}
                aria-hidden={index !== current}
              >
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#06191f]/95 via-[#0b2830]/80 to-[#0b2830]/20" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#06191f]/65 via-transparent to-[#06191f]/10" />
                <div className="home-hero-content relative z-10 mx-auto w-full max-w-[1440px] px-14 pb-24 pt-12 text-white sm:px-20 sm:pb-28 lg:px-24 lg:py-20">
                  <div className="max-w-3xl">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#65D9B5]/40 bg-[#071A20]/55 px-4 py-2 text-xs font-bold uppercase tracking-[.12em] text-[#9CF0D4] shadow-lg backdrop-blur-md sm:text-sm">
                      <span className="h-2 w-2 rounded-full bg-[#F2C14E] shadow-[0_0_12px_#F2C14E]" />
                      {slide.eyebrow}
                    </span>
                    <Heading className="mt-6 max-w-3xl font-['Fraunces',serif] text-[clamp(2.25rem,6.2vw,5.25rem)] font-semibold leading-[1.04] tracking-tight drop-shadow-lg">
                      {slide.before}{' '}
                      <em className="text-[#65D9B5]">{slide.accent}</em>{' '}
                      {slide.after}
                    </Heading>
                    <p className="mt-5 max-w-xl text-sm leading-7 text-white/85 drop-shadow sm:text-lg sm:leading-8">
                      {slide.text}
                    </p>
                    <Link
                      to={slide.to}
                      tabIndex={index === current ? 0 : -1}
                      className="mt-7 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#269079] px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-[#071A20]/30 transition hover:-translate-y-0.5 hover:bg-[#65D9B5] hover:text-[#09252A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#183D43] sm:mt-9 sm:px-8 sm:text-base"
                    >
                      {slide.button} <span className="ml-2" aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <Arrow direction="previous" onClick={() => go(-1)} />
        <Arrow direction="next" onClick={() => go(1)} />

        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-5 pb-5 text-white sm:px-8 sm:pb-7 lg:px-10">
          <span className="text-xs font-semibold tracking-[.18em] text-white/80 sm:text-sm">
            0{current + 1} <span className="mx-1 text-white/40">/</span> 0{slides.length}
          </span>
          <div className="flex items-center gap-2" aria-label="Choose a slide">
            {slides.map((slide, index) => (
              <button
                key={slide.eyebrow}
                type="button"
                onClick={() => setCurrent(index)}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={index === current ? 'true' : undefined}
                className={`hero-slider-dot h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D9B5] ${index === current ? 'w-6 bg-[#65D9B5]' : 'w-2 bg-white/45 hover:bg-white/80'}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default HeroSlider
