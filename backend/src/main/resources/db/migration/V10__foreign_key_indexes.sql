-- 조회·연쇄 삭제에 쓰는 열의 색인. 표와 데이터는 바꾸지 않고 색인만 더한다.
-- PostgreSQL은 외래 키 열에 색인을 자동으로 만들지 않아, 부모 행을 지울 때(ON DELETE CASCADE·SET NULL) 자식 표 전체를 훑는다.
-- 아래 열은 V1~V9에서 그 열로 시작하는 색인(유일 조건 포함)이 없던 것만 골랐다. H2는 외래 키 색인을 따로 만들지만 더해도 해가 없다

-- 사용자의 자료 개념 목록 (MaterialConceptRepository: user_id로 고르고 자료·순서로 정렬). 탈퇴 때 user_id로 함께 지우는 데도 쓴다
CREATE INDEX idx_material_concept_user_material_sort ON material_concept (user_id, material_id, sort_order);

-- 분석을 지우면 함께 지우거나(CASCADE) 연결을 끊는(SET NULL) 자식 표
CREATE INDEX idx_concept_mastery_analysis_run_id ON concept_mastery (analysis_run_id);
CREATE INDEX idx_concept_feedback_analysis_run_id ON concept_feedback (analysis_run_id);

-- 퀴즈 만들기·채점 실행을 지우면 연결만 끊는 AI 호출 기록
CREATE INDEX idx_quiz_ai_call_generation_id ON quiz_ai_call (generation_id);
CREATE INDEX idx_quiz_ai_call_grading_run_id ON quiz_ai_call (grading_run_id);

-- 퀴즈·과목을 지울 때 함께 지우거나 연결을 끊는 퀴즈 만들기 기록
CREATE INDEX idx_quiz_generation_quiz_id ON quiz_generation (quiz_id);
CREATE INDEX idx_quiz_generation_course_id ON quiz_generation (course_id);

-- 자료·과목을 지울 때 함께 지우는 개념 학습 기록 (기존 색인은 user_id로 시작한다)
CREATE INDEX idx_concept_study_progress_material_id ON concept_study_progress (material_id);
CREATE INDEX idx_concept_study_progress_course_id ON concept_study_progress (course_id);

-- 과목을 지울 때 함께 지우는 숙련도 기록·학습 피드백 (기존 색인·유일 조건은 user_id로 시작한다)
CREATE INDEX idx_concept_mastery_course_id ON concept_mastery (course_id);
CREATE INDEX idx_concept_feedback_course_id ON concept_feedback (course_id);

-- 작성자가 탈퇴하면 연결을 끊는 공지 (ON DELETE SET NULL)
CREATE INDEX idx_notice_author_id ON notice (author_id);
