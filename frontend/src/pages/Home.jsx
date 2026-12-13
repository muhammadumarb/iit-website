import React from 'react'
import AboutSection from '../components/Home/AboutSection'
import PopularCourses from '../components/Home/PopularCourses'
import SuccessStories from '../components/Home/SuccessStories'
import Slider from '../components/Home/Slider'
import ContactSection from '../components/Home/ContactSection'

const Home = () => (
  <main className="min-w-0 overflow-hidden bg-cloud">
    <Slider />
    <AboutSection />
    <PopularCourses />
    {/* <Stats /> */}
    <SuccessStories />
    <ContactSection />
  </main>
)

export default Home
