"use client";

import Link from "next/link";
import { useSession, signIn, signOut } from "next-auth/react";
import { useState } from "react";
import NotificationDropdown from "./NotificationDropdown";
import AuthModal from "./AuthModal";

export default function Navbar() {
    const { data: session } = useSession();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
    const [showAuthModal, setShowAuthModal] = useState(false);

    return (
        <>
            <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />

            <nav className="fixed top-0 w-full z-50 bg-black/80 backdrop-blur-md border-b border-[#222222]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16 gap-4">
                        {/* Logo */}
                        <div className={`flex-shrink-0 ${isMobileSearchOpen ? 'hidden sm:block' : 'block'}`}>
                            <Link href="/" className="text-xl sm:text-2xl font-bold tracking-tighter text-white">
                                OPINION
                            </Link>
                        </div>

                        {/* Search Bar - Desktop */}
                        <div className="flex-1 max-w-xl mx-auto hidden md:block">
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Search topics..."
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            window.location.href = `/search?q=${(e.target as HTMLInputElement).value}`;
                                        }
                                    }}
                                    className="w-full bg-[#111111] text-white border border-[#333333] rounded-full py-2 px-6 text-sm focus:outline-none focus:border-white transition-colors"
                                />
                                <svg className="w-4 h-4 text-gray-500 absolute right-4 top-1/2 transform -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                        </div>

                        {/* Search Bar - Mobile (Toggleable) */}
                        {isMobileSearchOpen && (
                            <div className="flex-1 md:hidden relative animate-in fade-in slide-in-from-top-2 duration-200">
                                <input
                                    type="text"
                                    autoFocus
                                    placeholder="Search..."
                                    onBlur={() => !window.getSelection()?.toString() && setIsMobileSearchOpen(false)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            window.location.href = `/search?q=${(e.target as HTMLInputElement).value}`;
                                        }
                                    }}
                                    className="w-full bg-[#111111] text-white border border-[#333333] rounded-full py-2 px-4 text-sm focus:outline-none focus:border-white"
                                />
                                <button
                                    onClick={() => setIsMobileSearchOpen(false)}
                                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        )}

                        {/* Desktop Actions */}
                        <div className="hidden md:flex items-center gap-4">
                            {session ? (
                                <>
                                    <Link href="/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                                        {session.user?.image ? (
                                            <img
                                                src={session.user.image}
                                                alt={session.user.name || "User"}
                                                className="h-8 w-8 rounded-full border border-[#333333] cursor-pointer object-cover"
                                            />
                                        ) : (
                                            <div className="h-8 w-8 rounded-full bg-gray-700 flex items-center justify-center text-white font-bold text-xs">
                                                {session.user?.name?.[0] || 'U'}
                                            </div>
                                        )}
                                    </Link>

                                    <NotificationDropdown userId={session.user.id as string} />
                                </>
                            ) : (
                                <button
                                    onClick={() => setShowAuthModal(true)}
                                    className="bg-white text-black hover:bg-gray-200 px-4 py-2 rounded-full text-sm font-bold transition-colors"
                                >
                                    Sign In
                                </button>
                            )}
                        </div>

                        {/* Mobile Actions */}
                        <div className={`md:hidden flex items-center gap-2 ${isMobileSearchOpen ? 'hidden' : 'flex'}`}>
                            {/* Mobile Search Icon */}
                            <button
                                onClick={() => setIsMobileSearchOpen(true)}
                                className="text-gray-300 hover:text-white p-2"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </button>

                            {session ? (
                                <>
                                    <NotificationDropdown userId={session.user.id as string} />
                                    <Link href="/profile" className="flex-shrink-0">
                                        {session.user?.image ? (
                                            <img
                                                src={session.user.image}
                                                alt="Profile"
                                                className="h-8 w-8 rounded-full border border-[#333333] object-cover"
                                            />
                                        ) : (
                                            <div className="h-8 w-8 rounded-full bg-gray-700 flex items-center justify-center text-white font-bold text-xs">
                                                {session.user?.name?.[0] || 'U'}
                                            </div>
                                        )}
                                    </Link>
                                </>
                            ) : (
                                <button
                                    onClick={() => setShowAuthModal(true)}
                                    className="bg-white text-black hover:bg-gray-200 px-3 py-1.5 rounded-full text-xs font-bold transition-colors"
                                >
                                    Sign In
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </nav>
        </>
    );
}
