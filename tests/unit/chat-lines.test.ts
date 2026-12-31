import { describe, expect, it } from 'vitest'
import {
  CHAT_LINES,
  getGreetingScene,
  pickLine,
  renderLine,
  type ChatScene,
} from '../../src/renderer/src/modules/chat/lines'

describe('renderLine', () => {
  it('替换已提供的变量', () => {
    expect(renderLine('早上好呀，{owner}～', { owner: '主人' })).toBe('早上好呀，主人～')
    expect(renderLine('换上{name}啦', { name: '女仆' })).toBe('换上女仆啦')
  })

  it('变量缺失时保持占位符原样', () => {
    expect(renderLine('你好，{owner}')).toBe('你好，{owner}')
  })

  it('同一条模板可包含多个变量', () => {
    expect(renderLine('{a}+{b}={c}', { a: '1', b: '2', c: '3' })).toBe('1+2=3')
  })
})

describe('pickLine', () => {
  it('总是返回对应场景台词库中的一句', () => {
    const scenes = Object.keys(CHAT_LINES) as ChatScene[]
    for (const scene of scenes) {
      const line = pickLine(scene)
      expect(CHAT_LINES[scene]).toContain(line)
    }
  })

  it('随机数取 0 与接近 1 时都落在有效范围', () => {
    expect(pickLine('click', () => 0)).toBe(CHAT_LINES.click[0])
    const last = CHAT_LINES.click[CHAT_LINES.click.length - 1]
    expect(pickLine('click', () => 0.999)).toBe(last)
  })
})

describe('getGreetingScene', () => {
  it('按小时返回对应问候场景', () => {
    expect(getGreetingScene(4)).toBe('greeting:late-night')
    expect(getGreetingScene(5)).toBe('greeting:morning')
    expect(getGreetingScene(10)).toBe('greeting:morning')
    expect(getGreetingScene(11)).toBe('greeting:noon')
    expect(getGreetingScene(14)).toBe('greeting:afternoon')
    expect(getGreetingScene(18)).toBe('greeting:evening')
    expect(getGreetingScene(23)).toBe('greeting:late-night')
  })
})
