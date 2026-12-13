import React from 'react'
import Navbar from './components/Layout/Navbar/Navbar';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import {
  FaTachometerAlt, FaUsers, FaClipboardList, FaBookOpen, FaCalendarAlt, FaEnvelope,
  FaHandHoldingHeart, FaCertificate, FaQuoteRight, FaUser, FaMoneyBillWave, FaFileInvoiceDollar, FaCalendarCheck, FaAward,
} from 'react-icons/fa'
import Home from './pages/Home';
import About from './pages/About';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Admission from './pages/Admissions';
import VerifyCertificate from './pages/VerifiyCertificate';
import Stories from './pages/Stories';
import Events from './pages/Events';
import Donate from './pages/Donate';
import DonationResult from './pages/DonationResult';
import LMS from './pages/LMS';
import Login from './pages/Login';
import Register from './pages/Register';
import Footer from './components/Layout/Footer/Footer';
import Poppap from './components/Layout/Footer/Poppap/Poppap';
import SlideAction from './components/Layout/SideAction/SideAction';
import WhatsAppButton from './components/Layout/WhatsAppButton/WhatsAppButton.jsx';
import ProtectedRoute from './components/ProtectedRoute';
import ScrollToTop from './components/ScrollToTop';
import PortalLayout from './components/portal/PortalLayout';

import AdminOverview from './pages/admin/AdminOverview';
import AdminUsers from './pages/admin/AdminUsers';
import AdminAdmissions from './pages/admin/AdminAdmissions';
import AdminCourses from './pages/admin/AdminCourses';
import AdminEvents from './pages/admin/AdminEvents';
import AdminContacts from './pages/admin/AdminContacts';
import AdminDonations from './pages/admin/AdminDonations';
import AdminCertificates from './pages/admin/AdminCertificates';
import AdminStories from './pages/admin/AdminStories';
import StudentOverview from './pages/student/StudentOverview';
import StudentCourses from './pages/student/StudentCourses';
import StudentApplications from './pages/student/StudentApplications';
import StudentProfile from './pages/student/StudentProfile';
import StudentFees from './pages/student/StudentFees';
import StudentEvents from './pages/student/StudentEvents';
import AdminEventRequests from './pages/admin/AdminEventRequests';
import FeeAlert from './pages/student/FeeAlert';
import AdminVouchers from './pages/admin/AdminVouchers';
import VoucherView from './pages/VoucherView';
import CertificatePage from './pages/CertificatePage';
import StudentCertificates from './pages/student/StudentCertificates';

const adminLinks = [
  { to: '/admin', label: 'Dashboard', icon: FaTachometerAlt, end: true },
  { to: '/admin/users', label: 'Users', icon: FaUsers },
  { to: '/admin/admissions', label: 'Admissions', icon: FaClipboardList },
  { to: '/admin/courses', label: 'Courses', icon: FaBookOpen },
  { to: '/admin/vouchers', label: 'Fee vouchers', icon: FaFileInvoiceDollar },
  { to: '/admin/events', label: 'Events', icon: FaCalendarAlt },
  { to: '/admin/event-requests', label: 'Event requests', icon: FaCalendarCheck },
  { to: '/admin/contacts', label: 'Messages', icon: FaEnvelope },
  { to: '/admin/donations', label: 'Donations', icon: FaHandHoldingHeart },
  { to: '/admin/certificates', label: 'Certificates', icon: FaCertificate },
  { to: '/admin/stories', label: 'Stories', icon: FaQuoteRight },
]

const studentLinks = [
  { to: '/student', label: 'Dashboard', icon: FaTachometerAlt, end: true },
  { to: '/student/courses', label: 'Courses', icon: FaBookOpen },
  { to: '/student/events', label: 'Events', icon: FaCalendarAlt },
  { to: '/student/fees', label: 'Fees', icon: FaMoneyBillWave },
  { to: '/student/certificates', label: 'Certificates', icon: FaAward },
  { to: '/student/applications', label: 'Applications', icon: FaClipboardList },
  { to: '/student/profile', label: 'Profile', icon: FaUser },
]

const App = () => {
  // The portals have their own layout, so the marketing extras are hidden there.
  const { pathname } = useLocation()
  const inPortal = pathname.startsWith('/admin') || pathname.startsWith('/student')
  // the certificate page is a clean, printable page: no footer, pop-ups or floating buttons
  const bare = inPortal || pathname.startsWith('/certificate/')

  return (
    <div>
      <ScrollToTop />
      <Navbar/>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/:id" element={<CourseDetail />} />
        <Route path="/admission" element={<ProtectedRoute><Admission /></ProtectedRoute>} />
        <Route path="/verify-certificate" element={<VerifyCertificate />} />
        <Route path="/certificate/:number" element={<CertificatePage />} />
        <Route path="/stories" element={<Stories />} />
        <Route path="/events" element={<Events />} />
        <Route path="/donate" element={<Donate />} />
        <Route path="/donate/result" element={<DonationResult />} />
        <Route path="/lms" element={<LMS/>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/admin" element={<ProtectedRoute role="admin"><PortalLayout title="Admin portal" links={adminLinks} /></ProtectedRoute>}>
          <Route index element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="admissions" element={<AdminAdmissions />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="vouchers" element={<AdminVouchers />} />
          <Route path="vouchers/:id" element={<VoucherView />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="event-requests" element={<AdminEventRequests />} />
          <Route path="contacts" element={<AdminContacts />} />
          <Route path="donations" element={<AdminDonations />} />
          <Route path="certificates" element={<AdminCertificates />} />
          <Route path="stories" element={<AdminStories />} />
        </Route>

        <Route path="/student" element={<ProtectedRoute role="user"><PortalLayout title="Student portal" links={studentLinks} top={<FeeAlert />} /></ProtectedRoute>}>
          <Route index element={<StudentOverview />} />
          <Route path="courses" element={<StudentCourses />} />
          <Route path="events" element={<StudentEvents />} />
          <Route path="fees" element={<StudentFees />} />
          <Route path="fees/:id" element={<VoucherView />} />
          <Route path="certificates" element={<StudentCertificates />} />
          <Route path="applications" element={<StudentApplications />} />
          <Route path="profile" element={<StudentProfile />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!bare && <Poppap/>}
      {!bare && <WhatsAppButton/>}
      {!bare && <SlideAction/>}
      {!bare && <Footer/>}
    </div>
  )
}

export default App
