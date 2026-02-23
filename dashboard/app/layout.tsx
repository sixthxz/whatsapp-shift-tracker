import React from "react"
import type { Metadata } from 'next'

import { Analytics } from '@vercel/analytics/next'
import './globals.css'

import { Geist_Mono as Font_Geist_Mono } from 'next/font/google'

const _geistMono = Font_Geist_Mono({ subsets: ['latin'], weight: ["100","200","300","400","500","600","700","800","900"] })

export const metadata: Metadata = {
  title: 'Centro de Ganancias',
  description: 'Sistema de registro de entregas y gestión de turnos',
  generator: 'Sixth-Z',
  applicationName: 'Centro de Ganancias',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Centro de Ganancias',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: '/logo.svg', 
    apple: [
      { url: '/icon-192x192.png', sizes: '192x192' },
      { url: '/icon-512x512.png', sizes: '512x512' },
    ],
  },
  manifest: '/manifest.json', 
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Ganancias" />
        <link rel="apple-touch-startup-image" href="/icon-512.png" />
      </head>
      <body className={`font-sans antialiased`}>
        {children}
        <Analytics />
        
        <script dangerouslySetInnerHTML={{
          __html: `
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js').then(
                  function(registration) {
                    registration.addEventListener('updatefound', () => {
                      const newWorker = registration.installing;
                      newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                          setTimeout(() => window.location.reload(), 500);
                        }
                      });
                    });
                    
                    setInterval(() => { registration.update(); }, 60000);
                  }
                );
              });
            }
          `
        }} />
      </body>
    </html>
  )
}