import { CircleAlert, CircleCheck, FileText, X } from 'lucide-react';
import { Spinner, TextInput } from '@/components';
import { MATERIAL_TITLE_MAX_LENGTH } from '@/constants';
import { cn } from '@/utils';
import type { UploadItem } from '../uploadQueue';

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1024))}KB`;

function StatusText({ item }: { item: UploadItem }) {
  switch (item.status) {
    case 'uploading':
      return (
        <span className="inline-flex items-center gap-1.5 text-ink-soft">
          <Spinner size={14} />
          올리는 중
        </span>
      );
    case 'done':
      return (
        <span className="inline-flex items-center gap-1 text-primary">
          <CircleCheck size={14} aria-hidden="true" />
          올렸어요
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1 text-danger">
          <CircleAlert size={14} aria-hidden="true" />
          {item.error ?? '올리지 못했어요'}
        </span>
      );
    default:
      return null;
  }
}

// 올릴 파일 목록. 파일마다 제목을 고칠 수 있고, 올리기 전이나 실패한 파일은 뺄 수 있다
function UploadFileList({
  items,
  busy,
  onTitle,
  onRemove,
}: {
  items: UploadItem[];
  busy: boolean;
  onTitle: (index: number, title: string) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <ul className="flex flex-col gap-3" aria-label="올릴 파일">
      {items.map((item, index) => {
        const locked =
          busy || item.status === 'uploading' || item.status === 'done';
        return (
          <li
            key={item.requestKey}
            className={cn(
              'flex flex-col gap-2 rounded-xl border p-4',
              item.status === 'failed' ? 'border-danger' : 'border-line',
            )}
          >
            <div className="flex items-start gap-2">
              <FileText
                size={18}
                className="mt-0.5 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <p className="min-w-0 flex-1 text-body break-all text-heading">
                {item.file.name}
                <span className="ml-2 text-caption text-ink-muted">
                  {formatSize(item.file.size)}
                </span>
              </p>
              {!locked && (
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  aria-label={`${item.file.name} 빼기`}
                  className="shrink-0 rounded-md p-1 text-ink-muted hover:bg-surface-muted hover:text-heading"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            <label className="flex flex-col gap-1 text-caption font-semibold text-ink-soft">
              자료 제목
              <TextInput
                type="text"
                required
                value={item.title}
                disabled={locked}
                onChange={(e) => onTitle(index, e.target.value)}
                maxLength={MATERIAL_TITLE_MAX_LENGTH}
                className="text-body font-normal"
              />
            </label>
            <p className="text-caption" aria-live="polite">
              <StatusText item={item} />
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default UploadFileList;
