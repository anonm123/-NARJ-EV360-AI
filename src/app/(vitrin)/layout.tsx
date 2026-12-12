import { Footer } from '@/components/site/footer';
import { CinemaHeader } from '@/components/cinema/cinema-header';

export default function VitrinLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#icerik" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-[#0A1220]">
        İçeriğe geç
      </a>
      <CinemaHeader />
      <main id="icerik">{children}</main>
      <Footer />
    </>
  );
}
