package com.msg.backend.domain.conversation.application;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * 프론트가 가렸어야 할 개인정보가 글에 그대로 남아 있는지 검사한다. 고치지 않고 찾기만 한다.
 * 규칙은 frontend/wasm/conversation-core/src/mask.rs(브라우저 WASM)와 같다(바꾸면 두 곳을 함께 고친다).
 * 이름·사용자가 넣은 단어는 서버가 원래 단어를 모르므로 검사하지 않는다. 숫자만 붙여 쓴 계좌번호도 앞 글("계좌" 등)을 보고
 * 프론트가 가리는 규칙이라 검사하지 않는다(다른 정보를 가리면 글 길이가 바뀌어 앞 글이 프론트와 달라진다). 대체 표시([이메일] 등)는 통과한다.
 *
 * <p>JS의 \b와 Java의 \b는 한글 옆에서 다르게 동작해서, 단어 경계는 영문·숫자·_ 기준으로 직접 적었다.
 */
@Component
public class PersonalInfoDetector {

	private static final String WORD_START = "(?<![A-Za-z0-9_])";
	private static final String WORD_END = "(?![A-Za-z0-9_])";
	private static final String OCTET = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
	private static final Pattern IPV4 = Pattern.compile("(?<![\\d.])(?:" + OCTET + "\\.){3}" + OCTET + "(?![\\d.])");

	// 규칙 종류. IP만 따로 빼서 검사할 수 있게 이름을 붙인다 (목록 순서에 기대지 않는다)
	private enum Kind {
		SECRET, EMAIL, RRN, CARD, PHONE, ACCOUNT, IP
	}

	private record Rule(Kind kind, Pattern pattern, Predicate<String> validate) {

		Rule(Kind kind, String regex) {
			this(kind, Pattern.compile(regex), matched -> true);
		}
	}

	private static final List<Rule> RULES = List.of(
			// OpenAI·Anthropic 키, GitHub 토큰, AWS 액세스 키, Google API 키, Slack 토큰, JWT, Bearer 토큰
			new Rule(Kind.SECRET, WORD_START + "(?:sk-(?:ant-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{30,}"
					+ "|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[baprs]-[A-Za-z0-9-]{10,}"
					+ "|eyJ[A-Za-z0-9_-]{8,}\\.eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,})" + WORD_END
					+ "|Bearer\\s+[A-Za-z0-9._~+/-]{20,}=*"),
			// 이메일. 프론트와 같은 것을 찾되, 앞부분을 글자 덩어리의 맨 앞에서만 시작하고 되돌아가지 않게(++) 했다.
			// 그냥 쓰면 '@' 없는 긴 영문·숫자 덩어리(코드, 붙여 넣은 키 등)에서 시작 위치마다 끝까지 읽어 시간이 제곱으로 는다
			new Rule(Kind.EMAIL, "(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]++@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}"),
			// 주민등록번호·외국인등록번호(뒤 첫 자리 5~8) (월·일이 맞는 것만)
			new Rule(Kind.RRN, Pattern.compile("(?<!\\d)\\d{6}[-\\s]?[1-8]\\d{6}(?!\\d)"), PersonalInfoDetector::isValidRrn),
			// 카드번호 (Luhn 검사를 통과한 것만)
			new Rule(Kind.CARD, Pattern.compile("(?<!\\d)\\d(?:[ -]?\\d){12,18}(?!\\d)"), PersonalInfoDetector::passesLuhn),
			// 휴대폰(010 등)·지역번호·070, 국가번호 +82 형태
			new Rule(Kind.PHONE, "(?<![\\d-])(?:\\+82[-.\\s]?0?|0)(?:10|1[16789]|2|[3-6][1-5]|70)[-.\\s]?\\d{3,4}[-.\\s]?\\d{4}"
					+ "(?![\\d-])"),
			// 하이픈으로 쓴 은행 계좌번호: 2~6자리로 시작해 3~4덩어리, 숫자 합계 10~14자리(2자리 시작은 12자리 이상, 날짜로 시작하는 것은 뺀다)
			new Rule(Kind.ACCOUNT, Pattern.compile("(?<![\\d-])\\d{2,6}(?:-\\d{1,7}){2,3}(?![\\d-])"),
					PersonalInfoDetector::isAccountShape),
			// IPv4
			new Rule(Kind.IP, IPV4, matched -> true));

	// 학습 글 검사용: IP를 뺀 규칙 (IP는 공인 주소만 따로 본다)
	private static final List<Rule> RULES_EXCEPT_IP = RULES.stream().filter(rule -> rule.kind() != Kind.IP).toList();

	public boolean containsPersonalInfo(String text) {
		return matchesAny(text, RULES);
	}

	/**
	 * 학습 글(퀴즈 답·시험 범위)용 검사. 키·이메일·주민번호·카드·전화번호는 그대로 막고, IPv4는 공인 주소만 막는다.
	 * "192.168.0.0/24 대역을 나눈다"처럼 학습에 흔한 사설·예시 주소(10/8, 172.16/12, 192.168/16, 127/8, 169.254/16,
	 * 문서용 192.0.2/24·198.51.100/24·203.0.113/24, 0.0.0.0, 255.255.255.x 마스크)는 개인을 가리키지 않아 통과한다.
	 * 공인 주소는 집·회사 주소일 수 있어 막는다.
	 */
	public boolean containsPersonalInfoExceptIp(String text) {
		if (matchesAny(text, RULES_EXCEPT_IP)) {
			return true;
		}
		if (text == null || text.isEmpty()) {
			return false;
		}
		Matcher matcher = IPV4.matcher(text);
		while (matcher.find()) {
			if (!isExampleIp(matcher.group())) {
				return true;
			}
		}
		return false;
	}

