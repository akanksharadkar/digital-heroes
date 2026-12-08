import "./globals.css";
import Nav from "@/components/Nav";
import { Space_Grotesk, IBM_Plex_Sans } from "next/font/google";
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const body = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });
export const metadata = { title: "Digital Heroes — custom print, priced instantly", description: "Labels, race numbers, MTB boards, stamps, trophies and laser-cut work." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <header className="border-b border-line bg-paper">
          <Nav />
        </header>
        <main>{children}</main>
        <footer className="mt-20 border-t border-line bg-paper py-8 text-sm text-ink/70">
          <div className="mx-auto max-w-6xl px-5">Digital Heroes · Prices include GST · Per-order pricing, no subscriptions.</div>
        </footer>
      </body>
    </html>
  );
}
