'use client';

import { Hero, About, Experience, Works, Certifications, Contact } from './components';
import SignalLab from './components/SignalLab';

export default function App() {
  return (
    <>
      <Hero />
      <Works />
      <SignalLab />
      <About />
      <Experience />
      <Certifications />
      <Contact />
    </>
  );
}
