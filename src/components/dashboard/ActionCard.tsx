"use client";

import { motion } from "framer-motion";
import { Check, X, Eye, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { approvePurchaseOrder, denyPurchaseOrder } from "@/app/actions/sourcing";
import { useState, useTransition } from "react";
import { ShipmentUploader } from "./ShipmentUploader";

interface ActionCardProps {
    title: string;
    description: string;
    agent: "Sourcing" | "Creative" | "Logistics" | "Director";
    confidence: number;
    status: "Pending" | "Approved" | "Denied";
    purchaseOrderId?: string;
    isEscalated?: boolean;
    poStatus?: string; // "DRAFT" | "SENT" | "RECEIVED"
}

export function ActionCard({ title, description, agent, confidence, status, purchaseOrderId, isEscalated, poStatus }: ActionCardProps) {
    const [isPending, startTransition] = useTransition();
    // HYDRATION FIX: Use DB truth if available (SENT or RECEIVED means Approved)
    const initialStatus = (poStatus === "SENT" || poStatus === "RECEIVED") ? "Approved" : status;
    const [cardStatus, setCardStatus] = useState(initialStatus);
    // Track which action is pending to show spinner on correct button
    const [pendingAction, setPendingAction] = useState<"approve" | "deny" | null>(null);

    const handleApprove = () => {
        if (!purchaseOrderId) return;
        setPendingAction("approve");

        startTransition(async () => {
            try {
                await approvePurchaseOrder(purchaseOrderId);
                setCardStatus("Approved");
            } catch (error) {
                console.error("Approval failed", error);
            } finally {
                setPendingAction(null);
            }
        });
    };

    const handleDeny = () => {
        if (!purchaseOrderId) return;
        setPendingAction("deny");

        startTransition(async () => {
            try {
                await denyPurchaseOrder(purchaseOrderId);
                setCardStatus("Denied");
            } catch (error) {
                console.error("Denial failed", error);
            } finally {
                setPendingAction(null);
            }
        });
    };

    const isApproved = cardStatus === "Approved";
    const isDenied = cardStatus === "Denied";

    // If denied, we might want to hide it or show red. 
    // User requested "disappears from feed", but also "Success State" for approve.
    // I will show badges for both for immediate feedback.

    if (isDenied) return null; // Optimistic removal for Deny as implied by "disappear"

    // Dynamic Styles for Escalation vs Normal
    const containerClasses = isEscalated
        ? "border-red-500/50 bg-red-950/10 shadow-[0_0_20px_rgba(220,38,38,0.15)] hover:bg-red-900/20"
        : `${isApproved ? "border border-emerald-500 bg-emerald-950/20" : "hover:bg-white/[0.05]"}`;

    const gradientClasses = isEscalated
        ? "from-red-500/10 to-transparent opacity-100"
        : `${isApproved ? "from-emerald-500/10 to-transparent opacity-100" : "from-white/5 to-transparent opacity-50 group-hover:opacity-100"}`;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`group relative overflow-hidden rounded-2xl glass-pane p-6 transition-all border ${containerClasses}`}
        >
            {/* Gradient Overlay */}
            <div className={`absolute inset-0 bg-gradient-to-br transition-opacity pointer-events-none ${gradientClasses}`} />

            {/* Agent Indicator Strip */}
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${isEscalated ? "bg-red-500 animate-pulse" :
                agent === "Creative" ? "bg-purple-500" :
                    agent === "Director" ? "bg-amber-500" :
                        agent === "Sourcing" ? "bg-blue-500" : "bg-emerald-500"
                }`} />

            <div className="flex justify-between items-start mb-4 pl-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-mono uppercase tracking-wider ${isEscalated ? "text-red-400 font-bold" :
                            agent === "Creative" ? "text-purple-400" :
                                agent === "Director" ? "text-amber-400" :
                                    agent === "Sourcing" ? "text-blue-400" : "text-emerald-400"
                            }`}>
                            {agent} Agent
                        </span>

                        {isEscalated && (
                            <span className="flex items-center gap-1 text-[10px] bg-red-500/20 text-red-200 px-1.5 py-0.5 rounded border border-red-500/30">
                                ESCALATED
                            </span>
                        )}

                        <span className="text-white/20 text-xs">•</span>
                        <span className="text-xs text-white/40">{confidence}% Confidence</span>
                    </div>
                    <h3 className="text-xl font-light text-white group-hover:text-cyan-200 transition-colors">{title}</h3>
                </div>
                {isApproved ? (
                    <div className="flex items-center gap-2 text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
                        <Check className="w-4 h-4" />
                        <span className="text-xs font-medium uppercase tracking-wider">PO Sent</span>
                    </div>
                ) : (
                    <Button variant="ghost" size="icon" className="text-white/40 hover:text-white">
                        <Eye className="w-5 h-5" />
                    </Button>
                )}
            </div>

            <p className="text-white/60 font-light mb-6 pl-4 leading-relaxed">
                {description}
            </p>

            {!isApproved && (
                <div className="flex items-center gap-3 pl-4">
                    <Button
                        onClick={handleApprove}
                        disabled={isPending || !purchaseOrderId}
                        className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 hover:shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-all min-w-[120px]">
                        {pendingAction === "approve" ? (
                            <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mr-2" />
                        ) : (
                            <Check className="w-4 h-4 mr-2" />
                        )}
                        {pendingAction === "approve" ? "Sending..." : "Approve"}
                    </Button>

                    <Button
                        onClick={handleDeny}
                        disabled={isPending || !purchaseOrderId}
                        variant="outline"
                        className="border-white/10 text-white/60 hover:text-white hover:bg-white/5 hover:border-red-500/30 hover:text-red-400 hover:shadow-[0_0_15px_rgba(239,68,68,0.2)] transition-all">
                        {pendingAction === "deny" ? (
                            <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin mr-2" />
                        ) : (
                            <X className="w-4 h-4 mr-2" />
                        )}
                        Deny
                    </Button>

                    <Button variant="ghost" className="ml-auto text-white/40 hover:text-cyan-400">
                        View Details <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                </div>
            )}

            {isApproved && purchaseOrderId && (
                <div className="pl-4 mt-4 border-t border-white/5 pt-4">
                    <p className="text-xs text-white/40 mb-2 uppercase tracking-widest font-mono">Logistics Handshake</p>
                    <ShipmentUploader poId={purchaseOrderId} />
                </div>
            )}
        </motion.div>
    );
}
