'use client'

import { Suspense } from 'react'
import dynamic from 'next/dynamic'
import { Navbar } from '@/components/navbar'

// Load Konva-powered BuilderWorkspace client-only to avoid SSR canvas issues
const BuilderWorkspace = dynamic(
  () => import('@/components/tshirts/builder-workspace').then((m) => m.BuilderWorkspace),
  { ssr: false }
)

export default function TshirtsBuilderPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>
      <div className="pt-16" />
      <BuilderWorkspace />
    </div>
  )
}
