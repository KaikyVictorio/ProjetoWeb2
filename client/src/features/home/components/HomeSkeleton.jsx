export default function HomeSkeleton() {
  const bloco = 'animate-pulse rounded-2xl bg-neutral-200/70';
  return (
    <div role="status" aria-label="Carregando" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-8">
        <div className={`${bloco} h-[270px]`} />
        <div className={`${bloco} h-[360px]`} />
        <div className={`${bloco} h-[360px]`} />
      </div>
      <div className="space-y-5">
        <div className={`${bloco} h-[210px]`} />
        <div className={`${bloco} h-[260px]`} />
        <div className={`${bloco} h-[190px]`} />
      </div>
    </div>
  );
}
