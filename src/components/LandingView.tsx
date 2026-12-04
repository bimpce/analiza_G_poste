import { GoogleSignInButton } from './GoogleSignInButton';

interface LandingViewProps {
  onSignIn: () => void;
  isLoggingIn: boolean;
  authError: string | null;
}

const WORKFLOW_STEPS = [
  {
    index: '01.',
    title: 'Prijava z Google računom',
    detail:
      'Poveži svoj Gmail račun z dovoljenjem izključno za branje glav sporočil in oznak.',
  },
  {
    index: '02.',
    title: 'Zajem vse pošte (All Mail)',
    detail:
      'Aplikacija zaporedno pregleda vsa prispela sporočila z možnostjo pavze, nadaljevanja ali časovne omejitve.',
  },
  {
    index: '03.',
    title: 'Združevanje in štetje',
    detail:
      'Različice prikaznih imen se poenotijo na edinstven e-poštni naslov z natančnim številom prejetih sporočil.',
  },
  {
    index: '04.',
    title: 'Izvoz poročila',
    detail:
      'Prenesi urejeno tabelo v CSV (s podporo za šumnike v Excelu), JSON, kopiraj TSV ali natisni PDF.',
  },
];

const REPORT_COLUMNS = [
  { name: 'E-poštni naslov', description: 'Normaliziran edinstven naslov pošiljatelja z malimi črkami.' },
  { name: 'Prikazno ime', description: 'Najpogostejše ime ob naslovu in vpogled v vse različice.' },
  { name: 'Domena', description: 'Združevanje več različnih naslovov iste organizacije ali domene.' },
  { name: 'Število sporočil', description: 'Natančen seštevek prispelih sporočil in odstotni delež.' },
  { name: 'Neprebrano', description: 'Koliko sporočil tega pošiljatelja je še označenih kot neprebranih.' },
  { name: 'Časovni razpon', description: 'Datum prvega in zadnjega prejetega sporočila v izbranem obsegu.' },
];

const PRIVACY_POINTS = [
  {
    title: 'Brez branja vsebine',
    text: 'Dostop je omejen izključno na glave (From, Date, Subject) in oznake. Besedilo sporočil in priloge se nikoli ne prenesejo.',
  },
  {
    title: 'Brez sprememb v Gmailu',
    text: 'Aplikacija deluje strogo v načinu branja. Ne more pošiljati, urejati, označevati ali brisati tvoje pošte.',
  },
  {
    title: 'Lokalna obdelava in žeton v pomnilniku',
    text: 'Celotno štetje poteka neposredno v tvojem brskalniku. Dostopni žeton se hrani le v pomnilniku in se ob odjavi izbriše.',
  },
];

export function LandingView({
  onSignIn,
  isLoggingIn,
  authError,
}: LandingViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Poštni Pregled
          </a>

          <nav
            aria-label="Glavna navigacija"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#postopek"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Postopek
            </a>
            <a
              href="#porocilo"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Struktura poročila
            </a>
            <a
              href="#zasebnost"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Zasebnost
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isLoggingIn}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {isLoggingIn ? 'Prijavljanje …' : 'Prijava'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero 2-column split */}
        <section className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-700 mb-3">
                Poročilo pošiljateljev za Gmail · Vsa pošta (All Mail)
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] text-balance max-w-2xl">
                Vsak pošiljatelj in natančno število prispelih sporočil na enem mestu.
              </h1>
              <p className="mt-6 text-base text-slate-600 leading-relaxed max-w-xl">
                Prijavi se s svojim Google računom za pregled vseh prispelih sporočil v mapi{' '}
                <span className="font-medium text-slate-800">Vsa pošta</span>. Aplikacija zbere vsak
                različen e-poštni naslov, prešteje njegova sporočila, združi domene in pripravi
                poročilo za prenos.
              </p>

              <div className="mt-8 flex flex-col items-start gap-4">
                <GoogleSignInButton
                  onClick={onSignIn}
                  loading={isLoggingIn}
                  label="Prijava z Googlom"
                />

                {authError && (
                  <div
                    role="alert"
                    className="w-full max-w-lg rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    {authError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                  <span>Samo metapodatki</span>
                  <span aria-hidden="true">·</span>
                  <span>Brez branja vsebine</span>
                  <span aria-hidden="true">·</span>
                  <span>Izvoz v CSV in JSON</span>
                  <span aria-hidden="true">·</span>
                  <span>Brez shranjevanja na strežniku</span>
                </div>
              </div>
            </div>

            <div
              id="postopek"
              className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-7 flex flex-col justify-between"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
                  Kako poteka izdelava poročila
                </h2>
                <ol className="divide-y divide-slate-200">
                  {WORKFLOW_STEPS.map((step) => (
                    <li key={step.index} className="py-4 first:pt-4 last:pb-0">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                          {step.index}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {step.title}
                          </h3>
                          <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                            {step.detail}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* Report structure */}
        <section
          id="porocilo"
          className="border-t border-slate-200 bg-white py-16"
        >
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Kaj vsebuje poročilo
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Po končanem ali začasno ustavljenem zajemu lahko rezultate iščeš, razvrščaš po
                kateremkoli stolpcu, pregledaš po domenah ter izvoziš celoten ali filtriran seznam.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-slate-200">
              {REPORT_COLUMNS.map((col) => (
                <div
                  key={col.name}
                  className="p-6 border-r border-b border-slate-200 bg-white"
                >
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {col.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {col.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section id="zasebnost" className="border-t border-slate-200 bg-slate-50 py-16">
          <div className="max-w-6xl mx-auto px-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Najmanjši potreben obseg dostopa
            </h2>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
              {PRIVACY_POINTS.map((point) => (
                <div key={point.title} className="pt-4 border-t border-slate-300">
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {point.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {point.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>Poštni Pregled · Analiza pošiljateljev Gmail (All Mail)</span>
          <span>Podatki se obdelujejo izključno lokalno v brskalniku.</span>
        </div>
      </footer>
    </div>
  );
}
