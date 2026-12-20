import "@fontsource-variable/outfit";
import "leaflet/dist/leaflet.css";
import "./style.css";
export const metadata = {
  title: "NammaMove · Bengaluru",
  description: "Explore Bengaluru transport in an educational simulation.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
