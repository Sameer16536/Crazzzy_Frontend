'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import Image from 'next/image'
import { Plus, Save, Trash2, Loader2, ChevronDown, HardDrive, RefreshCw } from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function AdminAddonsPricingTab({
  addons,
  configs,
  printZones,
  products,
  sizes,
  onRefresh,
}: {
  addons: any[]
  configs: any[]
  printZones: any[]
  products: any[]
  sizes: any[]
  onRefresh: () => Promise<void>
}) {
  const globalConfig = configs.find((c) => !c.productId) || {}
  const [savingCfg, setSavingCfg] = useState(false)
  const [twoSidePrintFee, setTwoSidePrintFee] = useState(String(globalConfig.twoSidePrintFee ?? 100))
  const [customUploadEnabled, setCustomUploadEnabled] = useState(globalConfig.customUploadEnabled ?? true)
  const [customUploadPrice, setCustomUploadPrice] = useState(String(globalConfig.customUploadPrice ?? 0))
  const [customLogoUploadPrice, setCustomLogoUploadPrice] = useState(
    String(globalConfig.customLogoUploadPrice ?? 70)
  )
  const [customTextPrice, setCustomTextPrice] = useState(String(globalConfig.customTextPrice ?? 49))
  const [addonsEnabled, setAddonsEnabled] = useState(globalConfig.addonsEnabled ?? true)
  const [maxUploadSizeMb, setMaxUploadSizeMb] = useState(String(globalConfig.maxUploadSizeMb ?? 10))
  const [disclaimerEmail, setDisclaimerEmail] = useState(globalConfig.disclaimerEmail || 'support@crazzzy.in')
  const [disclaimerPhone, setDisclaimerPhone] = useState(globalConfig.disclaimerPhone || '+91-9987355267')

  // Create add-on modal
  const fileRef = useRef<HTMLInputElement>(null)
  const [addonOpen, setAddonOpen] = useState(false)
  const [name, setName] = useState('')
  const [addonType, setAddonType] = useState('LOGO_OR_SLEEVE')
  const [price, setPrice] = useState('70')
  const [placementKey, setPlacementKey] = useState('left_chest')
  const [artwork, setArtwork] = useState<File | null>(null)
  const [savingAddon, setSavingAddon] = useState(false)

  // Storage Retention & Cleanup state
  const [abandonedDays, setAbandonedDays] = useState('7')
  const [deliveredDays, setDeliveredDays] = useState('45')
  const [storageStats, setStorageStats] = useState<any | null>(null)
  const [loadingStats, setLoadingStats] = useState(false)
  const [runningCleanup, setRunningCleanup] = useState(false)

  const loadStorageStats = useCallback(async () => {
    setLoadingStats(true)
    try {
      const res = await api.get<any>(
        `/admin/builder/uploads/stats?abandonedDays=${abandonedDays}&deliveredDays=${deliveredDays}`
      )
      setStorageStats(res.data || null)
    } catch {
      // Non-blocking
    } finally {
      setLoadingStats(false)
    }
  }, [abandonedDays, deliveredDays])

  useEffect(() => {
    loadStorageStats()
  }, [loadStorageStats])

  const handleRunCleanup = async () => {
    if (
      !window.confirm(
        `Clean unordered uploads older than ${abandonedDays} days and raw print files from orders delivered >${deliveredDays} days ago? Order previews stay safe.`
      )
    ) {
      return
    }
    setRunningCleanup(true)
    try {
      const res = await api.post<any>('/admin/builder/uploads/cleanup', {
        abandonedDays: Number(abandonedDays) || 7,
        deliveredDays: Number(deliveredDays) || 45,
        dryRun: false,
      })
      const d = res.data
      const freedMb = ((d?.totalBytesFreed || 0) / (1024 * 1024)).toFixed(2)
      toast.success(
        `Cleanup complete: freed ${freedMb} MB (${d?.abandonedCleaned || 0} abandoned, ${d?.deliveredRawPruned || 0} delivered raw files)`
      )
      await loadStorageStats()
    } catch (err: any) {
      toast.error(err.message || 'Cleanup failed')
    } finally {
      setRunningCleanup(false)
    }
  }

  // Collapsed developer print-zones drawer
  const [zonesOpen, setZonesOpen] = useState(false)
  const [newZone, setNewZone] = useState({
    placementKey: 'front_centre',
    name: 'Front Centre',
    side: 'FRONT',
    normX: '0.34',
    normY: '0.32',
    normWidth: '0.32',
    normHeight: '0.38',
    maxWidthInches: '11',
    maxHeightInches: '14',
    sizeId: '',
  })

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCfg(true)
    try {
      await api.put('/admin/builder/config', {
        productId: null,
        applyToAllProducts: true,
        twoSidePrintFee: Number(twoSidePrintFee),
        customUploadEnabled,
        customUploadPrice: Number(customUploadPrice),
        customLogoUploadPrice: Number(customLogoUploadPrice),
        customTextPrice: Number(customTextPrice),
        addonsEnabled,
        maxUploadSizeMb: Number(maxUploadSizeMb),
        disclaimerEmail: disclaimerEmail.trim(),
        disclaimerPhone: disclaimerPhone.trim(),
      })
      toast.success('Pricing & studio settings saved!')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to save pricing settings')
    } finally {
      setSavingCfg(false)
    }
  }

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault()
    const fd = new FormData()
    fd.append('name', name.trim())
    fd.append('addonType', addonType)
    fd.append('price', price)
    fd.append('defaultPlacementKey', placementKey)
    if (artwork) fd.append('artwork', artwork)

    setSavingAddon(true)
    try {
      await api.upload('/admin/builder/addons', fd)
      toast.success('Add-on added!')
      setName('')
      setArtwork(null)
      if (fileRef.current) fileRef.current.value = ''
      setAddonOpen(false)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create add-on')
    } finally {
      setSavingAddon(false)
    }
  }

  return (
    <div className="space-y-6 font-[var(--font-body)]">
      {/* Plain-English Pricing & Studio Rules */}
      <form onSubmit={handleSavePricing} className="bg-card border border-border rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">Studio Pricing &amp; Upload Rules</h2>
            <p className="text-xs text-muted-foreground">
              Set the 2-side print upgrade fee, custom artwork rules, and support contact info.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingCfg}
            className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
          >
            {savingCfg ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save Settings
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Extra Charge for 2-Side Print (₹)</span>
            <input
              type="number"
              value={twoSidePrintFee}
              onChange={(e) => setTwoSidePrintFee(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
            <span className="text-[11px] text-muted-foreground block">
              Added on top of ₹899 when both Front &amp; Back have designs (₹899 + ₹100 = ₹999).
            </span>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Custom Artwork Upload Fee (₹)</span>
            <input
              type="number"
              value={customUploadPrice}
              onChange={(e) => setCustomUploadPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
            <span className="text-[11px] text-muted-foreground block">
              Extra fee for Front/Back custom PNG/JPG upload (0 = included).
            </span>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Custom Left-Chest Logo Upload (₹)</span>
            <input
              type="number"
              value={customLogoUploadPrice}
              onChange={(e) => setCustomLogoUploadPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
            <span className="text-[11px] text-muted-foreground block">
              Fee when customer uploads their own logo onto Left Chest (+₹70 default).
            </span>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Custom Text / Name &amp; Number (₹)</span>
            <input
              type="number"
              value={customTextPrice}
              onChange={(e) => setCustomTextPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
            <span className="text-[11px] text-muted-foreground block">
              Per text / jersey Name &amp; Number block (set 0 to include free).
            </span>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Max Upload File Size (MB)</span>
            <input
              type="number"
              value={maxUploadSizeMb}
              onChange={(e) => setMaxUploadSizeMb(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Support Email (Upload Disclaimer)</span>
            <input
              value={disclaimerEmail}
              onChange={(e) => setDisclaimerEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-muted-foreground">Support Phone</span>
            <input
              value={disclaimerPhone}
              onChange={(e) => setDisclaimerPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border"
            />
          </label>

          <div className="flex flex-col justify-center gap-2 pt-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={customUploadEnabled}
                onChange={(e) => setCustomUploadEnabled(e.target.checked)}
                className="accent-primary"
              />
              <span className="font-semibold">Allow Custom Customer Uploads</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={addonsEnabled}
                onChange={(e) => setAddonsEnabled(e.target.checked)}
                className="accent-primary"
              />
              <span className="font-semibold">Show Chest Logos &amp; Sleeve Add-Ons</span>
            </label>
          </div>
        </div>
      </form>

      {/* Logos & Sleeves List */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">Chest Logos &amp; Sleeve Prints</h2>
            <p className="text-xs text-muted-foreground">
              Optional extras offered below the main design selector (typically +₹70 each).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddonOpen(true)}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={14} /> Add Logo / Sleeve
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {addons.map((a) => (
            <div
              key={a.id}
              className={`border rounded-xl p-3.5 bg-background flex items-center gap-3 ${
                !a.isActive ? 'opacity-50' : ''
              }`}
            >
              <div className="relative w-12 h-12 rounded-lg bg-muted/40 border border-border shrink-0 overflow-hidden">
                {a.previewUrl ? (
                  <Image src={resolveImageUrl(a.previewUrl)} alt={a.name} fill className="object-contain p-1" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-muted-foreground">
                    {a.addonType === 'LOGO' ? 'LOGO' : 'SLEEVE'}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 text-xs">
                <p className="font-bold text-foreground truncate">{a.name}</p>
                <p className="text-primary font-mono font-bold">+₹{Number(a.price)}</p>
                <p className="text-[11px] text-muted-foreground capitalize">
                  {String(a.defaultPlacementKey || '').replace('_', ' ')}
                </p>
              </div>

              <div className="flex flex-col items-end gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={async () => {
                    await api.put(`/admin/builder/addons/${a.id}`, { isActive: !a.isActive })
                    onRefresh()
                  }}
                  className="px-2 py-0.5 rounded border border-border font-semibold hover:border-primary"
                >
                  {a.isActive ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Delete "${a.name}"?`)) return
                    await api.delete(`/admin/builder/addons/${a.id}`)
                    toast.success('Add-on removed')
                    onRefresh()
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Upload Storage & Auto-Cleanup */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <HardDrive size={17} className="text-primary mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Custom Upload Storage &amp; Auto-Cleanup
              </h2>
              <p className="text-xs text-muted-foreground">
                Auto-runs every 24h on the server. Removes abandoned previews after {abandonedDays} days and heavy raw print masters {deliveredDays} days after order delivery (Order History previews stay intact).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingStats}
              onClick={loadStorageStats}
              className="px-3 py-2 rounded-lg border border-border bg-background hover:border-primary text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loadingStats ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              disabled={runningCleanup}
              onClick={handleRunCleanup}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
            >
              {runningCleanup ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
              Clean Up Now
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-border bg-background">
            <span className="text-[11px] text-muted-foreground block">Active Custom Uploads</span>
            <span className="text-base font-black font-mono text-foreground">
              {storageStats ? `${storageStats.activeCount} (${(storageStats.activeBytes / (1024 * 1024)).toFixed(1)} MB)` : '—'}
            </span>
          </div>
          <div className="p-3 rounded-lg border border-border bg-background">
            <span className="text-[11px] text-muted-foreground block">Abandoned (&gt;{abandonedDays}d)</span>
            <span className="text-base font-black font-mono text-amber-500">
              {storageStats ? `${storageStats.abandonedEligibleCount} (${(storageStats.abandonedEligibleBytes / (1024 * 1024)).toFixed(1)} MB)` : '—'}
            </span>
          </div>
          <div className="p-3 rounded-lg border border-border bg-background">
            <span className="text-[11px] text-muted-foreground block">Delivered Raw (&gt;{deliveredDays}d)</span>
            <span className="text-base font-black font-mono text-primary">
              {storageStats ? `${storageStats.deliveredRawEligibleCount} (${(storageStats.deliveredRawEligibleBytes / (1024 * 1024)).toFixed(1)} MB)` : '—'}
            </span>
          </div>
          <div className="p-3 rounded-lg border border-border bg-background">
            <span className="text-[11px] text-muted-foreground block">Cleaned Total</span>
            <span className="text-base font-black font-mono text-emerald-500">
              {storageStats ? `${storageStats.purgedCount + storageStats.rawPrunedCount} files` : '—'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <label className="inline-flex items-center gap-2">
            <span className="text-muted-foreground">Delete abandoned after (days):</span>
            <input
              type="number"
              min={1}
              value={abandonedDays}
              onChange={(e) => setAbandonedDays(e.target.value)}
              className="w-16 px-2.5 py-1 rounded border border-border bg-background font-mono"
            />
          </label>
          <label className="inline-flex items-center gap-2">
            <span className="text-muted-foreground">Prune delivered raw files after (days):</span>
            <input
              type="number"
              min={7}
              value={deliveredDays}
              onChange={(e) => setDeliveredDays(e.target.value)}
              className="w-16 px-2.5 py-1 rounded border border-border bg-background font-mono"
            />
          </label>
        </div>
      </div>

      {/* Collapsed Advanced Coordinates Drawer */}
      <div className="bg-card border border-border rounded-xl">
        <button
          type="button"
          onClick={() => setZonesOpen((o) => !o)}
          className="w-full px-5 py-4 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          <span>Advanced: Print Zone Coordinates (Developer Settings)</span>
          <ChevronDown size={16} className={`transition-transform ${zonesOpen ? 'rotate-180' : ''}`} />
        </button>

        {zonesOpen && (
          <div className="p-5 pt-2 border-t border-border/50 space-y-4 text-xs">
            <p className="text-muted-foreground">
              Normalized placement coordinates align prints onto the 3:4 T-shirt mockups. Leave defaults unchanged unless changing mockup framing.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] text-muted-foreground">
                    <th className="py-2 pr-3">Placement</th>
                    <th className="py-2 pr-3">Side</th>
                    <th className="py-2 pr-3">Size Scope</th>
                    <th className="py-2 pr-3">Box (x, y, w, h)</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {printZones.map((z) => (
                    <tr key={z.id} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-semibold">{z.name}</td>
                      <td className="py-2 pr-3">{z.side}</td>
                      <td className="py-2 pr-3">{z.size?.name || 'All Sizes'}</td>
                      <td className="py-2 pr-3 font-mono">
                        {Number(z.normX)}, {Number(z.normY)}, {Number(z.normWidth)}, {Number(z.normHeight)}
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
        )}
      </div>

      {/* Add-on Modal */}
      <Dialog open={addonOpen} onOpenChange={setAddonOpen}>
        <DialogContent className="max-w-md font-[var(--font-body)]">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase font-sans">
              Add Chest Logo or Sleeve Print
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAddon} className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Name *</span>
              <input
                required
                placeholder="e.g. Katana Sleeve Print"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-muted-foreground">Type</span>
                <select
                  value={placementKey}
                  onChange={(e) => {
                    const val = e.target.value
                    setPlacementKey(val)
                    setAddonType('LOGO_OR_SLEEVE')
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                >
                  <option value="left_chest">Shared Emblem (Left Chest &amp; Both Sleeves)</option>
                  <option value="left_sleeve">Sleeve Pair Only (Left &amp; Right)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-muted-foreground">Extra Price (₹) *</span>
                <input
                  required
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Artwork Image (PNG/JPG)</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setArtwork(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </label>
            <button
              type="submit"
              disabled={savingAddon}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-bold uppercase inline-flex items-center justify-center gap-1.5"
            >
              {savingAddon ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Save Add-On
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
