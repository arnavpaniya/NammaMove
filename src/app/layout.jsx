import "@fontsource-variable/outfit";
import "leaflet/dist/leaflet.css";
import "./style.css";
export const metadata = {
  title: "NammaMove · Bengaluru",
  description: "Explore Bengaluru metro lines, bus routes and journey options.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
