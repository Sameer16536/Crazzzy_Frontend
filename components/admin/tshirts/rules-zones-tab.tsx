'use client'

import { useState } from 'react'
import { Save, Plus, Trash2, Loader2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { toast } from 'sonner'

export function AdminRulesZonesTab({
  configs,
  printZones,
  products,
  sizes,
  onRefresh,
}: {
  configs: any[]
  printZones: any[]
  products: any[]
  sizes: any[]
  onRefresh: () => Promise<void>
}) {
  const globalConfig = configs.find((c) => !c.productId) || {}
  const [cfgForm, setCfgForm] = useState({
    productId: '',
    mainDesignEnabled: globalConfig.mainDesignEnabled ?? true,
    maxTotalLayers: String(globalConfig.maxTotalLayers ?? 4),
    maxFrontLayers: String(globalConfig.maxFrontLayers ?? 2),
    maxBackLayers: String(globalConfig.maxBackLayers ?? 2),
    allowDuplicateDesign: Boolean(globalConfig.allowDuplicateDesign),
    allowOverlap: Boolean(globalConfig.allowOverlap),
    allowSameZoneMultiple: Boolean(globalConfig.allowSameZoneMultiple),
    customUploadEnabled: globalConfig.customUploadEnabled ?? true,
    customUploadPrice: String(globalConfig.customUploadPrice ?? 149),
    addonsEnabled: globalConfig.addonsEnabled ?? true,
    maxUploadSizeMb: String(globalConfig.maxUploadSizeMb ?? 25),
    minDpiWarning: String(globalConfig.minDpiWarning ?? 150),
    minDpiBlock: String(globalConfig.minDpiBlock ?? 72),
    frontPlacementFee: String(globalConfig.frontPlacementFee ?? 0),
    backPlacementFee: String(globalConfig.backPlacementFee ?? 0),
    twoSidePrintFee: String(globalConfig.twoSidePrintFee ?? 100),
    disclaimerEmail: globalConfig.disclaimerEmail || 'support@crazzzy.in',
    disclaimerPhone: globalConfig.disclaimerPhone || '+91-9876543210',
    rankingWindowDays: String(globalConfig.rankingWindowDays ?? 30),
  })
  const [savingCfg, setSavingCfg] = useState(false)

  const [newZone, setNewZone] = useState({
    placementKey: 'front_centre',
    name: 'Front Centre',
    side: 'FRONT',
    placementType: 'BOTH',
    normX: '0.30',
    normY: '0.24',
    normWidth: '0.40',
    normHeight: '0.46',
    maxWidthInches: '11',
    maxHeightInches: '14',
    sizeId: '',
    productId: '',
  })

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCfg(true)
    try {
      await api.put('/admin/builder/config', {
        productId: cfgForm.productId ? Number(cfgForm.productId) : null,
        mainDesignEnabled: cfgForm.mainDesignEnabled,
        maxTotalLayers: Number(cfgForm.maxTotalLayers),
        maxFrontLayers: Number(cfgForm.maxFrontLayers),
        maxBackLayers: Number(cfgForm.maxBackLayers),
        allowDuplicateDesign: cfgForm.allowDuplicateDesign,
        allowOverlap: cfgForm.allowOverlap,
        allowSameZoneMultiple: cfgForm.allowSameZoneMultiple,
        customUploadEnabled: cfgForm.customUploadEnabled,
        customUploadPrice: Number(cfgForm.customUploadPrice),
        addonsEnabled: cfgForm.addonsEnabled,
        maxUploadSizeMb: Number(cfgForm.maxUploadSizeMb),
        minDpiWarning: Number(cfgForm.minDpiWarning),
        minDpiBlock: Number(cfgForm.minDpiBlock),
        frontPlacementFee: Number(cfgForm.frontPlacementFee),
        backPlacementFee: Number(cfgForm.backPlacementFee),
        twoSidePrintFee: Number(cfgForm.twoSidePrintFee),
        disclaimerEmail: cfgForm.disclaimerEmail,
        disclaimerPhone: cfgForm.disclaimerPhone,
        rankingWindowDays: Number(cfgForm.rankingWindowDays),
      })
      toast.success('Builder rules & pricing configuration saved!')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to save configuration')
    } finally {
      setSavingCfg(false)
    }
  }

  const handleAddZone = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/builder/print-zones', {
        ...newZone,
        productId: newZone.productId ? Number(newZone.productId) : null,
        sizeId: newZone.sizeId ? Number(newZone.sizeId) : null,
      })
      toast.success('Print zone saved')
      onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create print zone')
    }
  }

  return (
    <div className="space-y-8">
      {/* Builder Rules & Pricing Form */}
      <form onSubmit={handleSaveConfig} className="bg-card border border-border rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-black uppercase tracking-widest">
            Builder Rules, Limits, Pricing & Upload Settings
          </h2>
          <select
            value={cfgForm.productId}
            onChange={(e) => setCfgForm({ ...cfgForm, productId: e.target.value })}
            className="px-3 py-1.5 rounded-lg bg-background border border-border text-xs font-semibold"
          >
            <option value="">Global Defaults (All T-Shirts)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                Override: {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Max Total Layers</span>
            <input
              type="number"
              value={cfgForm.maxTotalLayers}
              onChange={(e) => setCfgForm({ ...cfgForm, maxTotalLayers: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Max Front Designs</span>
            <input
              type="number"
              value={cfgForm.maxFrontLayers}
              onChange={(e) => setCfgForm({ ...cfgForm, maxFrontLayers: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Max Back Designs</span>
            <input
              type="number"
              value={cfgForm.maxBackLayers}
              onChange={(e) => setCfgForm({ ...cfgForm, maxBackLayers: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Custom Upload Fee (₹)</span>
            <input
              type="number"
              value={cfgForm.customUploadPrice}
              onChange={(e) => setCfgForm({ ...cfgForm, customUploadPrice: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Front Side Fee (₹)</span>
            <input
              type="number"
              value={cfgForm.frontPlacementFee}
              onChange={(e) => setCfgForm({ ...cfgForm, frontPlacementFee: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Back Side Fee (₹)</span>
            <input
              type="number"
              value={cfgForm.backPlacementFee}
              onChange={(e) => setCfgForm({ ...cfgForm, backPlacementFee: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Two-Side Upgrade (₹)</span>
            <input
              type="number"
              value={cfgForm.twoSidePrintFee}
              onChange={(e) => setCfgForm({ ...cfgForm, twoSidePrintFee: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Max Upload (MB)</span>
            <input
              type="number"
              value={cfgForm.maxUploadSizeMb}
              onChange={(e) => setCfgForm({ ...cfgForm, maxUploadSizeMb: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Min DPI Warning / Block</span>
            <div className="flex gap-1">
              <input
                type="number"
                value={cfgForm.minDpiWarning}
                onChange={(e) => setCfgForm({ ...cfgForm, minDpiWarning: e.target.value })}
                className="w-1/2 px-2 py-2 rounded-lg bg-background border border-border"
              />
              <input
                type="number"
                value={cfgForm.minDpiBlock}
                onChange={(e) => setCfgForm({ ...cfgForm, minDpiBlock: e.target.value })}
                className="w-1/2 px-2 py-2 rounded-lg bg-background border border-border"
              />
            </div>
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Disclaimer Support Email</span>
            <input
              value={cfgForm.disclaimerEmail}
              onChange={(e) => setCfgForm({ ...cfgForm, disclaimerEmail: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[10px] font-bold uppercase text-muted-foreground">Disclaimer Support Phone</span>
            <input
              value={cfgForm.disclaimerPhone}
              onChange={(e) => setCfgForm({ ...cfgForm, disclaimerPhone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs">
          {[
            ['mainDesignEnabled', 'Main Designs Enabled'],
            ['customUploadEnabled', 'Custom Upload Enabled'],
            ['addonsEnabled', 'Add-ons Enabled'],
            ['allowDuplicateDesign', 'Allow Duplicate Design'],
            ['allowOverlap', 'Allow Layer Overlap'],
            ['allowSameZoneMultiple', 'Allow Multiple in Same Zone'],
          ].map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean((cfgForm as any)[key])}
                onChange={(e) => setCfgForm({ ...cfgForm, [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>

        <button
          type="submit"
          disabled={savingCfg}
          className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-2"
        >
          {savingCfg ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Configuration
        </button>
      </form>

      {/* Print Zones */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h2 className="text-xs font-black uppercase tracking-widest">
          Print Placement Zones (Normalized Coordinates & Physical Max Inches)
        </h2>

        <form onSubmit={handleAddZone} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <input
            placeholder="Key (front_centre)"
            value={newZone.placementKey}
            onChange={(e) => setNewZone({ ...newZone, placementKey: e.target.value })}
            className="px-2.5 py-2 rounded border border-border bg-background font-mono"
          />
          <input
            placeholder="Name"
            value={newZone.name}
            onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
            className="px-2.5 py-2 rounded border border-border bg-background"
          />
          <select
            value={newZone.side}
            onChange={(e) => setNewZone({ ...newZone, side: e.target.value })}
            className="px-2.5 py-2 rounded border border-border bg-background"
          >
            <option value="FRONT">FRONT</option>
            <option value="BACK">BACK</option>
          </select>
          <select
            value={newZone.sizeId}
            onChange={(e) => setNewZone({ ...newZone, sizeId: e.target.value })}
            className="px-2.5 py-2 rounded border border-border bg-background"
          >
            <option value="">All Sizes</option>
            {sizes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="flex gap-1">
            <input
              placeholder="Max W (in)"
              value={newZone.maxWidthInches}
              onChange={(e) => setNewZone({ ...newZone, maxWidthInches: e.target.value })}
              className="w-1/2 px-2 py-2 rounded border border-border bg-background"
            />
            <input
              placeholder="Max H (in)"
              value={newZone.maxHeightInches}
              onChange={(e) => setNewZone({ ...newZone, maxHeightInches: e.target.value })}
              className="w-1/2 px-2 py-2 rounded border border-border bg-background"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded bg-primary text-primary-foreground font-black uppercase inline-flex items-center justify-center gap-1"
          >
            <Plus size={14} /> Add Zone
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left text-[10px] uppercase text-muted-foreground">
                <th className="py-2 pr-3">Key</th>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Side</th>
                <th className="py-2 pr-3">Scope</th>
                <th className="py-2 pr-3">Norm Box (x,y,w,h)</th>
                <th className="py-2 pr-3">Max Print Area</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {printZones.map((z) => (
                <tr key={z.id} className="border-b border-border/50">
                  <td className="py-2 pr-3 font-mono">{z.placementKey}</td>
                  <td className="py-2 pr-3 font-semibold">{z.name}</td>
                  <td className="py-2 pr-3">{z.side}</td>
                  <td className="py-2 pr-3">{z.size?.name || 'All Sizes'}</td>
                  <td className="py-2 pr-3 font-mono">
                    {Number(z.normX)}, {Number(z.normY)}, {Number(z.normWidth)}, {Number(z.normHeight)}
                  </td>
                  <td className="py-2 pr-3 font-mono">
                    {Number(z.maxWidthInches)}&quot; × {Number(z.maxHeightInches)}&quot;
                  </td>
                  <td className="py-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.delete(`/admin/builder/print-zones/${z.id}`)
                        onRefresh()
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
