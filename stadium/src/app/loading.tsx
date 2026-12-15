export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col gap-4 px-4 py-12 sm:px-6">
      <div className="skeleton h-4 w-48 rounded-full" />
      <div className="skeleton h-10 w-2/3 rounded-xl" />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-44 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
