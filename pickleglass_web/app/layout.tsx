import './globals.css'
import { LanguageProvider } from '@/utils/language'
import { Inter } from 'next/font/google'
import ClientLayout from '@/components/ClientLayout'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
  title: 'Razor · Meeting Notes',
  description: 'Personalized AI Assistant for various contexts',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <LanguageProvider><ClientLayout>
          {children}
        </ClientLayout></LanguageProvider>
      </body>
    </html>
  )
} 