"use client";

import { motion } from "framer-motion";
import { Brain, Database, Truck, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const agents = [
    { id: "sourcing", icon: Database, label: "Sourcing", color: "text-blue-400" },
    { id: "creative", icon: Brain, label: "Creative", color: "text-purple-400" },
    { id: "logistics", icon: Truck, label: "Logistics", color: "text-emerald-400" },
];

export function Sidebar() {
    return (
        <aside className="fixed left-0 top-0 h-screen w-20 flex flex-col items-center py-8 z-50 pointer-events-none">
            {/* Glass Container - separate to allow pointer events only on interactive parts if preferred, 
            but here we make the whole bar interactive */}
            <div className="absolute inset-0 w-full h-full bg-sidebar/30 backdrop-blur-xl border-r border-sidebar-border pointer-events-auto" />

            {/* Brand Icon */}
            <div className="relative z-10 mb-12 pointer-events-auto">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
                    <Activity className="w-6 h-6 text-white" />
                </div>
            </div>

            {/* Hive Pulse Agents */}
            <nav className="relative z-10 flex flex-col gap-8 pointer-events-auto">
                {agents.map((agent) => (
                    <AgentIcon key={agent.id} agent={agent} />
                ))}
            </nav>
        </aside>
    );
}

function AgentIcon({ agent }: { agent: typeof agents[0] }) {
    // Define the specific glow color based on the agent ID
    const glowClass = agent.id === 'sourcing'
        ? "shadow-[0_0_15px_rgba(6,182,212,0.4)]" // Cyan
        : agent.id === 'creative'
            ? "shadow-[0_0_15px_rgba(168,85,247,0.4)]" // Purple
            : "shadow-[0_0_15px_rgba(16,185,129,0.4)]"; // Emerald (Logistics)

    return (
        <motion.div
            whileHover={{ scale: 1.1 }}
            animate={{ scale: [1, 1.05, 1] }}
            transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
                delay: agent.id === 'creative' ? 0.5 : agent.id === 'logistics' ? 1 : 0
            }}
            className={cn(
                "group relative flex items-center justify-center w-12 h-12 rounded-xl bg-white/5 border border-white/5 transition-colors cursor-pointer",
                "hover:bg-white/10 hover:border-white/20",
                glowClass // Apply the static pulsing glow or just keep it active? User request implied dynamic but simple addition.
                // Actually, user said: "Add a dynamic Neon Glow" ... "Animate the glow to 'pulse' using a scale"
            )}
        >
            <agent.icon className={cn("w-6 h-6 opacity-70 group-hover:opacity-100 transition-opacity", agent.color)} />

            {/* Pulsing Status Dot - Retaining this as it adds to the effect */}
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5">
                <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping",
                    agent.id === 'creative' ? 'bg-purple-500' :
                        agent.id === 'sourcing' ? 'bg-cyan-500' : 'bg-emerald-500'
                )}></span>
                <span className={cn("relative inline-flex rounded-full h-2.5 w-2.5",
                    agent.id === 'creative' ? 'bg-purple-500' :
                        agent.id === 'sourcing' ? 'bg-cyan-500' : 'bg-emerald-500'
                )}></span>
            </span>
        </motion.div>
    )
}
