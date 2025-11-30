import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import Providers from "../components/Providers";
import Navbar from "../components/Navbar";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "OPINON",
    description: "The internet's opinion hub",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body className={inter.className}>
                <Providers>
                    <Navbar />
                    <main className="pt-16 min-h-screen">
                        {children}
                    </main>
                    <Toaster
                        position="bottom-right"
                        toastOptions={{
                            style: {
                                background: '#333',
                                color: '#fff',
                            },
                        }}
                    />
                </Providers>
            </body>
        </html>
    );
}
