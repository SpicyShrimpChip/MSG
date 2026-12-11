import { describe, expect, it } from 'vitest';
import chatgptSample from '../../../public/sample/chatgpt-conversations.json';
import claudeSample from '../../../public/sample/claude-conversations.json';
import { chatGptReader } from './sources/chatgpt';
import { claudeReader } from './sources/claude';

// 체험의 "예시 대화로 해 보기"가 쓰는 파일(public/sample)이 실제 읽기 코드로 읽히는지 지킨다
describe('체험 예시 대화 파일', () => {
  it('ChatGPT 형식 파일은 ChatGPT로 읽히고 대화 4개가 모두 나온다', () => {
    const input = {
      name: 'chatgpt-conversations.json',
      json: chatgptSample,
      text: '',
    };
    expect(chatGptReader.matches(input)).toBe(true);
    const conversations = chatGptReader.read(input).filter(Boolean);
    expect(conversations).toHaveLength(4);
    expect(conversations[0]?.messages[2]?.text).toContain(
      '빨강 빛이랑 초록 빛을 섞으면 갈색이야?',
    );
  });

  it('Claude 형식 파일은 Claude로 읽히고 대화 2개가 모두 나온다', () => {
    const input = {
      name: 'claude-conversations.json',
      json: claudeSample,
      text: '',
    };
    expect(claudeReader.matches(input)).toBe(true);
    expect(claudeReader.read(input).filter(Boolean)).toHaveLength(2);
  });
});
