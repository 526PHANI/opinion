"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { socket } from "@/lib/socket";
import { useSession } from "next-auth/react";
import Link from "next/link";
import AuthModal from "@/components/AuthModal";

interface Topic {
    id: string;
    title: string;
    description: string;
    category: string;
    created_at?: string;
    poll_options?: PollOption[];
    seeded_comments?: SeededComment[];
    _count?: {
        comments: number;
    };
}

interface PollOption {
    id: string;
    option_text: string;
    votes?: any[];
}

interface SeededComment {
    id: string;
    content: string;
}

interface Comment {
    id: string;
    content: string;
    created_at: string;
    user?: {
        id: string;
        name: string;
        display_name?: string;
        avatar_url: string;
    };
    reactions?: any[];
    replies?: Comment[];
    parent_id?: string;
    is_saved_by_user?: boolean;
    likes?: number;
    dislikes?: number;
    user_id: string;
}

export default function TopicPage() {
    const params = useParams();
    const router = useRouter();
    const id = params.id as string;
    const { data: session } = useSession();

    const [topic, setTopic] = useState<Topic | null>(null);
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState("");
    const [replyingTo, setReplyingTo] = useState<string | null>(null);
    const [replyContent, setReplyContent] = useState("");
    const [error, setError] = useState("");
    const [showAuthModal, setShowAuthModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [savedComments, setSavedComments] = useState<Set<string>>(new Set());
    const [userReactions, setUserReactions] = useState<{ [commentId: string]: 'like' | 'dislike' | null }>({});

    useEffect(() => {
        if (!id || id === 'undefined') {
            setError("Invalid Topic ID");
            setLoading(false);
            return;
        }

        const fetchTopicAndComments = async () => {
            setLoading(true);
            setError("");
            try {
                // Fetch topic
                const topicRes = await fetch(`http://localhost:3001/api/topics/${id}`);
                if (!topicRes.ok) throw new Error("Topic not found");
                const topicData = await topicRes.json();
                setTopic(topicData);

                // Fetch comments
                const url = new URL(`http://localhost:3001/api/comments/${id}`);
                if (session?.user?.id) {
                    url.searchParams.append('userId', session.user.id as string);
                }
                const commentsRes = await fetch(url.toString());
                const commentsData = await commentsRes.json();
                setComments(Array.isArray(commentsData) ? commentsData : []);

                // Initialize user reactions and saved comments
                const initialReactions: { [commentId: string]: 'like' | 'dislike' | null } = {};
                const initialSavedComments = new Set<string>();

                if (session?.user?.id) {
                    commentsData.forEach((comment: Comment) => {
                        const userReaction = comment.reactions?.find((r: any) => r.user_id === session.user?.id);
                        if (userReaction) {
                            initialReactions[comment.id] = userReaction.reaction;
                        }
                        if (comment.is_saved_by_user) {
                            initialSavedComments.add(comment.id);
                        }
                    });
                }
                setUserReactions(initialReactions);
                setSavedComments(initialSavedComments);

            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchTopicAndComments();

        socket.connect();
        socket.emit('join_topic', id);

        socket.on('new_comment', (newComment: any) => {
            setComments(prev => {
                if (newComment.parent_id) {
                    return prev.map(comment => {
                        if (comment.id === newComment.parent_id) {
                            return {
                                ...comment,
                                replies: [...(comment.replies || []), newComment]
                            };
                        }
                        return comment;
                    });
                }
                return [newComment, ...prev];
            });
        });

        socket.on('vote_updated', (updatedTopic: any) => {
            setTopic(updatedTopic);
        });

        socket.on('reaction_updated', ({ commentId, comment }: any) => {
            setComments(prev => prev.map(c => c.id === commentId ? comment : c));
            // Update userReactions if the current user reacted
            if (session?.user?.id) {
                const userReaction = comment.reactions?.find((r: any) => r.user_id === session.user?.id);
                setUserReactions(prev => ({
                    ...prev,
                    [commentId]: userReaction ? userReaction.reaction : null
                }));
            }
        });

        return () => {
            socket.off('new_comment');
            socket.off('vote_updated');
            socket.off('reaction_updated');
            socket.disconnect();
        };
    }, [id, session]);

    const handlePostComment = async () => {
        if (!session) {
            setShowAuthModal(true);
            return;
        }
        if (!newComment.trim()) return;

        await fetch('http://localhost:3001/api/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                topicId: id,
                userId: (session.user as any)?.id || '',
                content: newComment
            })
        });

        setNewComment('');
    };

    const handleReply = async (e: React.FormEvent, parentId: string) => {
        e.preventDefault();
        if (!session) {
            setShowAuthModal(true);
            return;
        }
        if (!replyContent.trim()) return;

        await fetch('http://localhost:3001/api/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                topicId: id,
                userId: (session.user as any)?.id || '',
                content: replyContent,
                parentId
            })
        });

        setReplyContent('');
        setReplyingTo(null);
    };

    const handleVote = async (optionId: string) => {
        if (!session) {
            setShowAuthModal(true);
            return;
        }

        await fetch(`http://localhost:3001/api/topics/${id}/vote`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                optionId,
                userId: (session.user as any)?.id || ''
            })
        });
    };

    const handleReaction = async (commentId: string, reaction: 'like' | 'dislike') => {
        if (!session) {
            setShowAuthModal(true);
            return;
        }

        // Optimistic update for user reactions
        setUserReactions(prev => {
            const currentReaction = prev[commentId];
            if (currentReaction === reaction) {
                // If already reacted with the same, remove reaction
                const newState = { ...prev };
                delete newState[commentId];
                return newState;
            } else {
                // Otherwise, set or change reaction
                return { ...prev, [commentId]: reaction };
            }
        });

        await fetch(`http://localhost:3001/api/comments/${commentId}/react`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: (session.user as any)?.id || '',
                reaction
            })
        });
    };

    const handleSaveComment = async (commentId: string) => {
        if (!session?.user?.id) {
            setShowAuthModal(true);
            return;
        }

        const isSaved = savedComments.has(commentId);
        const method = isSaved ? 'DELETE' : 'POST';
        const url = `http://localhost:3001/api/comments/${commentId}/save`;

        // Optimistic update
        const newSaved = new Set(savedComments);
        if (isSaved) {
            newSaved.delete(commentId);
        } else {
            newSaved.add(commentId);
        }
        setSavedComments(newSaved);

        try {
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: session.user.id })
            });

            if (!res.ok) throw new Error('Failed to save');

            // Show toast
            const toast = document.createElement('div');
            toast.className = 'fixed bottom-4 right-4 bg-white text-black px-6 py-3 rounded-lg shadow-xl z-50 font-medium transform transition-all duration-300 translate-y-0 opacity-100';
            toast.textContent = isSaved ? 'Comment unsaved' : 'Comment saved';
            document.body.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(100%)';
                setTimeout(() => document.body.removeChild(toast), 300);
            }, 2000);

        } catch (err) {
            // Revert on error
            setSavedComments(prev => {
                const reverted = new Set(prev);
                if (isSaved) reverted.add(commentId);
                else reverted.delete(commentId);
                return reverted;
            });
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading topic...</div>;
    if (error) return <div className="p-8 text-center text-red-500">{error}</div>;
    if (!topic) return null;

    return (
        <div className="max-w-4xl mx-auto p-4 pt-20">
            {/* Back Button */}
            <button
                onClick={() => router.push('/feed')}
                className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Back to Feed</span>
            </button>

            <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                    <span className={`text-[10px] sm:text-xs font-bold px-2 sm:px-3 py-1 rounded-full ${topic.category === 'movie' ? 'bg-purple-900 text-purple-200' : 'bg-blue-900 text-blue-200'}`}>
                        {topic.category.toUpperCase()}
                    </span>
                    <span className="text-[10px] sm:text-xs text-gray-500">
                        {formatDistanceToNow(new Date(topic.created_at || Date.now()), { addSuffix: true })}
                    </span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold mb-4 text-white">{topic.title}</h1>
                <p className="text-base sm:text-xl text-gray-400 mb-8 leading-relaxed">{topic.description}</p>

                {/* Poll Section */}
                {topic.poll_options && topic.poll_options.length > 0 && (
                    <div className="bg-[#111] p-4 sm:p-6 rounded-xl border border-[#222]">
                        <h3 className="font-bold mb-4 text-white">
                            {topic.category === 'movie' ? 'Rate this Movie' : 'Poll'}
                        </h3>
                        <div className="space-y-3">
                            {topic.poll_options.map(option => (
                                <div key={option.id} className="flex justify-between items-center p-3 bg-[#000] rounded-lg border border-[#222]">
                                    <div className="flex items-center gap-2">
                                        {topic.category === 'movie' && /^[1-5]$/.test(option.option_text) ? (
                                            <>
                                                <span className="text-gray-300 font-bold w-4">{option.option_text}</span>
                                                <svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                                                </svg>
                                            </>
                                        ) : (
                                            <span className="text-gray-300 text-sm sm:text-base">{option.option_text}</span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="text-xs sm:text-sm text-gray-500">{option.votes?.length || 0} votes</span>
                                        <button
                                            onClick={() => handleVote(option.id)}
                                            className="text-xs bg-white text-black px-3 py-1 rounded-full font-bold hover:bg-gray-200 transition-colors"
                                        >
                                            Vote
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-8">
                <div className="bg-[#111] p-4 sm:p-6 rounded-xl border border-[#222]">
                    <h3 className="text-lg font-bold mb-4 text-white">Join the discussion</h3>
                    {session ? (
                        <div className="flex flex-col sm:flex-row gap-4">
                            <textarea
                                value={newComment}
                                onChange={(e) => setNewComment(e.target.value)}
                                placeholder="Share your opinion..."
                                className="w-full p-4 bg-black text-white border border-[#333] rounded-xl resize-none focus:outline-none focus:border-white transition-colors"
                                rows={3}
                            />
                            <button
                                onClick={handlePostComment}
                                className="px-6 py-2 bg-white text-black rounded-xl font-bold hover:bg-gray-200 h-fit w-full sm:w-auto"
                            >
                                Post
                            </button>
                        </div>
                    ) : (
                        <div className="text-center py-8 bg-black rounded-lg border border-[#222] border-dashed">
                            <p className="text-gray-400 mb-2">Login to share your opinion</p>
                            <button onClick={() => setShowAuthModal(true)} className="text-white underline hover:text-gray-300">
                                Sign in / Sign up
                            </button>
                        </div>
                    )}
                </div>

                <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />

                <div className="space-y-4">
                    {comments.map((comment) => (
                        <div key={comment.id} className="bg-[#111] p-4 sm:p-6 rounded-xl border border-[#222] group hover:border-[#333] transition-colors">
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex items-center gap-3">
                                    <Link href={`/profile/${comment.user_id}`} className="block">
                                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#222] overflow-hidden border border-[#333]">
                                            {comment.user?.avatar_url ? (
                                                <img src={comment.user.avatar_url} alt={comment.user.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm font-bold">
                                                    {comment.user?.name?.[0] || '?'}
                                                </div>
                                            )}
                                        </div>
                                    </Link>
                                    <div>
                                        <Link href={`/profile/${comment.user_id}`} className="font-bold text-white hover:underline text-sm sm:text-base">
                                            {comment.user?.display_name || comment.user?.name || 'Anonymous'}
                                        </Link>
                                        <div className="text-[10px] sm:text-xs text-gray-500">
                                            {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleSaveComment(comment.id)}
                                        className={`p-2 rounded-full transition-colors ${savedComments.has(comment.id)
                                                ? 'text-yellow-400 bg-yellow-400/10'
                                                : 'text-gray-500 hover:text-yellow-400 hover:bg-[#222]'
                                            }`}
                                        title={savedComments.has(comment.id) ? "Unsave" : "Save"}
                                    >
                                        <svg className="w-5 h-5" fill={savedComments.has(comment.id) ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            <p className="text-gray-300 leading-relaxed whitespace-pre-wrap mb-4 text-sm sm:text-base">
                                {comment.content}
                            </p>

                            <div className="flex items-center gap-4 pt-4 border-t border-[#222]">
                                <button
                                    onClick={() => handleReaction(comment.id, 'like')}
                                    className={`flex items-center gap-2 text-sm font-medium transition-colors ${userReactions[comment.id] === 'like' ? 'text-blue-400' : 'text-gray-500 hover:text-blue-400'
                                        }`}
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                                    </svg>
                                    <span>{comment.likes || 0}</span>
                                </button>

                                <button
                                    onClick={() => handleReaction(comment.id, 'dislike')}
                                    className={`flex items-center gap-2 text-sm font-medium transition-colors ${userReactions[comment.id] === 'dislike' ? 'text-red-400' : 'text-gray-500 hover:text-red-400'
                                        }`}
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.095c.5 0 .905-.405.905-.905 0-.714.211-1.412.608-2.006L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5" />
                                    </svg>
                                    <span>{comment.dislikes || 0}</span>
                                </button>

                                <button
                                    onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                                    className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-white transition-colors ml-auto"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                                    </svg>
                                    Reply
                                </button>
                            </div>

                            {/* Replies */}
                            {comment.replies && comment.replies.length > 0 && (
                                <div className="mt-4 pl-4 sm:pl-6 border-l-2 border-[#222] space-y-4">
                                    {comment.replies.map((reply: any) => (
                                        <div key={reply.id} className="bg-[#0a0a0a] p-4 rounded-lg">
                                            <div className="flex items-center gap-2 mb-2">
                                                <div className="w-6 h-6 rounded-full bg-[#222] overflow-hidden">
                                                    {reply.user?.avatar_url ? (
                                                        <img src={reply.user.avatar_url} alt={reply.user.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-[10px] text-gray-500">
                                                            {reply.user?.name?.[0] || '?'}
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="text-sm font-bold text-gray-300">
                                                    {reply.user?.display_name || reply.user?.name || 'Anonymous'}
                                                </span>
                                                <span className="text-xs text-gray-600">
                                                    {formatDistanceToNow(new Date(reply.created_at), { addSuffix: true })}
                                                </span>
                                            </div>
                                            <p className="text-gray-400 text-sm">{reply.content}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Reply Input */}
                            {replyingTo === comment.id && (
                                <div className="mt-4 pl-4 sm:pl-6 border-l-2 border-[#333]">
                                    <form onSubmit={(e) => handleReply(e, comment.id)} className="relative">
                                        <textarea
                                            value={replyContent}
                                            onChange={(e) => setReplyContent(e.target.value)}
                                            placeholder="Write a reply..."
                                            className="w-full bg-[#0a0a0a] text-white rounded-xl border border-[#333] p-4 pr-12 focus:outline-none focus:border-blue-500 min-h-[80px] resize-none"
                                            autoFocus
                                        />
                                        <button
                                            type="submit"
                                            disabled={!replyContent.trim()}
                                            className="absolute bottom-3 right-3 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                            </svg>
                                        </button>
                                    </form>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
