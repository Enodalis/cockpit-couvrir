// L'écran du cockpit. Socle : l'en-tête seul ; le bloc Audience arrive au lot 1.

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-ecran px-4 py-6 sm:px-8 sm:py-8">
      <header>
        <p className="text-xs font-medium uppercase tracking-capitales text-brume">Couvrir or not</p>
        <h1 className="font-heading text-titre font-bold tracking-tight text-foin">Cockpit</h1>
      </header>
    </main>
  );
}
