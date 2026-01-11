import { Sidebar } from "@/components/layout/Sidebar";

export default function CommandCenterLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <>
            <Sidebar />
            <main className="pl-20 min-h-screen w-full relative">
                {/* Ambient Background Glows */}
                <div className="fixed top-0 left-0 w-full h-[500px] bg-cyan-500/5 blur-[120px] rounded-full pointer-events-none -translate-y-1/2 z-0"></div>

                <div className="relative z-10 p-8 max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </>
    );
}
