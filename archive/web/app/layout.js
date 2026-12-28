import './globals.css';

export const metadata = { title: 'Aria, Aura Skincare support' };

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
