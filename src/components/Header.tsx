"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";

const navItems = [
  { label: "Inicio", href: "#inicio" },
  { label: "Servicios", href: "#servicios" },
  { label: "Soluciones", href: "#soluciones" },
  { label: "Peritus By CNP", href: "https://peritus.com.co", external: true },
  { label: "MasterClass", href: "/masterclass" },
  { label: "Nosotros", href: "#quienes" },
  { label: "Contacto", href: "#contacto" },
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<string | null>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        display: "block",
        width: "100%",
        height: "80px",
        zIndex: 999,
        backgroundColor: "#0f3b85",
        boxShadow: scrolled ? "0 2px 16px rgba(0,0,0,0.25)" : "none",
        transition: "box-shadow 0.3s ease",
      }}
    >
      <div
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 48px 0 24px",
          height: "80px",
        }}
      >
        {/* Logo */}
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          style={{ display: "flex", alignItems: "center", textDecoration: "none" }}
        >
          <Image
            src="/images/cnpblanco.png"
            alt="CNP"
            width={180}
            height={60}
            style={{ height: "85px", width: "auto" }}
            priority
          />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex" style={{ alignItems: "center", gap: "0" }}>
          {navItems.map((item, index) => {
            const isActive = activeItem === item.href;
            return (
              <span key={item.href} style={{ display: "flex", alignItems: "center" }}>
                <a
                  href={item.href}
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveItem(item.href);
                  }}
                  {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  style={{
                    position: "relative",
                    padding: "8px 16px",
                    paddingBottom: "10px",
                    fontSize: "16px",
                    fontWeight: isActive ? 800 : 600,
                    fontFamily: "var(--font-montserrat), Montserrat, sans-serif",
                    color: isActive ? "#ffffff" : "rgba(255,255,255,0.88)",
                    textDecoration: "none",
                    letterSpacing: "0.3px",
                    transition: "color 0.2s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.color = "#ffffff";
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.color = "rgba(255,255,255,0.88)";
                  }}
                >
                  {item.label}
                  {isActive && (
                    <span
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: "16px",
                        right: "16px",
                        height: "3px",
                        borderRadius: "1px",
                        background:
                          "repeating-linear-gradient(45deg, #c9a227 0px, #c9a227 5px, #f5d76e 5px, #f5d76e 10px)",
                      }}
                    />
                  )}
                </a>
                {index < navItems.length - 1 && (
                  <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "14px", userSelect: "none" }}>|</span>
                )}
              </span>
            );
          })}
        </nav>

        {/* Mobile hamburger */}
        <button
          className="md:hidden"
          onClick={() => setMenuOpen(!menuOpen)}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "8px",
          }}
          aria-label="Menu"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round">
            {menuOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          className="md:hidden"
          style={{
            backgroundColor: "#0f3b85",
            borderTop: "1px solid rgba(255,255,255,0.15)",
            padding: "16px 24px",
          }}
        >
          {navItems.map((item) => {
            const isActive = activeItem === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={() => {
                  setMenuOpen(false);
                  setActiveItem(item.href);
                }}
                style={{
                  display: "block",
                  padding: "12px 0",
                  fontSize: "15px",
                  fontWeight: isActive ? 800 : 600,
                  fontFamily: "var(--font-montserrat), Montserrat, sans-serif",
                  color: "#ffffff",
                  textDecoration: "none",
                  borderBottom: isActive
                    ? "3px solid transparent"
                    : "1px solid rgba(255,255,255,0.1)",
                  backgroundImage: isActive
                    ? "repeating-linear-gradient(45deg, #c9a227 0px, #c9a227 5px, #f5d76e 5px, #f5d76e 10px)"
                    : "none",
                  backgroundSize: "100% 3px",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "0 100%",
                  paddingBottom: isActive ? "14px" : "12px",
                }}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      )}
    </header>
  );
}
