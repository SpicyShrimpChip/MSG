package com.msg.backend.support;

import com.msg.backend.domain.auth.application.EmailCodeMailer;
import com.msg.backend.domain.auth.application.EmailVerificationProperties;
import com.msg.backend.global.storage.LocalFileStorage;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.hibernate.cfg.AvailableSettings;
import org.springframework.boot.autoconfigure.orm.jpa.HibernatePropertiesCustomizer;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ContextConfiguration;

/**
 * 실제 설정으로 앱 전체를 띄우는 통합 테스트.
 * ./gradlew test는 H2, ./gradlew pgTest는 PostgreSQL(msg_test)로 같은 테스트를 돌린다.
 * 모든 통합 테스트가 같은 설정을 써서 스프링 컨텍스트 하나를 같이 쓴다.
 * TestDatabaseGuard가 서비스 DB(msg)에서는 실행되지 않게 막고,
 * TestStorage가 파일 저장소를 매번 새 임시 폴더로 바꾼다(개발용 업로드 폴더를 건드리지 않는다).
 * TestLlm·FakeLlmClients로 실제 AI 제공사는, TestKakao·TestGoogle(가짜 서버)로 실제 카카오·구글은 부르지 않는다.
 * 인증 메일은 RecordingEmailSender가 모아 두고 실제로 보내지 않는다. 이메일 가입 인증은 SwitchableEmailVerificationPolicy로 켠다.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest
@AutoConfigureMockMvc
@ContextConfiguration(initializers = {TestDatabaseShard.class, TestDatabaseGuard.class, TestStorage.class, TestLlm.class, TestKakao.class,
		TestGoogle.class})
@Import(IntegrationTest.ClockConfig.class)
public @interface IntegrationTest {

	@TestConfiguration
	class ClockConfig {

		@Bean
		@Primary
		MutableClock mutableClock() {
			return new MutableClock();
		}

		// 서비스는 이 저장소를 받는다. 실패를 흉내 낼 때만 끼어들고 평소에는 임시 폴더에 그대로 저장한다
		@Bean
		@Primary
		FaultyFileStorage faultyFileStorage(LocalFileStorage localFileStorage) {
			return new FaultyFileStorage(localFileStorage);
		}

		// 가입·로그인마다 운영 세기(10)로 해시하면 통합 테스트가 느려진다. 형식($2a$)과 비교 방식은 같고 세기만 4로 낮춘다
		// (운영 설정은 SecurityConfig, 세기는 해시 안에 적혀 있어 세기 10 해시도 그대로 비교된다)
		@Bean
		@Primary
		PasswordEncoder fastPasswordEncoder() {
			return new BCryptPasswordEncoder(4);
		}

		// 인증 메일은 실제로 보내지 않고 모아 둔다. 테스트마다 reset()으로 비운다
		@Bean
		@Primary
		RecordingEmailSender recordingEmailSender() {
			return new RecordingEmailSender();
		}

		// 이메일 가입 인증 스위치를 테스트마다 켠다 (기본은 설정값, 테스트에서는 꺼짐)
		@Bean
		@Primary
		SwitchableEmailVerificationPolicy switchableEmailVerificationPolicy(EmailVerificationProperties properties,
				EmailCodeMailer mailer) {
			return new SwitchableEmailVerificationPolicy(properties, mailer);
		}

		// 학습 분석은 가짜 모델로 돌린다. 테스트마다 resetAll()로 비우고 필요한 모델만 켠다
		@Bean
		@Primary
		FakeLlmClients fakeLlmClients() {
			return new FakeLlmClients();
		}

		// Hibernate가 만든 SQL을 센다 (조회 수·읽은 칸 회귀 테스트). 공용 설정이라 컨텍스트를 따로 띄우지 않는다
		@Bean
		SqlCounter sqlCounter() {
			return new SqlCounter();
		}

		@Bean
		HibernatePropertiesCustomizer sqlCounterCustomizer(SqlCounter sqlCounter) {
			return properties -> properties.put(AvailableSettings.STATEMENT_INSPECTOR, sqlCounter);
		}
	}
}
