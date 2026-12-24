import "./globals.css";

export const metadata = {
  title: "Khidmat Connect — Madad sab se pehle sahi ghar tak",
  description:
    "Karachi ke liye insaf wali, code se dekhi ja sakne wali khana aur madad. Roman Urdu darkhwast, AI Agent Voice, staff ki jaanch aur madad ki halat.",
  keywords: ["Karachi", "welfare", "food security", "Saylani", "Gemini", "CodeStorm"],
  openGraph: {
    title: "Khidmat Connect — Madad sab se pehle sahi ghar tak",
    description: "Roman Urdu darkhwast. AI Agent Voice. Insaf Number wali line. Madad ki halat.",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="ur-PK">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&family=Source+Code+Pro:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
