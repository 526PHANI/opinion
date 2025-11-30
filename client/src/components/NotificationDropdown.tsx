"use client";

import { useState, useEffect, useRef } from "react";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

interface Notification {
    id: string;
    type: string;
    message: string;
    resource_id: string;
    is_read: boolean;
    created_at: string;
    sender?: {
        id: string;
        name: string;
        avatar_url: string;
    };
}

export default function NotificationDropdown({ userId }: { userId: string }) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const fetchNotifications = async () => {
        try {
            const res = await fetch(`http://localhost:3001/api/notifications/${userId}`);
            if (res.ok) {
                const data = await res.json();
                setNotifications(data);
                setUnreadCount(data.filter((n: Notification) => !n.is_read).length);
            }
        } catch (error) {
            console.error("Failed to fetch notifications", error);
        }
    };

    useEffect(() => {
        fetchNotifications();
        // Poll every 30 seconds
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, [userId]);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleMarkAsRead = async () => {
        if (unreadCount > 0) {
            try {
                await fetch(`http://localhost:3001/api/notifications/user/${userId}/read-all`, {
                    method: 'PUT'
                });
                setUnreadCount(0);
                setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
            } catch (error) {
                console.error("Failed to mark as read", error);
            }
        }
    };

    const toggleDropdown = () => {
        if (!isOpen) {
            handleMarkAsRead();
        }
        setIsOpen(!isOpen);
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={toggleDropdown}
                className="relative p-2 text-gray-300 hover:text-white transition-colors"
            >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-black">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#111] border border-[#333] rounded-xl shadow-2xl overflow-hidden z-50">
                    <div className="p-4 border-b border-[#222] flex justify-between items-center">
                        <h3 className="font-bold text-white">Notifications</h3>
                        {unreadCount > 0 && (
                            <button onClick={handleMarkAsRead} className="text-xs text-blue-400 hover:text-blue-300">
                                Mark all read
                            </button>
                        )}
                    </div>
                    <div className="max-h-[60vh] overflow-y-auto">
                        {notifications.length === 0 ? (
                            <div className="p-8 text-center text-gray-500">
                                No notifications yet
                            </div>
                        ) : (
                            <div className="divide-y divide-[#222]">
                                {notifications.map(notification => (
                                    <Link
                                        key={notification.id}
                                        href={`/topic/${notification.resource_id}`}
                                        className={`block p-4 hover:bg-[#222] transition-colors ${!notification.is_read ? 'bg-[#1a1a1a]' : ''}`}
                                        onClick={() => setIsOpen(false)}
                                    >
                                        <div className="flex gap-3">
                                            <div className="flex-shrink-0">
                                                {notification.sender?.avatar_url ? (
                                                    <img src={notification.sender.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover border border-[#333]" />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-[#333] flex items-center justify-center text-gray-500 font-bold">
                                                        {notification.sender?.name?.[0] || '?'}
                                                    </div>
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-300">
                                                    <span className="font-bold text-white">{notification.sender?.name || 'Someone'}</span>
                                                    {' '}
                                                    {notification.type === 'like' && 'liked your comment'}
                                                    {notification.type === 'dislike' && 'disliked your comment'}
                                                    {notification.type === 'reply' && 'replied to your comment'}
                                                    {notification.type === 'mention' && 'mentioned you'}
                                                </p>
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                                                </p>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
