'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  Database,
  RefreshCw,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Shield,
  Trash2,
  Layers,
  FileJson,
  Check,
  Eye,
  RotateCcw,
  Package,
  Car,
  Building2,
  DollarSign,
  Truck,
  Users,
  Settings as SettingsIcon,
  HelpCircle,
} from 'lucide-react';
import { DashboardGrid, DashboardPanel } from '@/components/dashboard/DashboardSurface';
import { Button, Modal, StatusBadge, toast } from '@/components/design-system';
import { motion } from 'framer-motion';

interface BackupCategory {
  id: string;
  name: string;
  description: string;
  models: string[];
}

interface StoredBackup {
  filename: string;
  sizeBytes: number;
  sizeFormatted: string;
  createdAt: string;
  timestamp: string;
  version: string;
  scope: 'full' | 'custom';
  categories: string[];
  totalRecords: number;
}

interface BackupApiResponse {
  lastBackupAt: string | null;
  backupPath: string;
  backups: StoredBackup[];
  dbStats: Record<string, number>;
  supportedCategories: BackupCategory[];
}

interface PreviewData {
  valid: boolean;
  version: string;
  timestamp: string;
  scope: string;
  totalRecords: number;
  categoriesAvailable: string[];
  modelsFound: Record<string, number>;
  error?: string;
  filename?: string;
  rawContent?: string;
  parsedData?: Record<string, any[]>;
}

