"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";

interface Topic {
    id: string;
    title: string;
    description: string;
    category: string;
    created_at: string;
    _count: {
        comments: number;
    };
}

export default function SearchPage() {
    const searchParams = useSearchParams();
    const query = searchParams.get("q");
    const [topics, setTopics] = useState<Topic[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (query) {
            setLoading(true);
            fetch(`http://localhost:3001/api/topics?search=${encodeURIComponent(query)}`)
                .then(res => res.json())
                .then(data => {
                    setTopics(data);
                    setLoading(false);
                })
                .catch(() => setLoading(false));
        }
    }, [query]);

    if (loading) return <div className="p-8 text-center text-gray-500">Searching...</div>;

    return (
        <div className="max-w-4xl mx-auto p-4">
            <h1 className="text-2xl font-bold text-white mb-6">
                Search results for "{query}"
            </h1>

            {topics.length === 0 ? (
                <p className="text-gray-500">No topics found.</p>
            ) : (
                <div className="space-y-4">
                    {topics.map((topic) => (
                        <Link
                            key={topic.id}
                            href={`/topic/${topic.id}`}
                            className="block p-6 bg-[#111] rounded-xl border border-[#222] hover:border-gray-500 transition-colors"
                        >
                            <div className="flex justify-between items-start mb-2">
                                <span className={`text-xs font-bold px-3 py-1 rounded-full ${topic.category === 'movie' ? 'bg-purple-900 text-purple-200' : 'bg-blue-900 text-blue-200'
                                    }`}>
                                    {topic.category.toUpperCase()}
                                </span>
                                <span className="text-xs text-gray-500">
                                    {formatDistanceToNow(new Date(topic.created_at), { addSuffix: true })}
                                </span>
                            </div>
                            <h2 className="text-xl font-bold mb-2 text-white">{topic.title}</h2>
                            <p className="text-gray-400 line-clamp-2 mb-4 leading-relaxed">{topic.description}</p>
                            <div className="flex items-center text-sm text-gray-500">
                                <span>{topic._count.comments} comments</span>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
