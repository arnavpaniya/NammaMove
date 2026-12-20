import "@fontsource-variable/outfit";
import "leaflet/dist/leaflet.css";
import "./style.css";
export const metadata = {
  title: "NammaMove · Bengaluru",
  description: "Explore BMTC bus routes, stops and arrivals in Bengaluru.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
