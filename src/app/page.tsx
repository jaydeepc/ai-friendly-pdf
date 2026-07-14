import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import TokenSoupDemo from "@/components/TokenSoupDemo";
import Why from "@/components/Why";
import HowItWorks from "@/components/HowItWorks";
import CTABand from "@/components/CTABand";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <Hero />
        <TokenSoupDemo />
        <Why />
        <HowItWorks />
        <CTABand />
      </main>
      <Footer />
    </>
  );
}
