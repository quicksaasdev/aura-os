import { prisma } from "@/lib/db";
export const runtime = 'nodejs';
import { IntentBar } from "@/components/layout/IntentBar";
import { ActionCard } from "@/components/dashboard/ActionCard";
import { ExecutiveBriefingCard } from "@/components/dashboard/ExecutiveBriefingCard";
import { checkInventoryLevels } from "@/services/inventory-service";

export default async function Home(props: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const searchParams = await props.searchParams;
  const commanderName = (typeof searchParams.commander === 'string' ? searchParams.commander : "Commander") || "Commander";

  // 0. Resolve Tenant Context
  let merchant = await prisma.merchant.findFirst({
    where: { name: commanderName }
  });

  if (!merchant) {
    // Fallback: Try to find ANY merchant (e.g. initial setup)
    merchant = await prisma.merchant.findFirst();
  }

  if (!merchant) {
    return <div className="p-20 text-center text-white/50">System Offline. No Merchant Found.</div>;
  }

  // Trigger the Logic Loop (Fire and forget style, or await but ignore result)
  try {
    await checkInventoryLevels(merchant.id);
  } catch (e) {
    console.error("Inventory check failed:", e);
  }

  // Fetch true state from Database (SCOPED)
  // Director Agent writes to AgentAuditLog (TRIAGE or SOURCING)
  let logs: any[] = [];
  try {
    logs = await prisma.agentAuditLog.findMany({
      where: { merchant_id: merchant.id },
      orderBy: { created_at: 'desc' },
      take: 20
    });
  } catch (e) {
    console.error("Failed to fetch logs:", e);
    // Fallback to empty if DB is borked
  }

  // Filter out dismissed items AND Staged Creative Assets
  const activeLogs = logs.filter((log) => {
    if (log.status === "DISMISSED") return false;

    // STAGING FILTER: Hide Creative Assets if they are STAGED and not ready
    if (log.agent_type === "CREATIVE") {
      const reasoning = log.reasoning_path as any;
      if (reasoning?.visibility === "STAGED" && reasoning?.release_date) {
        const releaseDate = new Date(reasoning.release_date);
        if (new Date() < releaseDate) {
          return false; // Still in staging
        }
      }
    }

    return true;
  });

  // Fetch derived data for hydration (e.g. Product Names for Briefings, PO statuses for logic)
  const allProductIds = activeLogs.flatMap(log => {
    const path = log.reasoning_path as any;
    if (log.agent_type === 'DIRECTOR' && path?.related_products) {
      return path.related_products;
    }
    return [];
  });

  const uniqueProductIds = Array.from(new Set(allProductIds)) as string[];

  const products = await prisma.product.findMany({
    where: { id: { in: uniqueProductIds } },
    select: { id: true, name: true, sku: true }
  });

  const productMap = new Map<string, { id: string; name: string; sku: string }>(products.map(p => [p.id, p]));

  // Identification Sets (to prevent dupes)
  const coveredProductIds = new Set<string>();
  const coveredPoIds = new Set<string>();

  activeLogs.forEach(log => {
    if (log.agent_type === 'DIRECTOR') {
      const path = log.reasoning_path as any;
      if (path?.related_products) {
        path.related_products.forEach((id: string) => coveredProductIds.add(id));
      }
      if (path?.purchase_order_ids) {
        path.purchase_order_ids.forEach((id: string) => coveredPoIds.add(id));
      }
    }
  });

  // PRE-FETCH PO STATUSES
  const poIdsToFetch = activeLogs.flatMap((log): string[] => {
    const reasoning = log.reasoning_path as any;
    const ids: string[] = [];
    if (reasoning?.purchase_order_id) ids.push(reasoning.purchase_order_id);
    if (reasoning?.purchase_order_ids && Array.isArray(reasoning.purchase_order_ids)) {
      ids.push(...reasoning.purchase_order_ids);
    }
    return ids;
  }).filter(Boolean);

  const poStatusMap = new Map<string, string>();

  if (poIdsToFetch.length > 0) {
    // Dedup IDs before query
    const uniquePoIds = Array.from(new Set(poIdsToFetch));
    const poStatuses = await prisma.purchaseOrder.findMany({
      where: { id: { in: uniquePoIds } },
      select: { id: true, status: true }
    });
    poStatuses.forEach((p: { id: string; status: string }) => poStatusMap.set(p.id, p.status));
  }


  // Map to UI format
  const sourcingActions = activeLogs.flatMap((log): any[] => {
    const reasoning = log.reasoning_path as any || {};

    // Filter Logic: If this is a Sourcing log, check if it's covered by a Briefing
    if (log.agent_type === "SOURCING") {
      const poId = reasoning.purchase_order_id;
      const relatedProducts = reasoning.related_products || [];

      const isCoveredByPo = poId && coveredPoIds.has(poId);
      const isCoveredByProduct = relatedProducts.some((id: string) => coveredProductIds.has(id));

      if (isCoveredByPo || isCoveredByProduct) {
        return []; // Hide this card
      }
    }

    if (log.agent_type === "DIRECTOR") {
      // Hydrate product details
      const briefingProducts = (reasoning.related_products || []).map((id: string) => {
        const p = productMap.get(id);
        return p ? { name: p.name, sku: p.sku } : { name: "Unknown Product", sku: id };
      });

      // Hydration Check for Batch Approval
      const batchPoIds = reasoning.purchase_order_ids || [];
      const areAllApproved = batchPoIds.length > 0 && batchPoIds.every((id: string) => {
        const status = poStatusMap.get(id);
        // Assuming DRAFT is the only "Pending" state for now. SENT/RECEIVED means processed.
        return status && status !== 'DRAFT';
      });

      return [{
        id: log.id,
        type: "BRIEFING",
        agent: "Director",
        summary: reasoning.summary || "Executive Briefing prepared.",
        priority: "High",
        totalRevenueRisk: reasoning.totalRevenueRisk || 0,
        purchaseOrderIds: batchPoIds,
        products: briefingProducts,
        isApprovedInitial: areAllApproved,
        confidence: 99
      }];
    }

    // Default Action Mapping (Sourcing, Logistics, etc.)
    const isEscalated = reasoning.priority === "High" || (reasoning.reasoning && reasoning.reasoning.includes("ESCALATION"));
    const agentName = log.agent_type.charAt(0) + log.agent_type.slice(1).toLowerCase();

    // Hydrate PO Status from Map
    const currentPoStatus = reasoning.purchase_order_id ? poStatusMap.get(reasoning.purchase_order_id) : undefined;

    return [{
      id: log.id,
      type: "SOURCING",
      agent: agentName,
      title: log.action_taken,
      description: reasoning.summary || reasoning.financeNote || reasoning.reasoning || reasoning.content || "Action required.",
      confidence: reasoning.confidence || 100,
      status: "Pending" as const,
      purchaseOrderId: reasoning.purchase_order_id || (reasoning.purchase_order_ids ? reasoning.purchase_order_ids[0] : undefined),
      isEscalated,
      poStatus: currentPoStatus
    }];
  });

  const staticApprovals = [
    {
      id: "static-1",
      type: "SOURCING",
      agent: "Creative" as const,
      title: "Q1 Campaign Assets Generated",
      description: "The Creative Agent has generated 3 distinct variations for the upcoming Q1 digital campaign found in the brief. Variations focus on 'Minimalist Luxury', 'Urban Future', and 'Eco-Conscious' themes.",
      confidence: 98,
      status: "Pending" as const,
    },
    {
      id: "static-3",
      type: "SOURCING",
      agent: "Logistics" as const,
      title: "Route Optimization Proposal",
      description: "Detected a 12% potential saving on EU distribution routes by shifting to rail from air for non-urgent restocking. Impact on delivery time is < 24 hours.",
      confidence: 89,
      status: "Pending" as const,
      purchaseOrderId: undefined,
    }
  ];

  const approvals = [...sourcingActions, ...staticApprovals];

  return (
    <div className="space-y-12 pb-20">
      <div className="pt-8">
        <h1 className="text-4xl font-light text-center mb-2 tracking-tight text-white/90">Good evening, {commanderName}.</h1>
        <p className="text-center text-white/40 font-light mb-12">System nominal. {approvals.length} pending actions require your attention.</p>

        <IntentBar />
      </div>

      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6 px-2">
          <h2 className="text-lg font-light text-white/80">Approval Feed</h2>
          <div className="flex gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
            <span className="text-xs text-cyan-400 uppercase tracking-widest font-mono">Live Stream</span>
          </div>
        </div>

        <div className="space-y-4">
          {approvals.map((item: any) => (
            item.type === "BRIEFING" ? (
              <ExecutiveBriefingCard
                key={item.id}
                summary={item.summary}
                totalRevenueRisk={item.totalRevenueRisk}
                purchaseOrderIds={item.purchaseOrderIds}
                priority={item.priority}
                relatedProductIds={[]}
                products={item.products}
                isApprovedInitial={item.isApprovedInitial}
              />
            ) : (
              <ActionCard
                key={`${item.id}-${item.status}`}
                title={item.title}
                description={item.description}
                agent={item.agent}
                confidence={item.confidence}
                status={item.status}
                purchaseOrderId={item.purchaseOrderId}
                isEscalated={item.isEscalated}
                poStatus={item.poStatus}
              />
            )
          ))}
        </div>
      </div>
    </div>
  );
}
