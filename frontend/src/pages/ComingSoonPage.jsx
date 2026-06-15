function ComingSoonPage({ title = "Module" }) {
  return (
    <section className="rounded-2xl border border-brownpos-100 bg-white p-8 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-wide text-brownpos-600">Phase 4B</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        This page shell is ready. Full CRUD and integration for this module will be implemented in the next frontend phase.
      </p>
    </section>
  );
}

export default ComingSoonPage;

