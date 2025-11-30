"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import AuthModal from "@/components/AuthModal";

interface UserProfile {
    id: string;
    name: string;
    email: string;
    display_name?: string;
    avatar_url?: string;
    is_anonymous: boolean;
    created_at: string;
    followers: any[];
    following: any[];
    comments: any[];
}

export default function PublicProfilePage() {
    const params = useParams();
    const router = useRouter();
    const { data: session } = useSession();
    const id = params.id as string;

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isFollowing, setIsFollowing] = useState(false);
    const [showAuthModal, setShowAuthModal] = useState(false);

    // Social Modals
    const [showAudience, setShowAudience] = useState(false);
    const [showInfluences, setShowInfluences] = useState(false);

    useEffect(() => {
        if (!id) return;

        fetch(`http://localhost:3001/api/users/${id}`)
            .then(res => {
                if (!res.ok) throw new Error("User not found");
                return res.json();
            })
            .then(data => {
                setProfile(data);
                if (session?.user?.id) {
                    const isFollowed = data.followers.some((f: any) => f.followerId === session.user.id);
                    setIsFollowing(isFollowed);
                }
                setLoading(false);
            })
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });
    }, [id, session]);

    const handleFollow = async () => {
        if (!session) {
            setShowAuthModal(true);
            return;
        }

        const action = isFollowing ? 'unfollow' : 'follow';

        // Optimistic update
        setIsFollowing(!isFollowing);
        setProfile(prev => {
            if (!prev) return null;
            if (action === 'follow') {
                return { ...prev, followers: [...prev.followers, { followerId: session.user.id }] };
            } else {
                return { ...prev, followers: prev.followers.filter((f: any) => f.followerId !== session.user.id) };
            }
        });

        try {
            await fetch(`http://localhost:3001/api/users/${action}/${id}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ currentUserId: session.user.id })
            });
        } catch (err) {
            // Revert on error
            setIsFollowing(!isFollowing);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading profile...</div>;
    if (error) return <div className="p-8 text-center text-red-500">{error}</div>;
    if (!profile) return null;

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
            <button
                onClick={() => router.back()}
                className="flex items-center gap-2 text-gray-400 hover:text-white mb-8 transition-colors"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Back</span>
            </button>

            <div className="bg-[#111] rounded-2xl border border-[#222] overflow-hidden mb-8">
                <div className="h-32 bg-gradient-to-r from-blue-900 to-purple-900 opacity-50"></div>
                <div className="px-8 pb-8 -mt-16 flex flex-col md:flex-row items-end gap-6">
                    <div className="w-32 h-32 rounded-full bg-black p-1 border-4 border-black">
                        <div className="w-full h-full rounded-full bg-[#333] overflow-hidden">
                            {profile.avatar_url ? (
                                <img src={profile.avatar_url} alt={profile.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-4xl text-gray-500">
                                    {profile.name?.[0]}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 mb-2">
                        <h1 className="text-3xl font-bold text-white mb-1">
                            {profile.display_name || profile.name}
                        </h1>
                        <p className="text-gray-400">@{profile.name?.replace(/\s+/g, '').toLowerCase()}</p>
                    </div>

                    <div className="flex gap-6 mb-4">
                        <button
                            onClick={() => setShowAudience(true)}
                            className="text-center hover:bg-[#222] p-2 rounded-lg transition-colors group"
                        >
                            <span className="block text-2xl font-bold text-white group-hover:text-blue-400 transition-colors">
                                {profile.followers?.length || 0}
                            </span>
                            <span className="text-xs text-gray-500 uppercase tracking-wider">Network</span>
                        </button>
                        <button
                            onClick={() => setShowInfluences(true)}
                            className="text-center hover:bg-[#222] p-2 rounded-lg transition-colors group"
                        >
                            <span className="block text-2xl font-bold text-white group-hover:text-purple-400 transition-colors">
                                {profile.following?.length || 0}
                            </span>
                            <span className="text-xs text-gray-500 uppercase tracking-wider">Circle</span>
                        </button>
                    </div>

                    {session?.user?.id !== profile.id && (
                        <button
                            onClick={handleFollow}
                            className={`px-8 py-3 rounded-xl font-bold transition-all mb-4 ${isFollowing
                                ? 'bg-[#222] text-white hover:bg-[#333] border border-[#444]'
                                : 'bg-white text-black hover:bg-gray-200'
                                }`}
                        >
                            {isFollowing ? 'Unfollow' : 'Follow'}
                        </button>
                    )}
                </div>
            </div>

            <div className="space-y-6">
                <h2 className="text-xl font-bold text-white px-2">Recent Activity</h2>
                {profile.comments?.length > 0 ? (
                    profile.comments.map((comment: any) => (
                        <div key={comment.id} className="bg-[#111] p-6 rounded-xl border border-[#222]">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <Link href={`/topic/${comment.topic.id}`} className="text-lg font-bold text-white hover:underline mb-1 block">
                                        {comment.topic.title}
                                    </Link>
                                    <span className="text-xs text-gray-500">
                                        Posted {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                                    </span>
                                </div>
                                <span className={`text-xs font-bold px-2 py-1 rounded-full ${comment.topic.category === 'movie' ? 'bg-purple-900 text-purple-200' : 'bg-blue-900 text-blue-200'
                                    }`}>
                                    {comment.topic.category}
                                </span>
                            </div>
                            <p className="text-gray-300">{comment.content}</p>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-12 text-gray-500 bg-[#111] rounded-xl border border-[#222] border-dashed">
                        No recent activity
                    </div>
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

            <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
        </div>
    );
}
