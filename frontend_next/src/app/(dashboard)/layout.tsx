import Sidebar from "@/components/Sidebar";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex flex-row w-full h-full overflow-hidden">
      <Sidebar />
      <main className="flex-1 h-screen overflow-y-auto relative p-8">
        {children}
      </main>
    </div>
  );
}
