
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../../context/AuthContext";
import { homeFor } from "../../ProtectedRoute";
import logo from "../../../assets/logo.png";
import ThemeToggle from "../../ThemeToggle";

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    setMenuOpen(false);
    await logout();
    toast.success("You have been logged out");
    navigate("/");
  };

  const linkStyle = ({ isActive }) =>
    `block rounded-lg px-3 py-3 text-sm lg:text-base 2xl:px-4 font-semibold transition-all duration-300 ${
      isActive
        ? "bg-[#269079]/20 text-[#65D9B5]"
        : "text-slate-200 hover:bg-[#269079]/15 hover:text-[#65D9B5]"
    }`;

  return (
    <header className="site-navbar sticky top-0 z-50 w-full bg-[#183D43] shadow-lg">

      <nav className="site-navbar-inner mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 lg:px-8">

        {/* Logo */}
        <NavLink
          to="/"
          className="site-brand flex min-w-0 items-center gap-3"
          onClick={() => setMenuOpen(false)}
        >
          <div className="flex h-11 w-12 items-center justify-center rounded-lg border-2 border-[#65D9B5] text-lg font-extrabold text-[#65D9B5]">
            <img src={logo} alt="" />
          </div>

          <div className="site-brand-copy min-w-0">
            <h3 className="text-base font-bold text-white">
              Institute Of
            </h3>
            <p className="text-sm font-semibold text-[#65D9B5]">
              Information Technology
            </p>
          </div>
        </NavLink>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-1 xl:flex">

          <NavLink to="/" end className={linkStyle}>
            Home
          </NavLink>

          <NavLink to="/about" className={linkStyle}>
            About Us
          </NavLink>

          <NavLink to="/courses" className={linkStyle}>
            Courses
          </NavLink>

          <NavLink to="/admission" className={linkStyle}>
            Admission
          </NavLink>

          <NavLink to="/events" className={linkStyle}>
            Events
          </NavLink>

          <NavLink to="/stories" className={linkStyle}>
            Stories
          </NavLink>
          
           <NavLink to="/verify-certificate" className={linkStyle}>
            Verify Certificate
          </NavLink>

          <NavLink to="/donate" className={linkStyle}>
            Donate
          </NavLink>

          <NavLink to="/lms" className={linkStyle}>
            LMS
          </NavLink>
          {user ? (
            <button onClick={onLogout} className="rounded-lg bg-red-500 px-3 py-3 text-base font-semibold text-white transition hover:bg-red-600 2xl:px-4">
              Log out
            </button>
          ) : (
            <NavLink to="/login" className={linkStyle}>
              Log in
            </NavLink>
          )}

        </div>

        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          <ThemeToggle />

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#65D9B5]/40 text-white transition hover:bg-[#269079]/20 xl:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <svg
                className="h-7 w-7"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg
                className="h-7 w-7"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile Navigation */}
        {menuOpen && (
          <div className="site-mobile-menu flex w-full flex-col gap-2 rounded-xl border border-[#65D9B5]/20 bg-[#183D43] p-3 xl:hidden">

            <NavLink to="/" end className={linkStyle} onClick={() => setMenuOpen(false)}>
              Home
            </NavLink>

            <NavLink to="/about" className={linkStyle} onClick={() => setMenuOpen(false)}>
              About Us
            </NavLink>

            <NavLink to="/courses" className={linkStyle} onClick={() => setMenuOpen(false)}>
              Courses
            </NavLink>

            <NavLink to="/admission" className={linkStyle} onClick={() => setMenuOpen(false)}>
              Admission
            </NavLink>

            <NavLink to="/verify-certificate" className={linkStyle} onClick={() => setMenuOpen(false)}>
              Verify Certificate
            </NavLink>

            <NavLink to="/stories" className={linkStyle} onClick={() => setMenuOpen(false)}>
              Stories
            </NavLink>

            <NavLink to="/events" className={linkStyle} onClick={() => setMenuOpen(false)}>
              Events
            </NavLink>

            <NavLink to="/donate" className={linkStyle} onClick={() => setMenuOpen(false)}>
              Donate
            </NavLink>

            <NavLink to="/lms" className={linkStyle} onClick={() => setMenuOpen(false)}>
              LMS
            </NavLink>

            {user ? (
              <>
                <NavLink to={homeFor(user)} className={linkStyle} onClick={() => setMenuOpen(false)}>
                  Dashboard
                </NavLink>
                <button onClick={onLogout} className="block rounded-lg px-4 py-3 text-sm font-semibold text-slate-200 text-center bg-red-500 text-white transition hover:bg-red-600">
                  Log out
                </button>
              </>
            ) : (
              <NavLink to="/login" className={linkStyle} onClick={() => setMenuOpen(false)}>
                Log in
              </NavLink>
            )}


          </div>
        )}

      </nav>
    </header>
  );
};

export default Navbar;
