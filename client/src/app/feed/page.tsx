"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { TopicCardSkeleton } from "@/components/Skeleton";

interface Topic {
    id: string;
    title: string;
    description: string;
    category: string;
    created_at: string;
    views: number;
    _count: {
        comments: number;
    };
}

type CategoryFilter = 'all' | 'movie' | 'cricket';

export default function FeedPage() {
    const [topics, setTopics] = useState<Topic[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');

    useEffect(() => {
        fetch("http://localhost:3001/api/topics")
            .then((res) => res.json())
            .then((data) => {
                setTopics(data);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    const filteredTopics = activeCategory === 'all'
        ? topics
        : topics.filter(t => t.category === activeCategory);

    if (loading) {
        return (
            <div className="max-w-4xl mx-auto p-4 pt-20">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold tracking-tight text-white mb-4">Latest Topics</h1>
                </header>
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <TopicCardSkeleton key={i} />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto p-4 pt-20">
            <header className="mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-white mb-6">Latest Topics</h1>

                {/* Category Tabs */}
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                    <button
                        onClick={() => setActiveCategory('all')}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeCategory === 'all'
                            ? 'bg-white text-black'
                            : 'bg-[#111] text-gray-400 border border-[#222] hover:border-gray-500'
                            }`}
                    >
                        All
                    </button>
                    <button
                        onClick={() => setActiveCategory('movie')}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeCategory === 'movie'
                            ? 'bg-purple-900 text-purple-200'
                            : 'bg-[#111] text-gray-400 border border-[#222] hover:border-gray-500'
                            }`}
                    >
                        🎬 Movies
                    </button>
                    <button
                        onClick={() => setActiveCategory('cricket')}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeCategory === 'cricket'
                            ? 'bg-blue-900 text-blue-200'
                            : 'bg-[#111] text-gray-400 border border-[#222] hover:border-gray-500'
                            }`}
                    >
                        🏏 Cricket
                    </button>
                </div>
            </header>

            <div className="space-y-4">
                {filteredTopics.map((topic) => (
                    <Link
                        key={topic.id}
                        href={`/topic/${topic.id}`}
                        className="block p-4 sm:p-6 bg-[#111] rounded-xl border border-[#222] hover:border-gray-500 transition-colors"
                    >
                        <div className="flex justify-between items-start mb-2">
                            <span className={`text-[10px] sm:text-xs font-bold px-2 sm:px-3 py-1 rounded-full ${topic.category === 'movie' ? 'bg-purple-900 text-purple-200' : 'bg-blue-900 text-blue-200'
                                }`}>
                                {topic.category.toUpperCase()}
                            </span>
                            <span className="text-[10px] sm:text-xs text-gray-500">
                                {formatDistanceToNow(new Date(topic.created_at), { addSuffix: true })}
                            </span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-bold mb-2 text-white">{topic.title}</h2>
                        <p className="text-sm sm:text-base text-gray-400 line-clamp-2 mb-4 leading-relaxed">{topic.description}</p>
                        <div className="flex items-center gap-4 text-xs sm:text-sm text-gray-500">
                            <div className="flex items-center gap-1">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                <span>{topic.views || 0} views</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                </svg>
                                <span>{topic._count.comments} comments</span>
                            </div>
                        </div>
                    </Link>
                ))}

                {filteredTopics.length === 0 && (
                    <div className="text-center py-12 text-gray-500">
                        <p>No {activeCategory !== 'all' ? activeCategory : ''} topics yet</p>
                    </div>
                )}
            </div>
        </div>
    );
}
