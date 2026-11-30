import { describe, expect, it, vi } from 'vitest';
import { ApiError, TIMEOUT_MESSAGE } from '@/api';
import type { Material } from '@/types';
import {
  MAX_FILES_PER_UPLOAD,
  addFiles,
  uploadQueue,
  type UploadItem,
} from './uploadQueue';

const file = (name: string, size = 10) =>
  new File(['x'.repeat(size)], name, { lastModified: 1 });

describe('addFiles', () => {
  it('파일 이름으로 제목을 채우고, 같은 파일은 한 번만 더한다', () => {
    const first = addFiles([], [file('1주차 정리.pdf'), file('2주차.txt')]);
    expect(first.items.map((item) => item.title)).toEqual([
      '1주차 정리',
      '2주차',
    ]);
    const again = addFiles(first.items, [file('2주차.txt'), file('3주차.md')]);
    expect(again.items.map((item) => item.file.name)).toEqual([
      '1주차 정리.pdf',
      '2주차.txt',
      '3주차.md',
    ]);
    expect(new Set(again.items.map((item) => item.requestKey)).size).toBe(3);
  });

  it('형식이 맞지 않거나 개수를 넘는 파일은 이유와 함께 뺀다', () => {
    const many = Array.from({ length: MAX_FILES_PER_UPLOAD + 1 }, (_, i) =>
      file(`${i}.txt`),
    );
    const result = addFiles([], [file('사진.png'), ...many]);
    expect(result.items).toHaveLength(MAX_FILES_PER_UPLOAD);
    expect(result.rejected).toHaveLength(2);
    expect(result.rejected[0]).toContain('사진.png');
    expect(result.rejected[1]).toContain(`${MAX_FILES_PER_UPLOAD}개까지`);
  });
});

describe('uploadQueue', () => {
  const material = (id: number) => ({ id }) as Material;

  it('하나가 실패해도 나머지를 올리고, 응답을 못 받은 실패만 같은 요청 키를 남긴다', async () => {
    const { items } = addFiles(
      [],
      [file('a.txt'), file('b.txt'), file('c.txt')],
    );
    const upload = vi
      .fn()
      .mockResolvedValueOnce(material(1))
      .mockRejectedValueOnce(new ApiError('용량을 넘었어요.', 409))
      .mockRejectedValueOnce(new ApiError(TIMEOUT_MESSAGE));
    const onChange = vi.fn();
    const result = await uploadQueue(items, 7, { upload, onChange });

    expect(result.map((item) => item.status)).toEqual([
      'done',
      'failed',
      'failed',
    ]);
    expect(result[0].materialId).toBe(1);
    expect(result[1].error).toBe('용량을 넘었어요.');
    expect(result[1].requestKey).not.toBe(items[1].requestKey);
    expect(result[2].requestKey).toBe(items[2].requestKey);
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ courseId: 7, title: 'a' }),
    );
  });

  it('다시 올리면 이미 올린 파일은 건너뛴다', async () => {
    const items: UploadItem[] = addFiles(
      [],
      [file('a.txt'), file('b.txt')],
    ).items.map((item, i) =>
      i === 0 ? { ...item, status: 'done', materialId: 1 } : item,
    );
    const upload = vi.fn().mockResolvedValue(material(2));
    const result = await uploadQueue(items, 7, { upload, onChange: vi.fn() });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(result.every((item) => item.status === 'done')).toBe(true);
  });

  it('제목이 비면 올리지 않고 이유를 남긴다', async () => {
    const [item] = addFiles([], [file('a.txt')]).items;
    const upload = vi.fn();
    const [result] = await uploadQueue([{ ...item, title: '  ' }], 7, {
      upload,
      onChange: vi.fn(),
    });
    expect(upload).not.toHaveBeenCalled();
    expect(result.status).toBe('failed');
  });
});
