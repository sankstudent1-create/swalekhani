"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, LogIn, LayoutDashboard } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import SiteLangSwitch from "./SiteLangSwitch";
import { useSiteLang } from "@/lib/site-i18n/context";

export default function Navigation() {
 const [isOpen, setIsOpen] = useState(false);
 const pathname = usePathname();
 // In-house site language: the nav links render from the
 // translations dictionary, so the header itself changes
 // language with the switch.
 const { t } = useSiteLang();
 // Dashboard entry: label flips Login -> Dashboard when a
 // Supabase session token exists in this browser. localStorage
 // probe only — no supabase-js import in the site chrome bundle,
 // no network call. Runs after mount, so SSR/hydration match.
 const [signedIn, setSignedIn] = useState(false);
 const [hash, setHash] = useState("");
 const [prevPath, setPrevPath] = useState(pathname);
 if (prevPath !== pathname) { setPrevPath(pathname); setIsOpen(false); }
 useEffect(() => {
 const read = () => setHash(window.location.hash);
 read(); window.addEventListener("hashchange", read);
 return () => window.removeEventListener("hashchange", read);
 }, [pathname]);
 useEffect(() => {
 if (!isOpen) return;
 const prev = document.body.style.overflow;
 document.body.style.overflow = "hidden";
 return () => { document.body.style.overflow = prev; };
 }, [isOpen]);
 useEffect(() => {
 try {
 setSignedIn(Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)));
 } catch { /* storage unavailable — keep Login label */ }
 }, [pathname]);

 // Audit U10: Escape closes the mobile menu.
 useEffect(() => {
 if (!isOpen) return;
 const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsOpen(false); };
 window.addEventListener("keydown", onKey);
 return () => window.removeEventListener("keydown", onKey);
 }, [isOpen]);

 // Hide site nav on full-screen tool pages that have their own appbar
 const FULLSCREEN_TOOLS = ['/tools/letterpad-generator', '/dashboard', '/super-admin'];
 const isFullscreen = FULLSCREEN_TOOLS.some(p => pathname === p || pathname.startsWith(p + '/'));
 if (isFullscreen) return null;

 return (
 <>
 <header className="fixed top-0 inset-x-0 z-50 bg-[#faf8f3]/80 dark:bg-[#0a0d13]/80 backdrop-blur-2xl border-b border-slate-200 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.4)]">
 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
 <div className="flex justify-between items-center h-16 lg:h-20">
 {/* Logo */}
 <Link href="/" className="flex-shrink-0 flex items-center gap-3.5 cursor-pointer group">
 <div className="relative w-10 h-10 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 backdrop-blur-md flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:bg-slate-50 dark:group-hover:bg-white/[0.06] shadow-sm">
 {/* Glow effect matching brand colors */}
 <div className="absolute inset-0 bg-gradient-to-br from-brand-sky/20 to-brand-pink/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img
 src="/logo4-icon.png"
 alt="Swalekhani Logo" 
 className="w-8 h-8 object-contain relative z-10 transition-transform duration-300 group-hover:scale-105"
 />
 </div>
 <span className="font-heading font-semibold text-xl sm:text-2xl tracking-tight text-slate-900 dark:text-white">Swalekhani</span>
 </Link>

 {/* Desktop Nav */}
 <nav className="hidden lg:flex items-center space-x-1 p-1.5 rounded-full bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 shadow-sm">
 <Link href="/templates" aria-current={pathname.startsWith("/templates") ? "page" : undefined} className={`px-3.5 py-2.5 min-h-11 inline-flex items-center rounded-full text-sm font-medium transition-all duration-300 ${pathname.startsWith("/templates") ? "bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"}`}>
 {t.chrome.navTemplates}
 </Link>
 <Link href="/#bulk-letters" className={`px-3.5 py-2.5 min-h-11 inline-flex items-center rounded-full text-sm font-medium transition-all duration-300 ${pathname === "/" && hash === "#bulk-letters" ? "bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"}`}>
 Bulk letters
 </Link>
 <Link href="/pricing" aria-current={pathname === "/pricing" ? "page" : undefined} className={`px-3.5 py-2.5 min-h-11 inline-flex items-center rounded-full text-sm font-medium transition-all duration-300 ${pathname === "/pricing" ? "bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"}`}>
 Pricing
 </Link>
 <Link href="/international" aria-current={pathname.startsWith("/international") ? "page" : undefined} className={`px-3.5 py-2.5 min-h-11 inline-flex items-center rounded-full text-sm font-medium transition-all duration-300 ${pathname.startsWith("/international") ? "bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"}`}>
 International
 </Link>
 </nav>

 <div className="flex items-center gap-2.5">
 {/* Site language (live 2026-11-28, in-house): the header
     carries the language switch. All content is translated
     in-house (src/lib/site-i18n) — no external translation
     service, no Google Translate. The letterpad has its own
     language system and this header is hidden there, so the
     switch never touches a generated letter. */}
 <SiteLangSwitch />
 <ThemeToggle />
 {/* Dashboard entry — the one visible login path.
     Orange filled pill, far right on desktop; label becomes
     Dashboard when a session exists in this browser. */}
 <Link
 href={signedIn ? "/dashboard" : "/dashboard/login"}
 className="hidden lg:inline-flex items-center gap-1.5 px-4 py-2.5 min-h-11 rounded-full text-sm font-semibold text-slate-700 dark:text-white/80 hover:bg-slate-100 dark:hover:bg-white/10 transition-all"
 >
 {signedIn ? <LayoutDashboard className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
 {signedIn ? t.chrome.navDashboard : t.chrome.navLogin}
 </Link>
 {!signedIn && (
 <Link href="/dashboard/signup" className="hidden lg:inline-flex items-center px-5 py-2.5 min-h-11 rounded-full bg-brand-orange text-white text-sm font-semibold shadow-[0_8px_20px_-8px_rgba(234,124,40,0.8)] hover:brightness-105 hover:-translate-y-px transition-all">
 Start free
 </Link>
 )}
 {/* Mobile Menu Toggle */}
 <div className="lg:hidden">
 <button
 type="button"
 aria-expanded={isOpen}
 aria-controls="mobile-menu"
 aria-label={isOpen ? t.chrome.menuClose : t.chrome.menuOpen}
 onClick={() => setIsOpen(!isOpen)}
 className="p-2.5 min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-all backdrop-blur-md"
 >
 {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
 </button>
 </div>
 </div>
 </div>
 </div>
 </header>

 {/* Mobile Menu Overlay — Audit U10: dialog semantics. The
     overlay stays z-40, below the header's z-50, on purpose:
     the header (with the close toggle) must stay reachable
     above the menu. */}
 {isOpen && (
 <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Site menu" className="fixed inset-0 z-40 bg-[#faf8f3]/98 dark:bg-[#0a0d13]/98 backdrop-blur-3xl pt-20 lg:pt-24 pb-6 px-6 lg:hidden overflow-y-auto border-t border-slate-200 dark:border-white/10">
 <nav className="flex flex-col space-y-2 mt-4">
 <Link href="/templates" onClick={() => setIsOpen(false)} className={`p-4 rounded-2xl text-xl font-medium transition-colors ${pathname.startsWith("/templates") ? "bg-slate-900/[0.04] dark:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5"}`}>
 {t.chrome.navTemplates}
 </Link>
 <Link href="/#bulk-letters" onClick={() => setIsOpen(false)} className={`p-4 rounded-2xl text-xl font-medium transition-colors ${pathname === "/" && hash === "#bulk-letters" ? "bg-slate-900/[0.04] dark:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5"}`}>
 Bulk letters
 </Link>
 <Link href="/pricing" onClick={() => setIsOpen(false)} className={`p-4 rounded-2xl text-xl font-medium transition-colors ${pathname === "/pricing" ? "bg-slate-900/[0.04] dark:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5"}`}>
 Pricing
 </Link>
 <Link href="/international" onClick={() => setIsOpen(false)} className={`p-4 rounded-2xl text-xl font-medium transition-colors ${pathname.startsWith("/international") ? "bg-slate-900/[0.04] dark:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5"}`}>
 International
 </Link>
 <Link href="/tools/letterpad-generator" onClick={() => setIsOpen(false)} className={`p-4 rounded-2xl text-xl font-medium transition-colors ${pathname === "/" && hash === "#bulk-letters" ? "bg-slate-900/[0.04] dark:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10" : "text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/5"}`}>
 Write a letter free
 </Link>
 <Link href={signedIn ? "/dashboard" : "/dashboard/login"} onClick={() => setIsOpen(false)} className="p-4 rounded-2xl text-xl font-medium text-slate-700 dark:text-white/80 flex items-center gap-2.5">
 {signedIn ? <LayoutDashboard className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
 {signedIn ? t.chrome.navDashboard : t.chrome.navLogin}
 </Link>
 {!signedIn && (
 <Link href="/dashboard/signup" onClick={() => setIsOpen(false)} className="p-4 rounded-2xl text-xl font-semibold bg-brand-orange text-white flex items-center justify-center shadow-[0_10px_24px_-10px_rgba(234,124,40,0.9)]">
 Start free — no card needed
 </Link>
 )}
 </nav>
 </div>
 )}
 </>
 );
}
