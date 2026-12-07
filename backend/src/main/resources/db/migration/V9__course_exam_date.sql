-- 과목의 다음 시험 날짜 (비워 둘 수 있다). 홈에서 시험이 가까운 과목부터 보여 줄 때 쓴다
ALTER TABLE course ADD COLUMN exam_date DATE;
