import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Adaptive Focus Locker", description: "Wi-Fi multi-device dashboard" };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
