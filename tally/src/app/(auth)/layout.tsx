export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-black rounded-2xl mb-4">
            <span className="text-white font-serif italic text-3xl">T</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Tally</h1>
          <p className="text-sm text-stone-500 mt-1">Personal finance, offline first</p>
        </div>
        {children}
      </div>
    </div>
  )
}
