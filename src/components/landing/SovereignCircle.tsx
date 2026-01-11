"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Brain, Coins, Eye, Truck, CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import { useState, useEffect } from "react";

const agents = [
    { id: "sourcing", name: "Sourcing", role: "Oracle", icon: Brain, color: "text-cyan-400", bg: "bg-cyan-500/10", border: "border-cyan-500/20" },
    { id: "finance", name: "Finance", role: "Treasurer", icon: Coins, color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
    { id: "creative", name: "Creative", role: "Architect", icon: Sparkles, color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" },
    { id: "logistics", name: "Logistics", role: "Inspector", icon: Eye, color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
];

const phases = [
    {
        id: 1,
        title: "Handshake 1: The Audit",
        from: "sourcing",
        to: "finance",
        message: "Stockout Risk Detected. Requesting Capital.",
        response: "ROI Grade: A. Safe-to-Spend Approved.",
        status: "Capital Released"
    },
    {
        id: 2,
        title: "Handshake 2: The Staging",
        from: "sourcing",
        to: "creative",
        message: "PO #4029 Confirmed. Inbound 500 Units.",
        response: "Campaigns Generating... Staged in Void.",
        status: "Assets Staged"
    },
    {
        id: 3,
        title: "Handshake 3: The Reality Check",
        from: "logistics",
        to: "all",
        message: " shipment_verified_v1.jpg analysis complete.",
        response: "Discrepancy: 0%. Triggering Go-Live.",
        status: "System Calibrated"
    }
];

export function SovereignCircle() {
    const [activePhase, setActivePhase] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setActivePhase((prev) => (prev + 1) % phases.length);
        }, 6000); // 6 second cycle per phase
        return () => clearInterval(timer);
    }, []);

    const currentPhase = phases[activePhase];

    return (
        <div className="w-full max-w-5xl mx-auto p-8 relative min-h-[600px] flex flex-col items-center justify-center">

            {/* Background Pulse Grid */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/5 via-transparent to-transparent opacity-50" />

            <div className="relative z-10 w-full grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-32 items-center justify-items-center">

                {/* Top Row */}
                <AgentNode agent={agents[0]} isActive={currentPhase.from === 'sourcing' || currentPhase.to === 'sourcing' || currentPhase.to === 'all'} />
                <AgentNode agent={agents[1]} isActive={currentPhase.from === 'finance' || currentPhase.to === 'finance' || currentPhase.to === 'all'} />

                {/* Connection Lines (Visual Abstraction) */}
                <div className="absolute inset-0 pointer-events-none hidden md:block">
                    <svg className="w-full h-full visible">
                        {/* Dynamic Connecting Lines could go here, for now simple absolute positioning indicators */}
                    </svg>
                </div>

                {/* Bottom Row */}
                <AgentNode agent={agents[2]} isActive={currentPhase.from === 'creative' || currentPhase.to === 'creative' || currentPhase.to === 'all'} />
                <AgentNode agent={agents[3]} isActive={currentPhase.from === 'logistics' || currentPhase.to === 'logistics' || currentPhase.to === 'all'} />
            </div>

            {/* Central Intelligence / Message Bus */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentPhase.id}
                        initial={{ opacity: 0, scale: 0.9, filter: "blur(10px)" }}
                        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                        exit={{ opacity: 0, scale: 1.1, filter: "blur(10px)" }}
                        transition={{ duration: 0.5 }}
                        className="glass-pane rounded-2xl p-6 border border-white/10 relative overflow-hidden"
                    >
                        {/* Progress Bar */}
                        <motion.div
                            initial={{ width: "0%" }}
                            animate={{ width: "100%" }}
                            transition={{ duration: 6, ease: "linear" }}
                            className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-cyan-500 via-purple-500 to-emerald-500"
                        />

                        <h4 className="text-xs font-mono uppercase tracking-widest text-white/40 mb-4">{currentPhase.title}</h4>

                        <div className="space-y-4">
                            <div className="flex items-start gap-3">
                                <div className="mt-1 w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
                                <p className="text-sm text-cyan-200 font-light">{currentPhase.message}</p>
                            </div>

                            <div className="flex items-start gap-3 justify-end text-right">
                                <div className="text-sm text-white/80 font-light">{currentPhase.response}</div>
                                <div className="mt-1 w-2 h-2 rounded-full bg-white/50" />
                            </div>
                        </div>

                        <div className="mt-6 flex justify-center">
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" />
                                {currentPhase.status}
                            </span>
                        </div>
                    </motion.div>
                </AnimatePresence>
            </div>

        </div>
    );
}

function AgentNode({ agent, isActive }: { agent: any, isActive: boolean }) {
    return (
        <motion.div
            animate={{
                scale: isActive ? 1.05 : 1,
                opacity: isActive ? 1 : 0.3,
                filter: isActive ? "grayscale(0%)" : "grayscale(80%)"
            }}
            transition={{ duration: 0.5 }}
            className={`relative p-6 rounded-2xl border ${isActive ? agent.border : 'border-white/5'} ${isActive ? agent.bg : 'bg-transparent'} backdrop-blur-sm flex flex-col items-center justify-center gap-4 w-40 h-40`}
        >
            <agent.icon className={`w-8 h-8 ${agent.color}`} />
            <div className="text-center">
                <div className="text-sm font-medium text-white">{agent.name}</div>
                <div className="text-[10px] uppercase tracking-wider text-white/40">{agent.role}</div>
            </div>

            {isActive && (
                <div className="absolute -inset-1 rounded-2xl border border-white/10 animate-pulse opacity-50" />
            )}
        </motion.div>
    )
}
