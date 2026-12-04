-- 가입한 이메일을 확인한 시각. 확인하지 않았으면 NULL.
-- 이메일 가입은 인증 코드로, 비밀번호 재설정은 메일로 받은 코드로, 카카오·구글은 제공사가 확인한 이메일만 받으므로 연결할 때 확인한 것으로 본다.
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMP(6) NULL;

-- 이미 카카오·구글이 연결된 회원은 그 계정의 이메일이 회원 이메일과 같다(제공사가 확인한 이메일만 받는다). 처음 연결한 시각으로 채운다
UPDATE users SET email_verified_at = (
    SELECT MIN(s.created_at) FROM user_social_account s WHERE s.user_id = users.id
)
WHERE email_verified_at IS NULL
  AND EXISTS (SELECT 1 FROM user_social_account s WHERE s.user_id = users.id);
