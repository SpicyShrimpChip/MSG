import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BookMarked, Footprints } from 'lucide-react';
import { COURSES_QUERY_KEY, MATERIALS_QUERY_KEY, deleteCourse } from '@/api';
import { useCourses, useMaterials, useSingleFlightMutation } from '@/hooks';
import {
  AsyncBoundary,
  ConfirmDialog,
  Button,
  EmptyState,
  Notice,
  SubPage,
  ErrorText,
  ActionNotice,
} from '@/components';
import type { Course } from '@/types';
import { compareSemesterDesc } from '@/utils';
import CourseCard from './components/CourseCard';
import CourseForm from './components/CourseForm';

function CourseManager() {
  const queryClient = useQueryClient();
  const { data: courses } = useCourses();
  const { data: materials } = useMaterials();
  const [editing, setEditing] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);
  // 삭제 결과 알림. 누른 삭제 버튼이 목록과 함께 사라지므로 포커스를 이 알림으로 옮긴다
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(
    null,
  );

  // 과목을 지우면 그 과목의 자료도 함께 지워지므로 자료 목록도 새로 받는다
  const removal = useSingleFlightMutation({
    mutationFn: deleteCourse,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: COURSES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: MATERIALS_QUERY_KEY }),
      ]),
  });

  const confirmDelete = () => {
    if (!deleting) return;
    if (editing?.id === deleting.id) setEditing(null);
    const { name } = deleting;
    // 훅의 onSuccess(목록 다시 받기)가 끝난 뒤 불린다
    removal.mutate(deleting.id, {
      onSuccess: () =>
        setNotice((prev) => ({
          id: (prev?.id ?? 0) + 1,
          text: `'${name}' 과목을 삭제했어요.`,
        })),
    });
    setDeleting(null);
  };

  const sorted = [...courses].sort(
    (a, b) =>
      compareSemesterDesc(a.semester, b.semester) ||
      a.name.localeCompare(b.name, 'ko'),
  );

  return (
    <>
      {/* 처음 쓰는 사람이 순서를 알 수 있게: 자료를 아직 안 올렸을 때만. 단계 이름은 홈(utils/homeJourney.ts)과 같다 */}
      {materials.length === 0 && (
        <Notice icon={Footprints} iconClassName="text-primary">
          <p className="text-lg font-semibold text-heading">
            처음이라면 이 순서로 시작해요
          </p>
          <ol className="mt-2 flex list-inside list-decimal flex-col gap-1 text-base text-ink">
            <li>시작: 과목을 만들고 AI 대화를 가져오거나 자료 올리기</li>
            <li>진단: 대화 분석이나 사전 테스트로 강점·약점 보기</li>
            <li>공부: 부족한 개념부터 요약·퀴즈</li>
            <li>확인: 사후 평가로 다시 풀어 보기</li>
          </ol>
          {courses.length > 0 && (
            <Button to="/" variant="secondary" className="mt-3 self-start">
              홈에서 다음 할 일 보기
            </Button>
          )}
        </Notice>
      )}

      <CourseForm
        key={editing?.id ?? 'new'}
        courses={courses}
        editing={editing}
        onDone={() => setEditing(null)}
      />

      <section aria-labelledby="course-list" className="flex flex-col gap-4">
        <h2 id="course-list" className="text-xl font-semibold text-heading">
          등록한 과목 {courses.length}개
        </h2>
        <ErrorText error={removal.error} />
        <ActionNotice notice={notice} />
        {sorted.length === 0 ? (
          <EmptyState
            icon={<BookMarked size={24} aria-hidden="true" />}
            title="아직 등록한 과목이 없어요"
            description="과목 이름과 수업에 자주 나오는 키워드를 위에서 등록해 주세요. 키워드는 퀴즈에서 다룰 개념이 되고, AI 대화를 가져올 때 공부한 대화를 고르는 데도 써요."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {sorted.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onEdit={() => {
                  setEditing(course);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onDelete={() => setDeleting(course)}
                deleting={removal.isPending && removal.variables === course.id}
              />
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title={`'${deleting?.name ?? ''}' 과목을 삭제할까요?`}
        description="이 과목에 올린 학습자료와 원본 파일, 가져온 AI 대화도 함께 삭제돼요. 삭제한 과목과 자료, 대화는 되돌릴 수 없어요."
        confirmLabel="삭제하기"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function CoursePage() {
  return (
    <SubPage
      title="내 과목"
      description="이번 학기 과목과 키워드를 등록해요. 자료·퀴즈·대화 가져오기가 모두 과목을 기준으로 돼요"
    >
      <AsyncBoundary>
        <CourseManager />
      </AsyncBoundary>
    </SubPage>
  );
}

export default CoursePage;
