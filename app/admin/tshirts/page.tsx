'use client'

import { useState, useEffect, useCallback } from 'react'
import { AdminLayout } from '@/components/admin/layout'
import { api } from '@/lib/api-client'
import { toast } from 'sonner'
import { Loader2, Shirt, FolderTree, Sliders, Image as ImageIcon } from 'lucide-react'
import { AdminDesignsTab } from '@/components/admin/tshirts/designs-tab'
import { AdminCategoriesTagsTab } from '@/components/admin/tshirts/categories-tags-tab'
import { AdminCatalogSetupTab } from '@/components/admin/tshirts/catalog-setup-tab'
import { AdminAddonsPricingTab } from '@/components/admin/tshirts/addons-pricing-tab'

type TabKey = 'designs' | 'categories' | 'tshirts' | 'pricing'

export default function AdminTshirtsPage() {
  const [tab, setTab] = useState<TabKey>('designs')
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
    { key: 'designs', label: 'Designs', icon: ImageIcon },
    { key: 'categories', label: 'Categories & Tags', icon: FolderTree },
    { key: 'tshirts', label: 'T-Shirts, Colors & Stock', icon: Shirt },
    { key: 'pricing', label: 'Add-Ons & Pricing', icon: Sliders },
  ]

  return (
    <AdminLayout>
      <div className="space-y-6 pb-20 font-[var(--font-body)]">
        <div className="border-b border-border pb-4">
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-foreground font-sans">
            Custom T-Shirts Admin
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Upload designs, organize collections, manage stock &amp; colors, and configure add-on pricing.
          </p>
        </div>

        {/* Simplified 4-Tab Navigation */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.key
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-all ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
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
            <Loader2 size={28} className="animate-spin text-primary" />
            <span className="text-xs text-muted-foreground">Loading T-shirt catalog...</span>
          </div>
        ) : (
          <div>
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
            {tab === 'categories' && (
              <AdminCategoriesTagsTab categories={categories} tags={tags} onRefresh={fetchAll} />
            )}
            {tab === 'tshirts' && (
              <AdminCatalogSetupTab
                products={products}
                colors={colors}
                sizes={sizes}
                onRefresh={fetchAll}
              />
            )}
            {tab === 'pricing' && (
              <AdminAddonsPricingTab
                addons={addons}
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
