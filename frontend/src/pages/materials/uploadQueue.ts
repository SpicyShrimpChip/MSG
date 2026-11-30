import { MATERIAL_TITLE_MAX_LENGTH } from '@/constants';
import type { Material, MaterialUploadInput } from '@/types';
import {
  createRequestKey,
  isNoResponseError,
  validateMaterialFile,
} from '@/utils';

// 한 번에 고를 수 있는 파일 수. 서버는 요청 하나에 파일 하나라 차례로 보낸다(서버의 사용자별 개수·용량 상한은 그대로 적용)
export const MAX_FILES_PER_UPLOAD = 10;

export type UploadStatus = 'ready' | 'uploading' | 'done' | 'failed';

export interface UploadItem {
  // 같은 올리기가 두 번 저장되지 않게 하는 요청 키(파일마다). 응답을 못 받은 실패는 같은 키로 다시 보낸다
  requestKey: string;
  file: File;
  title: string;
  status: UploadStatus;
  error?: string;
  materialId?: number;
}

const fileId = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;

export const titleFromFile = (file: File) =>
  file.name.replace(/\.[^.]+$/, '').slice(0, MATERIAL_TITLE_MAX_LENGTH);

/**
 * 고른 파일을 목록에 더한다. 이미 있는 파일은 빼고, 형식·크기가 맞지 않거나 개수를 넘는 파일은 rejected로 돌려준다.
 */
export function addFiles(
  items: UploadItem[],
  picked: File[],
): { items: UploadItem[]; rejected: string[] } {
  const next = [...items];
  const rejected: string[] = [];
  const known = new Set(items.map((item) => fileId(item.file)));
  for (const file of picked) {
    if (known.has(fileId(file))) continue;
    const error = validateMaterialFile(file);
    if (error) {
      rejected.push(`${file.name}: ${error}`);
      continue;
    }
    if (next.length >= MAX_FILES_PER_UPLOAD) {
      rejected.push(
        `${file.name}: 한 번에 ${MAX_FILES_PER_UPLOAD}개까지 올릴 수 있어요.`,
      );
      continue;
    }
    known.add(fileId(file));
    next.push({
      requestKey: createRequestKey(),
      file,
      title: titleFromFile(file),
      status: 'ready',
    });
  }
  return { items: next, rejected };
}

interface QueueDeps {
  upload: (input: MaterialUploadInput) => Promise<Material>;
  // 한 파일의 상태가 바뀔 때마다 부른다(화면의 줄 표시)
  onChange: (index: number, item: UploadItem) => void;
}

/**
 * 아직 안 올렸거나 실패한 파일을 앞에서부터 하나씩 올린다. 하나가 실패해도 나머지는 계속한다.
 * 응답을 받은 실패(형식·용량 등)는 새 요청 키로, 응답을 못 받은 실패는 같은 키로 다음에 다시 보낸다(서버가 저장했을 수 있다).
 * 끝난 뒤의 목록을 돌려준다
 */
export async function uploadQueue(
  items: UploadItem[],
  courseId: number,
  { upload, onChange }: QueueDeps,
): Promise<UploadItem[]> {
  const result = [...items];
  for (let index = 0; index < result.length; index++) {
    const item = result[index];
    if (item.status === 'done') continue;
    const title = item.title.trim();
    if (!title) {
      result[index] = { ...item, status: 'failed', error: '제목을 써 주세요.' };
      onChange(index, result[index]);
      continue;
    }
    result[index] = { ...item, status: 'uploading', error: undefined };
    onChange(index, result[index]);
    try {
      const material = await upload({
        courseId,
        title,
        file: item.file,
        requestKey: item.requestKey,
      });
      result[index] = { ...item, status: 'done', materialId: material.id };
    } catch (error) {
      result[index] = {
        ...item,
        status: 'failed',
        error:
          error instanceof Error
            ? error.message
            : '올리지 못했어요. 다시 시도해 주세요.',
        requestKey: isNoResponseError(error)
          ? item.requestKey
          : createRequestKey(),
      };
    }
    onChange(index, result[index]);
  }
  return result;
}
