import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useFetch } from '../../hooks/useFetch'
import { assetUrl } from '../../lib/api'
import { Spinner, ErrorBox } from '../ui/States'

const initials = (name = '') => name.split(' ').map((word) => word[0]).join('').slice(0, 2)

const StoryArrow = ({ direction, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={direction === 'previous' ? 'Previous success story' : 'Next success story'}
    className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/20 bg-[#102D35]/90 text-2xl text-white shadow-lg backdrop-blur transition hover:border-[#65D9B5] hover:bg-[#269079] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D9B5] sm:h-12 sm:w-12"
  >
    {direction === 'previous' ? '‹' : '›'}
  </button>
)

const Carousel = ({ stories }) => {
  const railRef = useRef(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [visibleCount, setVisibleCount] = useState(() => (window.innerWidth >= 1024 ? 3 : window.innerWidth >= 768 ? 2 : 1))
  const total = stories.length
  const maxIndex = Math.max(0, total - visibleCount)

  useEffect(() => {
    const updateVisibleCount = () => {
      const count = window.innerWidth >= 1024 ? 3 : window.innerWidth >= 768 ? 2 : 1
      setVisibleCount(count)
      setActiveIndex((current) => Math.min(current, Math.max(0, total - count)))
    }
    window.addEventListener('resize', updateVisibleCount)
    return () => window.removeEventListener('resize', updateVisibleCount)
  }, [total])

  const getStep = useCallback(() => {
    const rail = railRef.current
    const firstCard = rail?.firstElementChild
    return firstCard ? firstCard.getBoundingClientRect().width : 0
  }, [])

  const goTo = useCallback((index) => {
    const rail = railRef.current
    if (!rail || !total) return
    const nextIndex = (index + maxIndex + 1) % (maxIndex + 1)
    const step = getStep()
    setActiveIndex(nextIndex)
    rail.scrollTo({ left: nextIndex * step, behavior: 'smooth' })
  }, [getStep, maxIndex])

  const syncIndex = () => {
    const rail = railRef.current
    const step = getStep()
    if (!rail || !step) return
    setActiveIndex(Math.min(maxIndex, Math.round(rail.scrollLeft / step)))
  }

  useEffect(() => {
    if (paused || total < 2 || maxIndex < 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        const next = (current + 1) % (maxIndex + 1)
        const rail = railRef.current
        const step = getStep()
        if (rail && step) rail.scrollTo({ left: next * step, behavior: 'smooth' })
        return next
      })
    }, 6000)
    return () => window.clearInterval(timer)
  }, [getStep, maxIndex, paused, total])

  return (
    <section
      id="stories"
      className="success-stories relative isolate overflow-hidden bg-[#071A20] text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[url('/images/iit-students.webp')] bg-cover bg-center opacity-30" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-[#071A20]/95 via-[#0B222A]/95 to-[#071A20]/98" />
      <div aria-hidden="true" className="absolute -left-32 top-20 -z-10 h-72 w-72 rounded-full bg-[#269079]/15 blur-3xl" />
      <div aria-hidden="true" className="absolute -right-32 bottom-0 -z-10 h-80 w-80 rounded-full bg-[#1D6B80]/15 blur-3xl" />

      <div className="home-stories-inner mx-auto max-w-[1320px] px-4 py-16 sm:px-6 sm:py-20 lg:px-10 lg:py-24">
        <header className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#65D9B5]/25 bg-white/[.06] px-4 py-1.5 text-xs font-bold uppercase tracking-[.18em] text-[#8BE5C7]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#65D9B5]" /> Our learners
          </span>
          <h2 className="mt-4 font-['Fraunces',serif] text-[clamp(2rem,5vw,3.6rem)] font-semibold leading-tight tracking-tight text-white">
            Success <em className="text-[#65D9B5]">Stories</em>
          </h2>
          <p className="mt-3 text-sm leading-7 text-[#B8CBCB] sm:text-base">
            Real students, real progress, and new opportunities built through practical learning.
          </p>
        </header>

        <div className="relative mt-10 sm:mt-12">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-12 items-center justify-start bg-gradient-to-r from-[#071A20]/60 to-transparent lg:flex">
            <div className="pointer-events-auto"><StoryArrow direction="previous" onClick={() => goTo(activeIndex - 1)} /></div>
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-12 items-center justify-end bg-gradient-to-l from-[#071A20]/60 to-transparent lg:flex">
            <div className="pointer-events-auto"><StoryArrow direction="next" onClick={() => goTo(activeIndex + 1)} /></div>
          </div>

          <div
            ref={railRef}
            className="story-rail -mx-1 flex snap-x snap-mandatory gap-0 overflow-x-auto scroll-smooth px-1 pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="region"
            aria-roledescription="carousel"
            aria-label="Student success stories"
            onScroll={syncIndex}
          >
            {stories.map((story) => (
              <div key={story._id} className="w-full shrink-0 snap-start px-2 md:w-1/2 lg:w-1/3">
                <figure className="flex h-full min-h-[290px] flex-col justify-between rounded-[24px] border border-white/10 bg-[#102A33]/85 p-6 shadow-[0_18px_55px_rgba(0,0,0,.22)] backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-[#65D9B5]/45 hover:bg-[#12333B]/95 sm:min-h-[315px] sm:p-7">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span aria-hidden="true" className="font-['Fraunces',serif] text-6xl leading-[.7] text-[#65D9B5]">“</span>
                      <span className="rounded-full border border-[#F2C14E]/20 bg-[#F2C14E]/10 px-3 py-1 text-xs font-bold tracking-wide text-[#F5D477]">IIT learner</span>
                    </div>
                    <blockquote className="mt-4 text-base leading-7 text-[#E3EFED] sm:text-[17px]">
                      {story.quote}
                    </blockquote>
                  </div>
                  <figcaption className="mt-7 flex items-center gap-3.5 border-t border-white/10 pt-5">
                    {story.photo ? (
                      <img
                        src={assetUrl(story.photo)}
                        alt={story.name}
                        loading="lazy"
                        className="h-14 w-14 shrink-0 rounded-full border-2 border-[#65D9B5]/60 object-cover"
                      />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-[#65D9B5]/50 bg-gradient-to-br from-[#269079] to-[#12333B] font-bold text-white">
                        {initials(story.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <b className="block truncate text-base text-white">{story.name}</b>
                      <span className="mt-1 inline-block max-w-full truncate rounded-full bg-[#65D9B5]/10 px-2.5 py-1 text-xs font-semibold text-[#8BE5C7]">
                        {story.course}
                      </span>
                      <span className="mt-1 block text-sm tracking-[3px] text-[#F2C14E]" aria-label="5 out of 5 stars">★★★★★</span>
                    </div>
                  </figcaption>
                </figure>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-center gap-4 lg:hidden">
            <StoryArrow direction="previous" onClick={() => goTo(activeIndex - 1)} />
            <span className="min-w-14 text-center text-xs font-semibold tabular-nums text-[#B8CBCB]">{activeIndex + 1} / {total}</span>
            <StoryArrow direction="next" onClick={() => goTo(activeIndex + 1)} />
          </div>
        </div>

        <div className="mt-5 flex justify-center gap-2" aria-label="Story position">
          {Array.from({ length: maxIndex + 1 }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show story ${index + 1}`}
              aria-current={activeIndex === index ? 'true' : undefined}
              className={`story-slider-dot h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D9B5] ${activeIndex === index ? 'w-6 bg-[#65D9B5]' : 'w-2 bg-white/30 hover:bg-white/60'}`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

const SuccessStories = () => {
  const state = useFetch('/api/stories')
  const stories = state.data?.data || []

  if (state.loading || state.error || stories.length === 0) {
    return (
      <section id="stories" className="relative isolate overflow-hidden bg-[#071A20] text-white">
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[url('/images/iit-students.webp')] bg-cover bg-center opacity-20" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#071A20]/95" />
        <div className="home-stories-inner mx-auto max-w-[1320px] px-4 py-16 text-center sm:px-6 sm:py-20 lg:px-10 lg:py-24">
          <span className="text-xs font-bold uppercase tracking-[.18em] text-[#8BE5C7]">Our learners</span>
          <h2 className="mt-3 font-['Fraunces',serif] text-[clamp(2rem,5vw,3.6rem)] font-semibold text-white">
            Success <em className="text-[#65D9B5]">Stories</em>
          </h2>
          <p className="mt-3 text-sm text-[#B8CBCB] sm:text-base">Real students, real progress, and new opportunities.</p>
          <div className="mx-auto mt-10 max-w-2xl">
            {state.loading && <Spinner label="Loading student stories…" />}
            {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
            {!state.loading && !state.error && (
              <p className="rounded-2xl border border-dashed border-white/20 bg-white/[.04] px-6 py-12 text-center text-[#B8CBCB]">
                Student stories will appear here soon.
              </p>
            )}
          </div>
        </div>
      </section>
    )
  }

  return <Carousel stories={stories} />
}

export default SuccessStories