	/**
	 * 걸린 규칙 이름(secret·email·rrn·card·phone·account·ip, 규칙 순서). 개발 전용 확인 화면(/dev/mask)용이고
	 * 가져오기 판단은 containsPersonalInfo를 쓴다. 찾은 글자는 돌려주지 않는다.
	 */
	public List<String> detectedKinds(String text) {
		if (text == null || text.isEmpty()) {
			return List.of();
		}
		return RULES.stream().filter(rule -> matchesAny(text, List.of(rule)))
				.map(rule -> rule.kind().name().toLowerCase(Locale.ROOT)).toList();
	}

	/**
	 * 찾은 개인정보 한 곳. kind는 사용자에게 보여 줄 종류 이름(예: "주민등록번호"), start·end는 글 안의 위치.
	 * 찾은 글자 자체는 담지 않는다(로그·응답에 남지 않게).
	 */
	public record Finding(String kind, int start, int end) {
	}

	/**
	 * 학습 자료 본문을 외부 AI로 보내기 전에 가릴 곳. containsPersonalInfoExceptIp와 같은 규칙(IP는 공인 주소만)이고,
	 * 규칙 순서대로 먼저 찾은 곳이 겹치는 곳보다 앞선다(브라우저 가리기와 같은 순서). 글 앞에서부터 차례로 돌려준다.
	 */
	public List<Finding> findExceptExampleIp(String text) {
		if (text == null || text.isEmpty()) {
			return List.of();
		}
		List<Finding> found = new ArrayList<>();
		for (Rule rule : RULES) {
			Matcher matcher = rule.pattern().matcher(text);
			while (matcher.find()) {
				String matched = matcher.group();
				boolean personal = rule.kind() == Kind.IP ? !isExampleIp(matched) : rule.validate().test(matched);
				if (personal && found.stream().noneMatch(f -> f.start() < matcher.end() && matcher.start() < f.end())) {
					found.add(new Finding(KIND_LABEL.get(rule.kind()), matcher.start(), matcher.end()));
				}
			}
		}
		found.sort(Comparator.comparingInt(Finding::start));
		return found;
	}

	private static final Map<Kind, String> KIND_LABEL = Map.of(Kind.SECRET, "키·토큰", Kind.EMAIL, "이메일",
			Kind.RRN, "주민등록번호", Kind.CARD, "카드번호", Kind.PHONE, "전화번호", Kind.ACCOUNT, "계좌번호", Kind.IP, "IP 주소");

	static boolean isExampleIp(String ip) {
		String[] parts = ip.split("\\.");
		int a = Integer.parseInt(parts[0]);
		int b = Integer.parseInt(parts[1]);
		int c = Integer.parseInt(parts[2]);
		return a == 10 || a == 127 || a == 0 || a == 255
				|| (a == 172 && b >= 16 && b <= 31)
				|| (a == 192 && b == 168)
				|| (a == 169 && b == 254)
				|| (a == 192 && b == 0 && c == 2)
				|| (a == 198 && b == 51 && c == 100)
				|| (a == 203 && b == 0 && c == 113);
	}

	private static boolean matchesAny(String text, List<Rule> rules) {
		if (text == null || text.isEmpty()) {
			return false;
		}
		for (Rule rule : rules) {
			Matcher matcher = rule.pattern().matcher(text);
			while (matcher.find()) {
				if (rule.validate().test(matcher.group())) {
					return true;
				}
			}
		}
		return false;
	}

	// 0과 1로만 된 숫자는 이진수다(이산수학·컴퓨터구조 자료의 "1011101011000"). 주민등록번호·카드번호로 보지 않는다(mask.rs is_binary와 같다)
	static boolean isBinary(String digits) {
		return digits.chars().allMatch(c -> c == '0' || c == '1');
	}

	private static boolean isValidRrn(String matched) {
		String digits = matched.replaceAll("\\D", "");
		if (digits.length() != 13 || isBinary(digits)) {
			return false;
		}
		int month = Integer.parseInt(digits.substring(2, 4));
		int day = Integer.parseInt(digits.substring(4, 6));
		return month >= 1 && month <= 12 && day >= 1 && day <= 31;
	}

	// 프론트 mask.rs의 is_account_shape와 같다
	static boolean isAccountShape(String matched) {
		int digits = matched.replaceAll("\\D", "").length();
		if (digits < 10 || digits > 14) {
			return false;
		}
		String[] groups = matched.split("-");
		// 2자리로 시작하는 것(케이뱅크 2-3-4-4 등)은 12자리 이상만. 02-1234-5678 같은 전화번호를 뺀다
		if (groups[0].length() == 2 && digits < 12) {
			return false;
		}
		boolean startsWithDate = groups.length >= 3
				&& groups[0].length() == 4 && (groups[0].startsWith("19") || groups[0].startsWith("20"))
				&& groups[1].length() == 2 && groups[2].length() == 2
				&& between(Integer.parseInt(groups[1]), 1, 12) && between(Integer.parseInt(groups[2]), 1, 31);
		return !startsWithDate;
	}

	private static boolean between(int value, int min, int max) {
		return value >= min && value <= max;
	}

	private static boolean passesLuhn(String matched) {
		String digits = matched.replaceAll("\\D", "");
		if (digits.length() < 13 || digits.length() > 19 || isBinary(digits)) {
			return false;
		}
		int sum = 0;
		boolean doubled = false;
		for (int i = digits.length() - 1; i >= 0; i--) {
			int n = digits.charAt(i) - '0';
			if (doubled) {
				n *= 2;
				if (n > 9) {
					n -= 9;
				}
			}
			sum += n;
			doubled = !doubled;
		}
		return sum % 10 == 0;
	}
}
