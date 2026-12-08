'use client';

import { useRef, useState } from 'react';
import { Paperclip, Upload, X } from 'lucide-react';
import { Button, toast } from '@/components/design-system';

export type LedgerAttachment = {
  url: string;
  name: string;
  type: string;
};

export default function LedgerAttachmentField({
  value,
  onChange,
}: {
  value: LedgerAttachment | null;
  onChange: (attachment: LedgerAttachment | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || 'Failed to upload attachment');
      if (!data.url) throw new Error('Upload returned no file URL');

      onChange({ url: data.url, name: file.name, type: file.type || 'application/octet-stream' });
      toast.success('Attachment uploaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to upload attachment');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      {value ? (
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2">
          <a
            href={value.url}
            target="_blank"
            rel="noreferrer"
            className="flex min-w-0 items-center gap-2 text-sm text-[var(--text-primary)] hover:text-[var(--accent-gold-text)]"
          >
            <Paperclip className="h-4 w-4 shrink-0" />
            <span className="truncate">{value.name}</span>
          </a>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={<X className="h-4 w-4" />}
            onClick={() => onChange(null)}
            aria-label="Remove attachment"
          />
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<Upload className="h-4 w-4" />}
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? 'Uploading...' : 'Attach document or image (optional)'}
        </Button>
      )}
    </div>
  );
}
