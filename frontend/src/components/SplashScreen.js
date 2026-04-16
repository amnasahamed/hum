export default function SplashScreen() {
  return (
    <div className="fixed inset-0 bg-[#0F0F0F] flex flex-col items-center justify-center z-50" data-testid="splash-screen">
      <h1 className="font-display text-6xl sm:text-7xl text-amber-500 mb-6 tracking-tight">hum</h1>
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
        </span>
        <p className="text-[#9CA3AF] text-sm tracking-wide">Finding what's alive near you...</p>
      </div>
    </div>
  );
}
