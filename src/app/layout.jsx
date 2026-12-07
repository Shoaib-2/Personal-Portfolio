import '../index.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SiteBackground from '../components/SiteBackground';

export const metadata = {
  title: 'Shoaib Mohammed | Portfolio',
  description: 'Explore Shoaib Mohammed’s projects and experience in frontend, full-stack and AI engineering.',
  icons: { icon: '/portfolio-icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <SiteBackground />
        <Navbar />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
