import "@/styles/globals.css";
import Header from "@/components/server/Header";
import Footer from "@/components/server/Footer";

export const metadata = {
  title: "Storefront Benchmark",
  description: "RSC Hybrid rendering variant",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
