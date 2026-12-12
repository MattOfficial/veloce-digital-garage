import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import NextTopLoader from "nextjs-toploader";
import { brand } from "@/content/en/brand";

export const metadata: Metadata = {
  title: brand.app.fullName,
  description: brand.app.metadataDescription,
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-energy-theme="ice" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('veloce-theme');
                  theme = theme ? JSON.parse(theme).state.theme : 'dark';
                  document.documentElement.classList.add(theme);
                } catch (e) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body
        className="antialiased bg-background text-foreground min-h-screen"
      >
        <ThemeProvider>
          <NextTopLoader
            color="var(--main)"
            initialPosition={0.08}
            crawlSpeed={200}
            height={4}
            crawl={true}
            showSpinner={false}
            easing="linear"
            speed={150}
            shadow="none"
            zIndex={1600}
          />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
