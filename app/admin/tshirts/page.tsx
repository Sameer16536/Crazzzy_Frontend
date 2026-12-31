'use client'

import { useState, useEffect, useCallback } from 'react'
import { AdminLayout } from '@/components/admin/layout'
import { api } from '@/lib/api-client'
import { toast } from 'sonner'
import { Loader2, Shirt, Palette, FolderTree, Sparkles, Sliders, Image as ImageIcon } from 'lucide-react'
import { AdminTshirtProductsTab } from '@/components/admin/tshirts/products-tab'
import { AdminColorsSizesTab } from '@/components/admin/tshirts/colors-sizes-tab'
import { AdminCategoriesTagsTab } from '@/components/admin/tshirts/categories-tags-tab'
import { AdminDesignsTab } from '@/components/admin/tshirts/designs-tab'
import { AdminAddonsTab } from '@/components/admin/tshirts/addons-tab'
import { AdminRulesZonesTab } from '@/components/admin/tshirts/rules-zones-tab'

type TabKey = 'products' | 'colors-sizes' | 'categories' | 'designs' | 'addons' | 'rules'

export default function AdminTshirtsPage() {
  const [tab, setTab] = useState<TabKey>('products')
  const [loading, setLoading] = useState(true)
  const [products, setProducts] = useState<any[]>([])
  const [colors, setColors] = useState<any[]>([])
  const [sizes, setSizes] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [tags, setTags] = useState<any[]>([])
  const [designs, setDesigns] = useState<any[]>([])
  const [addons, setAddons] = useState<any[]>([])
  const [printZones, setPrintZones] = useState<any[]>([])
  const [configs, setConfigs] = useState<any[]>([])

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true)
      const [prodRes, colRes, sizeRes, catRes, dsgRes, addonRes, pzRes, cfgRes] = await Promise.all([
        api.get<any>('/admin/builder/products'),
        api.get<any>('/admin/builder/colors'),
        api.get<any>('/admin/builder/sizes'),
        api.get<any>('/admin/builder/categories'),
        api.get<any>('/admin/builder/designs?limit=500'),
        api.get<any>('/admin/builder/addons'),
        api.get<any>('/admin/builder/print-zones'),
        api.get<any>('/admin/builder/config'),
      ])
      setProducts(prodRes.data || [])
      setColors(colRes.data || [])
      setSizes(sizeRes.data || [])
      setCategories(catRes.data?.categories || [])
      setTags(catRes.data?.tags || [])
      setDesigns(dsgRes.data || [])
      setAddons(addonRes.data || [])
      setPrintZones(pzRes.data || [])
      setConfigs(cfgRes.data || [])
    } catch (err: any) {
      toast.error(err.message || 'Failed to load T-shirt builder admin data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const tabs: { key: TabKey; label: string; icon: any }[] = [
    { key: 'products', label: 'Garments & Mockups', icon: Shirt },
    { key: 'colors-sizes', label: 'Colors & Sizes', icon: Palette },
    { key: 'categories', label: 'Categories & Tags', icon: FolderTree },
    { key: 'designs', label: 'Designs & Bulk', icon: ImageIcon },
    { key: 'addons', label: 'Add-ons & Rules', icon: Sparkles },
    { key: 'rules', label: 'Zones & Settings', icon: Sliders },
  ]

  return (
    <AdminLayout>
      <div className="space-y-6 pb-20">
        <div className="border-b border-border pb-5">
          <h1 className="text-3xl font-black uppercase tracking-widest text-foreground">
            T-Shirt Builder Studio
          </h1>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
            Manage garments, mockups, colors, sizes, print zones, designs, add-ons & pricing rules
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.key
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 border transition-all ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                <Icon size={15} />
                {t.label}
              </button>
            )
          })}
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 size={32} className="animate-spin text-primary" />
            <span className="text-xs uppercase tracking-widest text-muted-foreground">
              Loading builder configuration...
            </span>
          </div>
        ) : (
          <div>
            {tab === 'products' && (
              <AdminTshirtProductsTab
                products={products}
                colors={colors}
                sizes={sizes}
                onRefresh={fetchAll}
              />
            )}
            {tab === 'colors-sizes' && (
              <AdminColorsSizesTab colors={colors} sizes={sizes} onRefresh={fetchAll} />
            )}
            {tab === 'categories' && (
              <AdminCategoriesTagsTab categories={categories} tags={tags} onRefresh={fetchAll} />
            )}
            {tab === 'designs' && (
              <AdminDesignsTab
                designs={designs}
                categories={categories}
                tags={tags}
                colors={colors}
                sizes={sizes}
                onRefresh={fetchAll}
              />
            )}
            {tab === 'addons' && (
              <AdminAddonsTab
                addons={addons}
                categories={categories}
                products={products}
                colors={colors}
                sizes={sizes}
                printZones={printZones}
                onRefresh={fetchAll}
              />
            )}
            {tab === 'rules' && (
              <AdminRulesZonesTab
                configs={configs}
                printZones={printZones}
                products={products}
                sizes={sizes}
                onRefresh={fetchAll}
              />
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
