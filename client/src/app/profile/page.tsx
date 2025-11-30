"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { useEffect, useState, useRef } from "react";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

interface UserProfile {
    id: string;
    name: string;
    email: string;
    display_name?: string;
    avatar_url?: string;
    is_anonymous: boolean;
    created_at: string;
    followers?: any[];
    following?: any[];
    comments?: {
        id: string;
        content: string;
        created_at: string;
        topic: {
            id: string;
            title: string;
        };
    }[];
    saved_comments?: {
        comment: {
            id: string;
            content: string;
            created_at: string;
            topic: {
                id: string;
                title: string;
            };
        }
    }[];
}

export default function ProfilePage() {
    const { data: session } = useSession();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState<'comments' | 'saved'>('comments');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Social Modals
    const [showAudience, setShowAudience] = useState(false);
    const [showInfluences, setShowInfluences] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    // Form state
    const [formData, setFormData] = useState({
        name: "",
        display_name: "",
        is_anonymous: false
    });

    useEffect(() => {
        if (session?.user?.email) {
            fetch(`http://localhost:3001/api/users/email/${session.user.email}`)
                .then(async res => {
                    if (!res.ok) {
                        // If user not found in DB, try to sync again
                        if (res.status === 404) {
                            await fetch('http://localhost:3001/api/users', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    email: session.user?.email,
                                    name: session.user?.name,
                                    image: session.user?.image
                                })
                            });
                            // Retry fetch
                            return fetch(`http://localhost:3001/api/users/email/${session.user?.email}`).then(r => r.json());
                        }
                        throw new Error('Failed to fetch profile');
                    }
                    return res.json();
                })
                .then(data => {
                    if (data && !data.error) {
                        setProfile(data);
                        setFormData({
                            name: data.name || "",
                            display_name: data.display_name || "",
                            is_anonymous: data.is_anonymous || false
                        });
                    }
                    setLoading(false);
                })
                .catch(err => {
                    console.error(err);
                    setLoading(false);
                });
        }
    }, [session]);

    const handleSave = async () => {
        if (!profile) return;

        setSaving(true);
        setError("");

        try {
            const response = await fetch(`http://localhost:3001/api/users/${profile.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || 'Failed to update profile');
                setSaving(false);
                return;
            }

            setProfile(prev => prev ? { ...prev, ...data } : data);
            setEditing(false);
            setSaving(false);
        } catch (err) {
            setError('Failed to update profile');
            setSaving(false);
        }
    };

    const handleCancel = () => {
        setFormData({
            name: profile?.name || "",
            display_name: profile?.display_name || "",
            is_anonymous: profile?.is_anonymous || false
        });
        setEditing(false);
        setError("");
    };

    const handleLogout = () => {
        signOut({ callbackUrl: '/' });
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !profile) return;

        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64 = reader.result as string;
            try {
                const res = await fetch('http://localhost:3001/api/users/avatar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: profile.id, image: base64 })
                });
                if (res.ok) {
                    const updatedUser = await res.json();
                    setProfile(prev => prev ? { ...prev, avatar_url: updatedUser.avatar_url } : null);
                }
            } catch (err) {
                console.error('Failed to upload avatar', err);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleDeleteProfile = async () => {
        if (!profile) return;
        try {
            const res = await fetch('http://localhost:3001/api/users/delete', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: profile.id })
            });
            if (res.ok) {
                signOut({ callbackUrl: '/' });
            } else {
                setError('Failed to delete profile');
            }
        } catch (err) {
            setError('Failed to delete profile');
        }
    };

    const handleUnsave = async (commentId: string) => {
        if (!profile) return;
        try {
            const res = await fetch(`http://localhost:3001/api/comments/${commentId}/save`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: profile.id })
            });
            if (res.ok) {
                setProfile(prev => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        saved_comments: prev.saved_comments?.filter(sc => sc.comment.id !== commentId)
                    };
                });
            }
        } catch (err) {
            console.error('Failed to unsave', err);
        }
    };

    if (!session) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] pt-20">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-white mb-4">Join the Conversation</h2>
                    <p className="text-gray-400 mb-6">Sign in to view your profile, manage your settings, and see your activity.</p>
                    <button
                        onClick={() => signIn("google")}
                        className="bg-white text-black px-8 py-3 rounded-full font-bold hover:bg-gray-200 transition-colors flex items-center gap-2 mx-auto"
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                            <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        Sign in with Google
                    </button>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[50vh] pt-20">
                <p className="text-gray-500">Loading profile...</p>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="flex items-center justify-center min-h-[50vh] pt-20">
                <p className="text-red-500">Failed to load profile</p>
            </div>
        );
    }

    const displayName = profile.is_anonymous ? "Anonymous" : (profile.display_name || profile.name || profile.email?.split('@')[0]);

    const UserListModal = ({ title, users, onClose }: { title: string, users: any[], onClose: () => void }) => (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
            <div className="bg-[#111] w-full max-w-md rounded-2xl border border-[#333] overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-[#222] flex justify-between items-center">
                    <h3 className="text-lg font-bold text-white">{title}</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div className="max-h-[60vh] overflow-y-auto p-2">
                    {users.length === 0 ? (
                        <div className="p-8 text-center text-gray-500">No users found</div>
                    ) : (
                        <div className="space-y-2">
                            {users.map((u: any) => {
                                // Determine user object based on relation type
                                const user = u.follower || u.following || u;
                                return (
                                    <Link
                                        key={user.id || Math.random()}
                                        href={`/profile/${user.id}`}
                                        onClick={onClose}
                                        className="flex items-center gap-3 p-3 hover:bg-[#222] rounded-xl transition-colors group"
                                    >
                                        <div className="w-10 h-10 rounded-full bg-[#333] overflow-hidden border border-[#444]">
                                            {user.avatar_url ? (
                                                <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                                                    {user.name?.[0] || '?'}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="font-bold text-white group-hover:text-blue-400 transition-colors">
                                                {user.display_name || user.name || 'Anonymous'}
                                            </h4>
                                            {user.name && <p className="text-xs text-gray-500">@{user.name.replace(/\s+/g, '').toLowerCase()}</p>}
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto p-4 pt-20">
            {/* Profile Header */}
            <div className="bg-[#111] rounded-xl border border-[#222] p-6 sm:p-8 mb-6">
                <div className="flex flex-col sm:flex-row items-start justify-between mb-6 gap-4">
                    <div className="flex items-center gap-4">
                        <div className="relative group">
                            <img
                                src={profile.avatar_url || session.user?.image || ""}
                                alt="Profile"
                                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#333] object-cover"
                            />
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                                <span className="text-xs text-white font-bold">Edit</span>
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={handleAvatarChange}
                            />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-bold text-white">{displayName}</h1>
                            <p className="text-gray-400 text-sm">{profile.email}</p>
                            {profile.created_at && (
                                <p className="text-xs text-gray-500 mt-1">
                                    Joined {formatDistanceToNow(new Date(profile.created_at), { addSuffix: true })}
                                </p>
                            )}
                        </div>
                    </div>

                    {!editing && (
                        <div className="flex gap-2 w-full sm:w-auto">
                            <button
                                onClick={() => setEditing(true)}
                                className="flex-1 sm:flex-none px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-gray-200 transition-colors text-sm"
                            >
                                ✏️ Edit Profile
                            </button>
                            <button
                                onClick={handleLogout}
                                className="flex-1 sm:flex-none px-4 py-2 bg-[#222] text-white rounded-lg font-medium hover:bg-[#333] transition-colors text-sm"
                            >
                                🚪 Logout
                            </button>
                        </div>
                    )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 sm:flex sm:gap-6 mb-6">
                    <div className="text-center p-2 bg-[#0a0a0a] sm:bg-transparent rounded-lg sm:p-0">
                        <div className="text-xl sm:text-2xl font-bold text-white">{profile.comments?.length || 0}</div>
                        <div className="text-[10px] sm:text-xs text-gray-500">Comments</div>
                    </div>
                    <button
                        onClick={() => setShowAudience(true)}
                        className="text-center hover:bg-[#222] p-2 rounded-lg transition-colors group sm:-my-2 bg-[#0a0a0a] sm:bg-transparent"
                    >
                        <div className="text-xl sm:text-2xl font-bold text-white group-hover:text-blue-400 transition-colors">{profile.followers?.length || 0}</div>
                        <div className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wider">Network</div>
                    </button>
                    <button
                        onClick={() => setShowInfluences(true)}
                        className="text-center hover:bg-[#222] p-2 rounded-lg transition-colors group sm:-my-2 bg-[#0a0a0a] sm:bg-transparent"
                    >
                        <div className="text-xl sm:text-2xl font-bold text-white group-hover:text-purple-400 transition-colors">{profile.following?.length || 0}</div>
                        <div className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wider">Circle</div>
                    </button>
                </div>

                {/* Edit Form */}
                {editing && (
                    <div className="border-t border-[#222] pt-6">
                        <h3 className="text-lg font-bold text-white mb-4">Edit Profile</h3>

                        {error && (
                            <div className="bg-red-900/20 border border-red-900 text-red-400 px-4 py-2 rounded-lg mb-4">
                                {error}
                            </div>
                        )}

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">
                                    Name
                                </label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full px-4 py-2 bg-black text-white border border-[#333] rounded-lg focus:outline-none focus:border-white"
                                    placeholder="Your name"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">
                                    Display Name <span className="text-xs text-gray-500">(unique, shown publicly)</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.display_name}
                                    onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                                    className="w-full px-4 py-2 bg-black text-white border border-[#333] rounded-lg focus:outline-none focus:border-white"
                                    placeholder="@username"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">
                                    Email <span className="text-xs text-gray-500">(cannot be changed)</span>
                                </label>
                                <input
                                    type="text"
                                    value={profile.email}
                                    disabled
                                    className="w-full px-4 py-2 bg-[#0a0a0a] text-gray-500 border border-[#222] rounded-lg cursor-not-allowed"
                                />
                            </div>

                            <div className="flex items-center justify-between p-4 bg-[#0a0a0a] rounded-lg border border-[#222]">
                                <div>
                                    <div className="font-medium text-white">Anonymous Mode</div>
                                    <div className="text-sm text-gray-500">Hide your identity on all comments</div>
                                </div>
                                <button
                                    onClick={() => setFormData({ ...formData, is_anonymous: !formData.is_anonymous })}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${formData.is_anonymous ? 'bg-blue-600' : 'bg-gray-700'
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData.is_anonymous ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                    />
                                </button>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={handleSave}
                                    disabled={saving}
                                    className="flex-1 px-6 py-2 bg-white text-black rounded-lg font-bold hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {saving ? 'Saving...' : 'Save Changes'}
                                </button>
                                <button
                                    onClick={handleCancel}
                                    disabled={saving}
                                    className="px-6 py-2 bg-[#222] text-white rounded-lg font-medium hover:bg-[#333] disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                            </div>

                            <div className="pt-6 border-t border-[#222]">
                                <button
                                    onClick={() => setShowDeleteConfirm(true)}
                                    className="text-red-500 text-sm hover:underline"
                                >
                                    Delete Profile
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Tabs */}
            <div className="flex gap-6 mb-6 border-b border-[#222]">
                <button
                    onClick={() => setActiveTab('comments')}
                    className={`pb-4 font-bold transition-colors ${activeTab === 'comments' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
                >
                    Your Comments
                </button>
                <button
                    onClick={() => setActiveTab('saved')}
                    className={`pb-4 font-bold transition-colors ${activeTab === 'saved' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
                >
                    Saved
                </button>
            </div>

            {/* Content */}
            <div className="bg-[#111] rounded-xl border border-[#222] p-6">
                {activeTab === 'comments' ? (
                    !profile.comments || profile.comments.length === 0 ? (
                        <p className="text-center py-8 text-gray-500">You haven't posted any comments yet</p>
                    ) : (
                        <div className="space-y-4">
                            {profile.comments.map(comment => (
                                <Link
                                    key={comment.id}
                                    href={`/topic/${comment.topic.id}`}
                                    className="block p-4 bg-[#0a0a0a] rounded-lg border border-[#222] hover:border-gray-500 transition-colors"
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="font-medium text-white text-sm">{comment.topic.title}</h3>
                                        {comment.created_at && (
                                            <span className="text-xs text-gray-500">
                                                {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-gray-400 text-sm line-clamp-2">{comment.content}</p>
                                </Link>
                            ))}
                        </div>
                    )
                ) : (
                    !profile.saved_comments || profile.saved_comments.length === 0 ? (
                        <p className="text-center py-8 text-gray-500">You haven't saved any comments yet</p>
                    ) : (
                        <div className="space-y-4">
                            {profile.saved_comments.map((saved: any) => (
                                <div
                                    key={saved.comment.id}
                                    className="block p-4 bg-[#0a0a0a] rounded-lg border border-[#222] hover:border-gray-500 transition-colors relative group"
                                >
                                    <Link href={`/topic/${saved.comment.topic.id}`} className="block">
                                        <div className="flex justify-between items-start mb-2">
                                            <h3 className="font-medium text-white text-sm">{saved.comment.topic.title}</h3>
                                            <span className="text-xs text-gray-500">
                                                {formatDistanceToNow(new Date(saved.comment.created_at), { addSuffix: true })}
                                            </span>
                                        </div>
                                        <p className="text-gray-400 text-sm line-clamp-2">{saved.comment.content}</p>
                                    </Link>
                                    <button
                                        onClick={(e) => {
                                            e.preventDefault();
                                            handleUnsave(saved.comment.id);
                                        }}
                                        className="absolute top-4 right-4 text-gray-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                        title="Unsave"
                                    >
                                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z" />
                                        </svg>
                                    </button>
                                </div>
                            ))}
                        </div>
                    )
                )}
            </div>

            {/* Modals */}
            {showAudience && (
                <UserListModal
                    title="Network"
                    users={profile.followers || []}
                    onClose={() => setShowAudience(false)}
                />
            )}

            {showInfluences && (
                <UserListModal
                    title="Circle"
                    users={profile.following || []}
                    onClose={() => setShowInfluences(false)}
                />
            )}

            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-[#111] w-full max-w-md rounded-2xl border border-[#333] p-6 shadow-2xl">
                        <h3 className="text-xl font-bold text-white mb-2">Delete Profile?</h3>
                        <p className="text-gray-400 mb-6">Are you sure? This action cannot be undone and will delete all your data.</p>
                        <div className="flex gap-3">
                            <button
                                onClick={handleDeleteProfile}
                                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700"
                            >
                                Yes, Delete
                            </button>
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="flex-1 px-4 py-2 bg-[#222] text-white rounded-lg font-medium hover:bg-[#333]"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
