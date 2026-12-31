'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { useCatalog } from '@/lib/catalog/use-catalog'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'

export function BentoGridCategories() {
  const { rootCategories: rawCategories, isLoading, byCategory, getSubcategories } = useCatalog()

  const categories = useMemo(() => {
    if (!rawCategories || rawCategories.length === 0) return []
    const PREFERRED_ORDER = [
      'custom-tshirts',
      'anime-figures',
      'chocolate-and-beverages',
      'wall-posters',
      'die-cast-cars-and-bikes',
      'hot-wheels',
      'keychains',
      'perfumes',
      'aesthetic-items',
      'tote-bags',
    ]

    const ordered: any[] = []
    const remaining = [...rawCategories]

    PREFERRED_ORDER.forEach((slug) => {
      const idx = remaining.findIndex((c) => c.slug === slug)
      if (idx !== -1) ordered.push(remaining.splice(idx, 1)[0])
    })

    return [...ordered, ...remaining]
  }, [rawCategories])

  const categoryImages = useMemo(() => {
    if (!categories || categories.length === 0) return {}
    const imageMap: Record<string, string> = {}

    const getAllCategoryIds = (parentId: string): string[] => {
      const subs = getSubcategories(parentId)
      return [parentId, ...subs.flatMap((s) => getAllCategoryIds(s.id))]
    }

    categories.forEach((cat) => {
      if (cat.image && !cat.image.includes('placeholder')) {
        imageMap[cat.id] = cat.image
        return
      }
      const allIds = getAllCategoryIds(cat.id)
      const pool: string[] = []
      allIds.forEach((id) => {
        const products = byCategory.get(id) || []
        products.forEach((p) => {
          if (p.images?.[0]) pool.push(p.images[0])
        })
      })
      if (pool.length > 0) {
        const idx = String(cat.id).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % pool.length
        imageMap[cat.id] = pool[idx]
      }
    })

    return imageMap
  }, [categories, byCategory, getSubcategories])

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="aspect-[4/5] bg-muted/40 animate-pulse border border-border/30" />
        ))}
      </div>
    )
  }

  return (
    <div className="relative">
      <Carousel
        opts={{ align: 'start', loop: categories.length > 4, dragFree: true }}
        className="w-full"
      >
        <CarouselContent className="-ml-3 sm:-ml-4">
          {categories.map((category) => {
            const displayImage = resolveImageUrl(categoryImages[category.id] || category.image)
            const href =
              category.slug === 'custom-tshirts' ? '/tshirts' : `/shop?category=${category.slug}`

            return (
              <CarouselItem
                key={category.id}
                className="pl-3 sm:pl-4 basis-[70%] sm:basis-1/3 lg:basis-1/4"
              >
                <Link
                  href={href}
                  className="group relative block aspect-[4/5] bg-card border border-border/60 hover:border-primary/60 overflow-hidden transition-all duration-300"
                >
                  <div className="absolute inset-0 bg-[#f1f1ef]">
                    {displayImage ? (
                      <Image
                        src={displayImage}
                        alt={category.name}
                        fill
                        className="object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                        quality={80}
                        sizes="(max-width: 640px) 70vw, (max-width: 1024px) 33vw, 25vw"
                      />
                    ) : (
                      <div className="w-full h-full bg-muted/30" />
                    )}
                  </div>

                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-black uppercase tracking-wider text-white truncate">
                        {category.name}
                      </h3>
                      <p className="text-[11px] text-white/70 line-clamp-1 mt-0.5">
                        {category.description}
                      </p>
                    </div>
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      style={{ backgroundColor: category.color || '#d4af37' }}
                    >
                      <ArrowUpRight size={14} className="text-black" />
                    </div>
                  </div>
                </Link>
              </CarouselItem>
            )
          })}
        </CarouselContent>

        <CarouselPrevious className="hidden sm:flex -left-4 bg-background/90 border-border hover:border-primary" />
        <CarouselNext className="hidden sm:flex -right-4 bg-background/90 border-border hover:border-primary" />
      </Carousel>
    </div>
  )
}
