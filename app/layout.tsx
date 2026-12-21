export const metadata = {
  title: "Cape Town Grocery Deals — Preview",
  description: "Cape Town household grocery deal comparison. Sample data only. Not production-ready.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}