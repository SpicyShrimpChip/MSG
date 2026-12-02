import { useRef, useState, type SubmitEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { MATERIALS_QUERY_KEY, uploadMaterial } from '@/api';
import {
  AsyncBoundary,
  Button,
  FileDropZone,
  FormRow,
  SelectInput,
  SubPage,
  Spinner,
  ConsentRequiredNotice,
} from '@/components';
import { MATERIAL_EXTENSIONS, MATERIAL_MAX_SIZE_MB } from '@/constants';
import { useCourses } from '@/hooks';
import { MATERIAL_FORMAT_LABEL, formatSemester } from '@/utils';
import UploadFileList from './components/UploadFileList';
import {
  MAX_FILES_PER_UPLOAD,
  addFiles,
  uploadQueue,
  type UploadItem,
} from './uploadQueue';

const ACCEPT = MATERIAL_EXTENSIONS.map((ext) => `.${ext}`).join(',');
const ACCEPT_LABEL = `${MATERIAL_FORMAT_LABEL} · ${MATERIAL_MAX_SIZE_MB}MB까지`;

function MaterialUploadForm() {
  const { data: courses } = useCourses();
  const [courseId, setCourseId] = useState('');
  const [items, setItems] = useState<UploadItem[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 두 번 눌러도 한 번만 올린다(상태는 다시 그린 뒤에야 바뀐다)
  const lockRef = useRef(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const hasCourses = courses.length > 0;
  const pending = items.filter((item) => item.status !== 'done');
  const failedCount = items.filter((item) => item.status === 'failed').length;

  const handleFiles = (picked: File[]) => {
    const added = addFiles(items, picked);
    setItems(added.items);
    setRejected(added.rejected);
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lockRef.current || !agreed || !courseId || pending.length === 0) return;
    lockRef.current = true;
    setUploading(true);
    setRejected([]);
    try {
      const result = await uploadQueue(items, Number(courseId), {
        upload: uploadMaterial,
        onChange: (index, item) =>
          setItems((prev) => prev.map((old, i) => (i === index ? item : old))),
      });
      void queryClient.invalidateQueries({ queryKey: MATERIALS_QUERY_KEY });
      if (result.every((item) => item.status === 'done')) {
        // 하나면 요약이 만들어지는 과정을 볼 수 있게 자료 상세로, 여러 개면 목록으로
        navigate(
          result.length === 1
            ? `/materials/${result[0].materialId}`
            : '/materials',
        );
      }
    } finally {
      lockRef.current = false;
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <FormRow label="과목" htmlFor="material-course" required>
          {!hasCourses ? (
            <p className="text-body text-ink-soft">
              등록한 과목이 없어요.{' '}
              <Link to="/courses" className="text-primary underline">
                내 과목에서 먼저 등록해 주세요
              </Link>
            </p>
          ) : (
            <SelectInput
              id="material-course"
              required
              value={courseId}
              disabled={uploading}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full"
            >
              <option value="">과목을 골라 주세요</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name} ({formatSemester(course.semester)})
                </option>
              ))}
            </SelectInput>
          )}
        </FormRow>
        <FormRow
          label="자료 파일"
          htmlFor="material-file"
          required
          error={rejected.join(' ')}
        >
          <FileDropZone
            id="material-file"
            accept={ACCEPT}
            multiple
            busy={uploading}
            title={
              items.length > 0
                ? '파일을 더 고르려면 다시 눌러 주세요'
                : '눌러서 고르거나 파일을 끌어다 놓으세요'
            }
            description={`${ACCEPT_LABEL} · 한 번에 ${MAX_FILES_PER_UPLOAD}개까지`}
            aria-invalid={rejected.length > 0 ? true : undefined}
            aria-describedby="material-file-error"
            onFiles={handleFiles}
          />
        </FormRow>
        {items.length > 0 && (
          <UploadFileList
            items={items}
            busy={uploading}
            onTitle={(index, title) =>
              setItems((prev) =>
                prev.map((item, i) =>
                  i === index ? { ...item, title } : item,
                ),
              )
            }
            onRemove={(index) =>
              setItems((prev) => prev.filter((_, i) => i !== index))
            }
          />
        )}
      </div>

      <section className="rounded-2xl border border-line p-5">
        <h2 className="text-body font-semibold text-heading">
          본인이 이용 권한이 있는 자료만 올려 주세요
        </h2>
        <ul className="mt-2 list-disc pl-5 text-body text-ink-soft">
          <li>이런 자료를 권해요: 직접 쓴 필기, 정리 노트, 연습문제 풀이</li>
          <li>
            올린 자료와 그로부터 만든 요약·퀴즈는 올린 본인만 볼 수 있고, 다른
            사람과 공유되지 않아요.
          </li>
        </ul>
        <label className="mt-3 flex items-start gap-2 text-body text-ink">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1"
          />
          <span>이 자료를 올릴 권한이 있어요.</span>
        </label>
      </section>

      {failedCount > 0 && !uploading && (
        <p role="alert" className="text-body text-danger">
          {failedCount}개를 올리지 못했어요. 이유를 확인하고 다시 올려 주세요.
          올린 파일은 다시 올리지 않아요.
        </p>
      )}

      <div className="flex">
        {/* 실패한 파일을 빼서 남은 것이 모두 올린 파일이면 목록으로 가는 버튼 */}
        {pending.length === 0 && items.length > 0 ? (
          <Button to="/materials" size="lg" className="w-full">
            올린 자료 보기
          </Button>
        ) : (
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={
              uploading || !agreed || pending.length === 0 || !hasCourses
            }
          >
            {uploading && <Spinner size={18} />}
            {uploading
              ? '올리는 중…'
              : failedCount > 0
                ? `남은 ${pending.length}개 다시 올리기`
                : pending.length > 1
                  ? `자료 ${pending.length}개 올리기`
                  : '자료 올리기'}
          </Button>
        )}
      </div>
    </form>
  );
}

function MaterialUploadPage() {
  return (
    <SubPage
      narrow="form"
      title="자료 올리기"
      description="공부할 자료를 올리면 요약과 핵심 개념을 정리해 드려요. 여러 파일을 한 번에 올릴 수 있어요"
    >
      <ConsentRequiredNotice kind="quiz" where="materialUpload" />
      <AsyncBoundary>
        <MaterialUploadForm />
      </AsyncBoundary>
    </SubPage>
  );
}

export default MaterialUploadPage;
