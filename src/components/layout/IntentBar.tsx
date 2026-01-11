"use client";

import { Search, Sparkles, ArrowRight } from "lucide-react";
import { useState } from "react";

interface IntentBarProps {
    onSubmit?: (intent: string) => void;
}

export function IntentBar({ onSubmit }: IntentBarProps) {
    const [intent, setIntent] = useState("");

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (intent.trim() && onSubmit) {
            onSubmit(intent);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto mb-8 relative z-40">
            <div className="relative group">
                {/* Glow Effect */}
                <div className="absolute -inset-0.5 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-2xl opacity-20 group-hover:opacity-40 blur transition duration-1000 group-hover:duration-200"></div>

                {/* Glass Container */}
                <div className="relative flex items-center bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-3 shadow-2xl shadow-[inset_0_0_10px_rgba(34,211,238,0.1)] transition-all duration-300 focus-within:ring-1 focus-within:ring-cyan-500/50">
                    <Sparkles className="w-5 h-5 text-cyan-400 mr-3 animate-pulse" />
                    <input
                        type="text"
                        name="intent"
                        autoComplete="webauthn"
                        value={intent}
                        onChange={(e) => setIntent(e.target.value)}
                        placeholder="Describe your sovereign vision..."
                        className="w-full bg-transparent border-none outline-none text-white placeholder-white/40 text-lg font-light tracking-wide focus:ring-0"
                    />
                    <div className="flex items-center gap-2">
                        {intent.trim() ? (
                            <button type="submit" className="p-1 rounded-md bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500 hover:text-black transition-colors">
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        ) : (
                            <span className="text-xs text-white/30 font-mono px-2 py-1 rounded bg-white/5 border border-white/5">Enter</span>
                        )}
                    </div>
                </div>
            </div>
        </form>
    );
}
