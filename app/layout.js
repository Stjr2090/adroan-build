import localFont from 'next/font/local';
import BrandLockup from '@/components/BrandLockup';
import { Inter } from 'next/font/google';
import './globals.css';
import './page-transitions.css';
import SiteHeader from '@/components/SiteHeader';
import SmoothScroll from '@/components/SmoothScroll';
import ViewTransitionSetup from '@/components/ViewTransitionSetup';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jakarta = localFont({
  src: '../public/fonts/PlusJakartaSans.ttf',
  variable: '--font-jakarta',
  display: 'swap',
  weight: '200 800',
});

export const metadata = {
  title: 'Adroan – Solutions built with communities, for communities',
  description: 'Solutions built with communities, for communities.',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jakarta.variable}`}>
      <body>
        {/* Parse-time, pre-paint: align the route's scene/theme/strip before
            the header can paint, so sub-pages (e.g. /hinga) never flash the
            Home landing theme. Values match SiteHeader's own logic exactly. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var p=location.pathname.replace(/\\/+$/,'').replace(/^\\/+/,'')||'landing';" +
              "if(p==='hinga')p='hinga-hero';" +
              "var r=document.documentElement;" +
              "r.setAttribute('data-scene',p);" +
              "r.setAttribute('data-theme',['about','team','contact','hinga-what','hinga-signup'].indexOf(p)!==-1?'light':'dark');" +
              "r.setAttribute('data-strip',p==='landing'&&window.matchMedia('(min-width: 48rem)').matches?'names':'dots');" +
              "var h=location.hash.replace('#','');" +
              "r.setAttribute('data-header-backdrop',p==='landing'?(h==='projects'?'light':'dark'):(['about','team','contact','hinga-what','hinga-signup'].indexOf(p)!==-1?'light':'dark'));})();",
          }}
        />
        <SiteHeader />
        <main className="page">{children}</main>
        <footer className="site-footer">
          <div className="footer-inner">
            <a href="/" className="footer-brand" aria-label="Adroan home"><BrandLockup /></a>
            <p className="footer-note">Solutions built with communities, for communities.</p>
            <a href="mailto:hello@adroan.tech">hello@adroan.tech</a>
            <a href="tel:+256787728020">+256787728020</a>
            <a href="https://hingaai.tech" target="_blank" rel="noopener noreferrer">HINGA</a>
            <p className="footer-note">Photos: Robin Kutesa and Michael Starkie on Unsplash</p>
          </div>
        </footer>
        <SmoothScroll />
        <ViewTransitionSetup />
      </body>
    </html>
  );
}
