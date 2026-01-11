import { SovereignSeal } from "@/components/auth/SovereignSeal";
import { Suspense } from "react";

export default async function SealPage(props: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
    const searchParams = await props.searchParams;
    const commanderName = (typeof searchParams.commander === 'string' ? searchParams.commander : "Commander");
    const merchantId = typeof searchParams.merchant_id === 'string' ? searchParams.merchant_id : "";
    const mode = typeof searchParams.mode === 'string' ? searchParams.mode : "standard";
    const accessToken = typeof searchParams.access_token === 'string' ? searchParams.access_token : "";
    const shop = typeof searchParams.shop === 'string' ? searchParams.shop : "";
    const email = typeof searchParams.email === 'string' ? searchParams.email : "";

    if (!merchantId && mode !== 'provisional') {
        return (
            <div className="flex min-h-screen items-center justify-center bg-black text-white/50">
                Invalid Manifest. No Merchant ID Provided.
            </div>
        );
    }

    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 text-white relative overflow-hidden">
            {/* Background Ambience */}
            <div className="fixed inset-0 z-0">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-zinc-900/50 via-zinc-950 to-black" />
                <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-900/50 to-transparent opacity-20" />
                <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-900/50 to-transparent opacity-20" />
            </div>

            <div className="relative z-10 w-full px-6">
                <SovereignSeal
                    merchantId={merchantId}
                    commanderName={commanderName}
                    mode={mode as 'standard' | 'provisional'}
                    provisionalData={{ accessToken, shop, email }}
                />
            </div>
        </main>
    );
}