export function BackupDatabaseTab() {
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [restoreProgressText, setRestoreProgressText] = useState<string>('');
  const [restoreProgressPercent, setRestoreProgressPercent] = useState<number>(0);
  const [deletingFilename, setDeletingFilename] = useState<string | null>(null);

  // Server state
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [storedBackups, setStoredBackups] = useState<StoredBackup[]>([]);
  const [dbStats, setDbStats] = useState<Record<string, number>>({});
  const [categories, setCategories] = useState<BackupCategory[]>([]);

  // Backup configuration
  const [backupMode, setBackupMode] = useState<'full' | 'custom'>('full');
  const [selectedBackupCats, setSelectedBackupCats] = useState<string[]>([]);

  // Restore configuration & preview modal
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [selectedRestoreCats, setSelectedRestoreCats] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchBackupMetadata = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/settings/backup', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load backup data');
      const data: BackupApiResponse = await res.json();

      setLastBackupAt(data.lastBackupAt);
      setStoredBackups(data.backups || []);
      setDbStats(data.dbStats || {});
      setCategories(data.supportedCategories || []);

      if (selectedBackupCats.length === 0 && data.supportedCategories?.length) {
        setSelectedBackupCats(data.supportedCategories.map((c) => c.id));
      }
    } catch (err: any) {
      console.error('Error fetching backup info:', err);
      toast.error('Could not retrieve database backup metadata');
    } finally {
      setLoading(false);
    }
  }, [selectedBackupCats.length]);

  useEffect(() => {
    fetchBackupMetadata();
  }, [fetchBackupMetadata]);

  // Toggle backup category selection
  const handleToggleBackupCat = (catId: string) => {
    setSelectedBackupCats((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleSelectAllBackupCats = () => {
    setSelectedBackupCats(categories.map((c) => c.id));
  };

  const handleDeselectAllBackupCats = () => {
    setSelectedBackupCats([]);
  };

  // Trigger browser file download of JSON payload
  const downloadJsonFile = (filename: string, content: string | object) => {
    try {
      const jsonStr = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 500);
    } catch (err) {
      console.error('Error triggering download:', err);
    }
  };

  // Create Backup
  const handleCreateBackup = async () => {
    if (backupMode === 'custom' && selectedBackupCats.length === 0) {
      toast.error('Please select at least one category to backup');
      return;
    }

    try {
      setCreatingBackup(true);
      toast.info('Generating database snapshot...');

      const catsToSend = backupMode === 'full' ? undefined : selectedBackupCats;
      const res = await fetch('/api/settings/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'backup', categories: catsToSend }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to create backup');
      }

      toast.success(data.message || 'Backup generated and downloaded to your PC!');
      setLastBackupAt(data.lastBackupAt);

      // Automatically download the generated backup JSON to user's PC
      if (data.backup) {
        downloadJsonFile(data.filename || `jacxi-backup-${new Date().toISOString()}.json`, data.backup);
      } else {
        // Fallback direct export stream
        const params = catsToSend?.length ? `?categories=${catsToSend.join(',')}` : '';
        const a = document.createElement('a');
        a.href = `/api/settings/backup/export${params}`;
        a.download = data.filename || 'jacxi-backup.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }

      await fetchBackupMetadata();
    } catch (err: any) {
      console.error('Create backup error:', err);
      toast.error(err.message || 'Error creating database backup');
    } finally {
      setCreatingBackup(false);
    }
  };

  // Handle uploaded file inspection
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      toast.info(`Analyzing backup file: ${file.name}...`);
      const text = await file.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch (jsonErr: any) {
        toast.error(`Invalid JSON file: ${jsonErr.message}`);
        return;
      }

      if (!parsed || typeof parsed !== 'object' || !parsed.data) {
        toast.error('Invalid backup file structure: missing data payload');
        return;
      }

      // Compute preview instantly client-side without hitting 4.5MB payload limits!
      const modelsFound: Record<string, number> = {};
      let totalRecords = 0;
      for (const [m, recs] of Object.entries(parsed.data)) {
        if (Array.isArray(recs)) {
          modelsFound[m] = recs.length;
          totalRecords += recs.length;
        }
      }

      const categoriesAvailable: string[] = [];
      for (const cat of categories) {
        if (cat.models.some((m) => (modelsFound[m] || 0) > 0)) {
          categoriesAvailable.push(cat.id);
        }
      }

      setPreviewData({
        valid: true,
        version: parsed.version || '1.0.0',
        timestamp: parsed.timestamp || new Date().toISOString(),
        scope: parsed.scope || (categoriesAvailable.length >= categories.length ? 'full' : 'custom'),
        totalRecords: parsed.totalRecords || totalRecords,
        categoriesAvailable,
        modelsFound,
        filename: file.name,
        parsedData: parsed.data,
      });
      setSelectedRestoreCats(categoriesAvailable);
      setRestoreProgressPercent(0);
      setRestoreProgressText('');
      setPreviewModalOpen(true);
    } catch (err: any) {
      console.error('File parsing error:', err);
      toast.error('Failed to read backup file JSON');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle stored backup restoration click
  const handleInspectStoredBackup = async (backup: StoredBackup) => {
    try {
      toast.info(`Inspecting stored backup ${backup.filename}...`);
      const res = await fetch('/api/settings/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview', filename: backup.filename }),
      });

      const preview = await res.json();
      if (!preview.valid) {
        toast.error(preview.error || 'Invalid backup structure');
        return;
      }

      setPreviewData({
        ...preview,
        filename: backup.filename,
      });
      setSelectedRestoreCats(preview.categoriesAvailable || []);
      setRestoreProgressPercent(0);
      setRestoreProgressText('');
      setPreviewModalOpen(true);
    } catch (err: any) {
      console.error('Preview error:', err);
      toast.error('Failed to inspect backup file');
    }
  };

  // Execute Restoration
  const handleExecuteRestore = async () => {
    if (!previewData) return;
    if (selectedRestoreCats.length === 0) {
      toast.error('Please select at least one category to restore');
      return;
    }

    const ORDER = [
      'users',
      'companies',
      'settings',
      'partners',
      'containers',
      'logistics',
      'shipments',
      'financials',
    ];

    const orderedCats = [...selectedRestoreCats].sort(
      (a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)
    );

    try {
      setRestoringBackup(true);

      // If user uploaded a file, restore category by category to avoid 4.5MB Vercel serverless request limit & timeouts
      if (previewData.parsedData) {
        let totalRestored = 0;

        for (let i = 0; i < orderedCats.length; i++) {
          const catId = orderedCats[i];
          const cat = categories.find((c) => c.id === catId);
          const catName = cat?.name || catId;

          setRestoreProgressText(`Restoring ${catName} (${i + 1}/${orderedCats.length})...`);
          setRestoreProgressPercent(Math.round((i / orderedCats.length) * 100));

          // Extract models for this category
          const categoryRecords: Record<string, any[]> = {};
          for (const m of cat?.models || []) {
            if (previewData.parsedData[m]) {
              categoryRecords[m] = previewData.parsedData[m];
            }
          }

          const res = await fetch('/api/settings/backup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'restore_category',
              categoryId: catId,
              records: categoryRecords,
            }),
          });

          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.message || `Failed to restore category ${catName}`);
          }

          totalRestored += data.totalRestored || 0;
        }

        setRestoreProgressPercent(100);
        setRestoreProgressText('Restoration complete!');
        toast.success(`Successfully restored ${totalRestored} records across ${orderedCats.length} categories!`);
      } else {
        // Restoring from stored server file
        setRestoreProgressText('Restoring from server backup...');
        setRestoreProgressPercent(25);

        const res = await fetch('/api/settings/backup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'restore',
            filename: previewData.filename,
            selectedCategories: orderedCats,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Restoration failed');
        }

        setRestoreProgressPercent(100);
        toast.success(data.message || `Successfully restored ${data.totalRestored} records!`);
      }

      setPreviewModalOpen(false);
      setPreviewData(null);
      await fetchBackupMetadata();
    } catch (err: any) {
      console.error('Restoration error:', err);
      toast.error(err.message || 'Failed to restore database');
    } finally {
      setRestoringBackup(false);
      setRestoreProgressPercent(0);
      setRestoreProgressText('');
    }
  };

  // Delete stored backup
  const handleDeleteBackup = async (filename: string) => {
    if (!window.confirm(`Are you sure you want to delete backup "${filename}" from server?`)) {
      return;
    }

    try {
      setDeletingFilename(filename);
      const res = await fetch('/api/settings/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', filename }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete backup');
      }

      toast.success(data.message || 'Backup file deleted');
      await fetchBackupMetadata();
    } catch (err: any) {
      console.error('Delete error:', err);
      toast.error(err.message || 'Could not delete backup file');
    } finally {
      setDeletingFilename(null);
    }
  };

  const getCategoryIcon = (id: string) => {
    switch (id) {
      case 'shipments':
        return <Car className="w-4 h-4 text-amber-500" />;
      case 'containers':
        return <Package className="w-4 h-4 text-emerald-500" />;
      case 'companies':
        return <Building2 className="w-4 h-4 text-sky-500" />;
      case 'financials':
        return <DollarSign className="w-4 h-4 text-purple-500" />;
      case 'logistics':
        return <Truck className="w-4 h-4 text-orange-500" />;
      case 'partners':
        return <Users className="w-4 h-4 text-indigo-500" />;
      case 'settings':
        return <SettingsIcon className="w-4 h-4 text-cyan-500" />;
      default:
        return <Database className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <DashboardGrid className="grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--panel)]">
          <div className="flex items-center gap-2 mb-1 text-[var(--text-secondary)]">
            <Clock className="w-4 h-4 text-[var(--accent-gold-text)]" />
            <span className="text-[0.75rem]" style={{fontWeight: "600"}}>LAST BACKUP</span>
          </div>
          <h6 className="text-[var(--text-primary)] text-[0.95rem] font-semibold leading-tight" style={{fontWeight: "700"}}>
            {lastBackupAt ? new Date(lastBackupAt).toLocaleDateString() : 'Never'}
          </h6>
          <span className="text-[0.75rem]" style={{color: 'var(--text-secondary)'}}>
            {lastBackupAt ? new Date(lastBackupAt).toLocaleTimeString() : 'No recorded backups'}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--panel)]">
          <div className="flex items-center gap-2 mb-1 text-[var(--text-secondary)]">
            <Car className="w-4 h-4 text-amber-500" />
            <span className="text-[0.75rem]" style={{fontWeight: "600"}}>LIVE SHIPMENTS</span>
          </div>
          <h6 className="text-[var(--text-primary)] text-[0.95rem] font-semibold leading-tight" style={{fontWeight: "700"}}>
            {dbStats.shipments ?? 0}
          </h6>
          <span className="text-[0.75rem]" style={{color: 'var(--text-secondary)'}}>
            Vehicles in database
          </span>
        </div>

        <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--panel)]">
          <div className="flex items-center gap-2 mb-1 text-[var(--text-secondary)]">
            <Package className="w-4 h-4 text-emerald-500" />
            <span className="text-[0.75rem]" style={{fontWeight: "600"}}>LIVE CONTAINERS</span>
          </div>
          <h6 className="text-[var(--text-primary)] text-[0.95rem] font-semibold leading-tight" style={{fontWeight: "700"}}>
            {dbStats.containers ?? 0}
          </h6>
          <span className="text-[0.75rem]" style={{color: 'var(--text-secondary)'}}>
            Ocean freight containers
          </span>
        </div>

        <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--panel)]">
          <div className="flex items-center gap-2 mb-1 text-[var(--text-secondary)]">
            <DollarSign className="w-4 h-4 text-purple-500" />
            <span className="text-[0.75rem]" style={{fontWeight: "600"}}>LIVE INVOICES</span>
          </div>
          <h6 className="text-[var(--text-primary)] text-[0.95rem] font-semibold leading-tight" style={{fontWeight: "700"}}>
            {dbStats.invoices ?? 0}
          </h6>
          <span className="text-[0.75rem]" style={{color: 'var(--text-secondary)'}}>
            Customer invoice records
          </span>
        </div>
      </DashboardGrid>

      {/* Main Actions: Create Backup vs Restore Database */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CREATE BACKUP PANEL */}
        <DashboardPanel
          title="Create Database Backup"
          description="Generate full or custom snapshots and download immediately."
          actions={
            <div className="flex items-center gap-1.5 bg-[var(--background)] p-1 rounded-lg border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setBackupMode('full')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  backupMode === 'full'
                    ? 'bg-[var(--accent-gold)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Full Backup
              </button>
              <button
                type="button"
                onClick={() => setBackupMode('custom')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  backupMode === 'custom'
                    ? 'bg-[var(--accent-gold)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Custom Selection
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            {backupMode === 'full' ? (
              <div className="p-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
                <div className="flex items-center gap-2 text-emerald-500 font-semibold text-sm mb-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Full System Snapshot
                </div>
                <span className="text-[var(--text-secondary)] text-[0.75rem]">
                  Backs up all 8 business categories (Shipments, Containers, Financials, Companies, Logistics, Partners, Settings, and Users).
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)] font-medium text-[0.75rem]">
                    Select categories to include in custom backup:
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllBackupCats}
                      className="text-xs text-[var(--accent-gold-text)] hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-[var(--text-secondary)]">|</span>
                    <button
                      type="button"
                      onClick={handleDeselectAllBackupCats}
                      className="text-xs text-[var(--text-secondary)] hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {categories.map((cat) => {
                    const isChecked = selectedBackupCats.includes(cat.id);
                    return (
                      <div
                        key={cat.id}
                        onClick={() => handleToggleBackupCat(cat.id)}
                        className={`p-2.5 rounded-lg border cursor-pointer transition-all flex items-start gap-2.5 ${
                          isChecked
                            ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/5'
                            : 'border-[var(--border)] hover:border-[var(--accent-gold)] bg-[var(--background)]'
                        }`}
                      >
                        <input type="checkbox" checked={isChecked} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-gold)] disabled:cursor-not-allowed disabled:opacity-50" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--text-primary)]">
                            {getCategoryIcon(cat.id)}
                            <span>{cat.name}</span>
                          </div>
                          <span className="text-[var(--text-secondary)] line-clamp-1 block mt-0.5 text-[11px] text-[0.75rem]">
                            {cat.description}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button
                onClick={handleCreateBackup}
                disabled={creatingBackup || (backupMode === 'custom' && selectedBackupCats.length === 0)}
                variant="primary"
                fullWidth
                icon={creatingBackup ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              >
                {creatingBackup ? 'Compiling Snapshot...' : 'Create & Download to PC'}
              </Button>
              <Button
                variant="outline"
                href={`/api/settings/backup/export${backupMode === 'custom' && selectedBackupCats.length ? `?categories=${selectedBackupCats.join(',')}` : ''}`}
                disabled={backupMode === 'custom' && selectedBackupCats.length === 0}
                icon={<Download className="w-4 h-4 text-[var(--accent-gold-text)]" />}
              >
                Direct Download
              </Button>
            </div>
          </div>
        </DashboardPanel>

        {/* RESTORE DATABASE PANEL */}
        <DashboardPanel
          title="Restore Database"
          description="Upload a JSON backup file or choose from stored server backups."
        >
          <div className="space-y-4">
            <input
              type="file"
              ref={fileInputRef}
              accept=".json,application/json"
              onChange={handleFileSelected}
              className="hidden"
              id="upload-backup-file"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[var(--border)] hover:border-[var(--accent-gold)] rounded-xl p-6 text-center cursor-pointer transition-all bg-[var(--background)]/50 hover:bg-[var(--accent-gold)]/5 group"
            >
              <div className="w-12 h-12 rounded-full bg-[var(--panel)] border border-[var(--border)] flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-transform">
                <UploadCloud className="w-6 h-6 text-[var(--accent-gold-text)]" />
              </div>
              <p className="text-[var(--text-primary)] mb-1 text-[0.875rem] font-medium" style={{fontWeight: "600"}}>
                Click to browse or drop backup JSON
              </p>
              <span className="text-[var(--text-secondary)] text-[0.75rem]">
                Accepts official `jacxi-backup-*.json` files. Content will be analyzed before applying.
              </span>
            </div>

            <div className="p-3.5 rounded-lg border border-amber-500/20 bg-amber-500/5 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <Shield className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-amber-400 block mb-0.5">Safe Selective Restoration</span>
                Existing records are updated via relational upsert while unconflicted records remain intact. You can pick exact categories before confirming.
              </div>
            </div>
          </div>
        </DashboardPanel>
      </div>

      {/* STORED SERVER BACKUPS TABLE */}
      <DashboardPanel
        title={`Server Backups (${storedBackups.length})`}
        description="Previous snapshots stored on server. You can download or restore anytime."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchBackupMetadata}
            disabled={loading}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh List
          </Button>
        }
      >
        {storedBackups.length === 0 ? (
          <div className="text-center py-8 text-[var(--text-secondary)]">
            <Database className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-[0.875rem]">No stored backups found on server.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--text-secondary)] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">Backup File</th>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Scope</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {storedBackups.map((b) => (
                  <tr key={b.filename} className="hover:bg-[var(--background)]/40 transition-colors">
                    <td className="py-3 px-3 font-mono font-semibold text-[var(--text-primary)]">
                      <div className="flex items-center gap-2">
                        <FileJson className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0" />
                        <span className="truncate max-w-xs">{b.filename}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[var(--text-secondary)]">
                      {new Date(b.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <span style={{height: 20, fontSize: '10px', backgroundColor: b.scope === 'full' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)', color: b.scope === 'full' ? '#10B981' : '#F59E0B', fontWeight: 600}} className="inline-flex items-center gap-1 rounded-full font-medium text-[0.7rem] px-2 py-0.5 border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]">{b.scope === 'full' ? 'Full Backup' : 'Custom'}</span>
                    </td>
                    <td className="py-3 px-3 text-[var(--text-secondary)] font-mono">
                      {b.sizeFormatted}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          href={`/api/settings/backup/download?filename=${encodeURIComponent(b.filename)}`}
                          icon={<Download className="w-3.5 h-3.5" />}
                        >
                          Download
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleInspectStoredBackup(b)}
                          icon={<RotateCcw className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />}
                        >
                          Restore
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBackup(b.filename)}
                          disabled={deletingFilename === b.filename}
                          title="Delete backup"
                          className="p-1.5 rounded text-[var(--text-secondary)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardPanel>

      {/* RESTORE PREVIEW & CONFIRMATION MODAL */}
      <Modal open={previewModalOpen} onClose={() => !restoringBackup && setPreviewModalOpen(false)} size="md" title={<div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-[var(--accent-gold-text)]" />
              <h6 className="text-[0.95rem] font-semibold leading-tight" style={{fontWeight: "700"}}>Restore Database from Backup</h6>
            </div>
            {previewData?.version && (
              <span className="inline-flex items-center gap-1 rounded-full font-medium text-[0.7rem] px-2 py-0.5 border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]">{`v${previewData.version}`}</span>
            )}
          </div>} actions={<><Button
            variant="outline"
            onClick={() => setPreviewModalOpen(false)}
            disabled={restoringBackup}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleExecuteRestore}
            disabled={restoringBackup || selectedRestoreCats.length === 0}
            icon={restoringBackup ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
          >
            {restoringBackup ? 'Restoring Records...' : `Confirm & Restore (${selectedRestoreCats.length} Categories)`}
          </Button></>} showCloseButton={false} contentSx={{paddingTop: '24px', paddingBottom: '24px'}} actionsSx={{borderTop: '1px solid var(--border)', padding: '16px'}}>{previewData && (
            <div className="space-y-4">
              {/* File Summary Card */}
              <div className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs flex flex-wrap gap-4 items-center justify-between">
                <div>
                  <span className="text-[var(--text-secondary)] block text-[0.75rem]">Source File / Snapshot</span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">{previewData.filename || 'Uploaded Backup'}</span>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block text-[0.75rem]">Created At</span>
                  <span className="text-[var(--text-primary)]">{new Date(previewData.timestamp).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block text-[0.75rem]">Scope</span>
                  <span className="capitalize text-[var(--text-primary)] font-medium">{previewData.scope}</span>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block text-[0.75rem]">Total Records Found</span>
                  <span className="font-bold text-[var(--accent-gold-text)]">{previewData.totalRecords}</span>
                </div>
              </div>

              {/* Selective Categories Checkbox List */}
              <div>
                <p className="mb-2 text-[0.875rem] font-medium" style={{fontWeight: "600"}}>
                  Select categories to restore into database:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {categories.map((cat) => {
                    const isAvailable = (previewData.categoriesAvailable || []).includes(cat.id);
                    const isChecked = selectedRestoreCats.includes(cat.id);
                    const countInCat = cat.models.reduce((sum, m) => sum + (previewData.modelsFound[m] || 0), 0);

                    return (
                      <div
                        key={cat.id}
                        onClick={() => {
                          if (!isAvailable) return;
                          setSelectedRestoreCats((prev) =>
                            prev.includes(cat.id) ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                          );
                        }}
                        className={`p-2.5 rounded-lg border transition-all flex items-start gap-2.5 ${
                          !isAvailable
                            ? 'opacity-40 border-[var(--border)] bg-[var(--background)] cursor-not-allowed'
                            : isChecked
                            ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/5 cursor-pointer'
                            : 'border-[var(--border)] bg-[var(--background)] cursor-pointer hover:border-[var(--accent-gold)]'
                        }`}
                      >
                        <input type="checkbox" checked={isChecked} disabled={!isAvailable} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-gold)] disabled:cursor-not-allowed disabled:opacity-50" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--text-primary)]">
                              {getCategoryIcon(cat.id)}
                              <span>{cat.name}</span>
                            </div>
                            <span className="text-[11px] font-mono text-[var(--accent-gold-text)]">
                              {countInCat} records
                            </span>
                          </div>
                          <span className="text-[var(--text-secondary)] block mt-0.5 text-[11px] text-[0.75rem]">
                            {isAvailable ? cat.description : 'Not included in this backup snapshot'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Warning Notice */}
              <div className="p-3 rounded-lg border border-red-500/20 bg-red-500/5 text-xs text-red-400 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block mb-0.5">Important Confirmation Notice</span>
                  Restoring will update matching records by unique identifiers (e.g. VINs, container numbers, IDs) and insert missing records. Ensure no team members are performing active bulk edits during restore.
                </div>
              </div>

              {restoringBackup && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                    <span className="font-medium text-[var(--accent-gold-text)]">{restoreProgressText || 'Executing database restore...'}</span>
                    <span>{restoreProgressPercent > 0 ? `${restoreProgressPercent}%` : 'Processing...'}</span>
                  </div>
                  <div style={{backgroundColor: 'var(--background)'}} className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]" role="progressbar" aria-valuenow={restoreProgressPercent} aria-valuemin={0} aria-valuemax={100}><motion.div className="absolute inset-y-0 w-1/2 rounded-full" style={{ backgroundColor: 'var(--accent-gold)' }} animate={{ x: ['-100%', '300%'] }} transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }} /></div>
                </div>
              )}
            </div>
          )}</Modal>
    </div>
  );
}
