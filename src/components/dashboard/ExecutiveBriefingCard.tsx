"use client";

import { motion } from "framer-motion";
import { Check, ShieldAlert, Sparkles, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { approveBatchPurchaseOrders } from "@/app/actions/sourcing";
import { useState, useTransition } from "react";

interface ExecutiveBriefingCardProps {
    summary: string;
    totalRevenueRisk: number;
    purchaseOrderIds: string[];
    priority: "High" | "Medium" | "Low";
    relatedProductIds: string[]; // In a real app we'd fetch names, for now maybe just IDs or fetched server side?
    // Let's assume passed in as generic "Product count" or we rely on the summary text.
    // The requirement says "Product List names and SKUs". 
    // The log only has IDs. Fetching names would require an extra DB call in page.tsx. 
    // For now, I'll assume we pass productNames if available, or just show "3 Products".
    // Actually, let's stick to the prompt: "Hover-to-Reveal... names and SKUs".
    // I'll update page.tsx to fetch these details.
    products: { name: string; sku: string }[];
    isApprovedInitial: boolean;
}

export function ExecutiveBriefingCard({ summary, totalRevenueRisk, purchaseOrderIds, priority, products, isApprovedInitial }: ExecutiveBriefingCardProps) {
    const [isPending, startTransition] = useTransition();
    const [isApproved, setIsApproved] = useState(isApprovedInitial);

    const handleBatchApprove = () => {
        if (!purchaseOrderIds || purchaseOrderIds.length === 0) return;

        startTransition(async () => {
            try {
                await approveBatchPurchaseOrders(purchaseOrderIds);
                setIsApproved(true);
            } catch (error) {
                console.error("Batch approval failed", error);
            }
        });
    };

    if (isApproved) {
        return (
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl glass-pane p-8 border border-emerald-500/30 bg-emerald-950/30 flex flex-col items-center justify-center text-center space-y-4"
            >
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mb-2 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                    <Check className="w-8 h-8 text-emerald-400" />
                </div>
                <h3 className="text-2xl font-light text-white tracking-tight">Directives Executed</h3>
                <p className="text-white/60">Logistics & Creative have been synchronized.</p>
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="group relative overflow-hidden rounded-2xl glass-pane p-0 border border-amber-500/20 bg-black/60 backdrop-blur-xl transition-all hover:bg-black/70"
        >
            {/* Matte Gold Agent Strip */}
            <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-amber-300 via-amber-600 to-amber-900" />

            {/* Header Section */}
            <div className="p-6 border-b border-white/5 relative">
                <div className="absolute top-0 right-0 p-4 opacity-50 group-hover:opacity-100 transition-opacity">
                    <Sparkles className="w-12 h-12 text-amber-500/10" />
                </div>

                <div className="flex justify-between items-start mb-2 pl-2">
                    <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-serif uppercase tracking-widest flex items-center gap-2">
                            <ShieldAlert className="w-3 h-3" />
                            Director Briefing
                        </span>
                        {priority === "High" && (
                            <span className="flex h-2 w-2 relative">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="p-8 pl-10 grid grid-cols-1 md:grid-cols-3 gap-8">

                {/* Summary Column */}
                <div className="md:col-span-2 space-y-6">
                    <div>
                        <h3 className="text-base text-white/40 uppercase tracking-widest mb-3 text-xs font-mono">Executive Synthesis</h3>
                        <p className="text-xl leading-relaxed font-light text-white/90 border-l-2 border-white/10 pl-6 italic">
                            "{summary}"
                        </p>
                    </div>

                    {/* Product List (Hover Reveal) */}
                    <div className="group/list">
                        <h4 className="text-xs text-white/40 uppercase tracking-widest mb-2 font-mono flex items-center gap-2 cursor-help w-fit">
                            Affected Inventory ({products.length})
                            <span className="opacity-0 group-hover/list:opacity-100 transition-opacity text-[10px] normal-case tracking-normal text-white/30">
                                (Hover to reveal)
                            </span>
                        </h4>
                        <div className="flex flex-wrap gap-2 opacity-60 hover:opacity-100 transition-opacity">
                            {products.map((p, i) => (
                                <span key={i} className="px-2 py-1 bg-white/5 rounded text-xs text-white/70 border border-white/5">
                                    {p.name} <span className="text-white/30">[{p.sku}]</span>
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Metrics & Action Column */}
                <div className="flex flex-col justify-between space-y-8 border-l border-white/5 pl-8">

                    {/* Revenue Ticker */}
                    <div>
                        <h3 className="text-xs text-amber-500/60 uppercase tracking-widest mb-1 font-mono">Revenue at Risk</h3>
                        <div className="flex items-baseline gap-1 text-red-400">
                            <TrendingDown className="w-5 h-5" />
                            <span className="text-3xl font-light tracking-tighter">
                                ${totalRevenueRisk.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                            </span>
                            <span className="text-sm text-red-500/50">/ day</span>
                        </div>
                    </div>

                    {/* Action Bridge */}
                    <div className="pt-4">
                        <Button
                            onClick={handleBatchApprove}
                            disabled={isPending}
                            className="w-full bg-gradient-to-r from-amber-600 to-amber-800 hover:from-amber-500 hover:to-amber-700 text-black font-medium border-none shadow-[0_0_20px_rgba(217,119,6,0.2)] hover:shadow-[0_0_30px_rgba(217,119,6,0.4)] transition-all h-12 text-sm tracking-wide uppercase"
                        >
                            {isPending ? (
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                                    <span>Executing...</span>
                                </div>
                            ) : (
                                "Execute Batch Approval"
                            )}
                        </Button>
                        <p className="text-[10px] text-center mt-3 text-white/20 font-mono">
                            Auto-triggers Creative & Logistics
                        </p>
                    </div>

                </div>
            </div>
        </motion.div>
    );
}
