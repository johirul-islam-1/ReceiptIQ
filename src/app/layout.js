import "./globals.css";

export const metadata = {
  title: "ReceiptIQ — AI Expense Manager",
  description: "Scan receipts, verify expenses, and understand spending.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
