import type { TeaseLevel } from '@shared/types/settings'

/** 台词场景（与本地台词库一一对应） */
export type ChatScene =
  | 'greeting:morning'
  | 'greeting:noon'
  | 'greeting:afternoon'
  | 'greeting:evening'
  | 'greeting:late-night'
  | 'click'
  | 'drag-end'
  | 'chat'
  | 'music'
  | 'costume'
  | 'menu-locked'
  | 'feed:eat'
  | 'feed:drink'
  | 'feed:favorite'
  | 'feed:full'
  | 'feed:tease'
  | 'bongocat:rest'
  | 'mood:angry'
  | 'mood:wronged'
  | 'mood:happy'

/** 本地台词库：场景 -> 台词模板（支持 {owner}、{name} 等变量） */
export const CHAT_LINES: Record<ChatScene, readonly string[]> = {
  'greeting:morning': [
    '早上好呀，{owner}～今天也要元气满满哦！',
    '早安～记得吃早饭，不许空着肚子出门！',
    '新的一天开始啦，小颖陪你一起加油～',
  ],
  'greeting:noon': [
    '中午啦，{owner}记得好好吃饭哦～',
    '午饭时间到！别又随便对付一口呀。',
    '吃饱了才有力气继续搬砖嘛～',
  ],
  'greeting:afternoon': [
    '下午也要加油呀，{owner}～',
    '累了就看看我，休息一下吧～',
    '下午容易犯困，记得喝口水哦。',
  ],
  'greeting:evening': [
    '晚上好，{owner}～今天辛苦啦！',
    '下班啦？快过来歇一歇～',
    '今天过得怎么样呀，想听你说说～',
  ],
  'greeting:late-night': [
    '这么晚还没睡呀…早点休息好不好？',
    '夜深了，{owner}快去睡觉啦～',
    '熬夜会变丑的哦，快点睡！',
  ],
  click: [
    '嗯？叫我干嘛～',
    '嘿嘿，被摸头了呢～',
    '怎么啦怎么啦～',
    '再戳我就要生气啦（才没有）',
    '在的在的，一直陪着你呢。',
  ],
  'drag-end': ['要带我去哪里呀～', '这里风景不错嘛！', '搬新家啦？', '轻点放我下来呀～'],
  chat: [
    '今天也要开开心心的哦～',
    '累了就靠着我休息一下吧。',
    '不管怎样，我都站你这边～',
    '偷偷告诉你，你认真工作的样子还挺帅的。',
    '想喝奶茶了…（暗示）',
  ],
  music: ['这首好好听～一起摇摆！', '戴上耳机，世界都是我们的～', '跟着节奏晃起来～'],
  costume: ['换上{name}啦，好看吗？', '新衣服～转个圈给你看！', '{name}也不错嘛，嘿嘿～'],
  'menu-locked': [
    '这个功能小颖还在学，很快就能用啦～',
    '再等等我嘛，马上就好！',
    '这个还在做呢，先陪我聊聊天吧～',
  ],
  'feed:eat': [
    '哇，是{item}！那我开动啦～',
    '啊呜啊呜…{item}好好吃！',
    '{item}！{owner}最懂我了～',
  ],
  'feed:drink': [
    '咕嘟咕嘟…{item}真好喝～',
    '谢谢{owner}，{item}来一口！',
    '是{item}呀，心情都变好了～',
  ],
  'feed:favorite': [
    '是{item}！这可是我的最爱～谢谢{owner}！',
    '{item}！！你怎么知道我现在就想吃这个～',
    '最爱的{item}到手，今天被治愈了～',
  ],
  'feed:full': [
    '吃不下啦…肚子已经圆滚滚的了～',
    '真的吃不下了，先陪我走走消消食吧～',
    '唔…再吃就要变成球啦！',
  ],
  'feed:tease': [
    '你已经连着喂我这么多次啦，是想把我喂胖吗！',
    '呀，又喂…{item}再好吃也要歇一歇呀～',
    '停停停，小肚子要抗议啦！',
  ],
  'mood:angry': [
    '哼！{owner}这么久都不理我，我真的要生气了！',
    '再不理我，小颖就要闹脾气了哦…',
    '生气中！哄不好的那种（偷偷看你一眼）',
  ],
  'mood:wronged': [
    '有点委屈…{owner}是不是把我忘在角落了？',
    '呜…好久没陪我玩了，抱一下都不行吗？',
    '心情掉下来了…喂我吃点好吃的就原谅你。',
  ],
  'mood:happy': [
    '今天心情超好！{owner}最好了～',
    '和小颖在一起，每天都要开开心心的！',
    '嘿嘿，现在的心情是满满的电量～',
  ],
  'bongocat:rest': [
    '已经专注好久啦，{owner}起来伸个懒腰吧～',
    '盯屏幕太久啦，看看远处休息一下眼睛！',
    '工作了这么久，喝口水活动活动肩膀吧～',
    '敲了这么久的键盘，手也累了吧？歇一会儿嘛～',
  ],
}

/**
 * 把台词模板里的 `{变量}` 替换为实际值；未提供的变量保持原样。
 */
export function renderLine(template: string, vars: Record<string, string> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match)
}

/** 受吐槽强度影响的场景：按强度覆盖默认台词（normal 使用基础台词） */
export const TEASE_OVERRIDE_LINES: Partial<
  Record<'feed:full' | 'feed:tease', Partial<Record<TeaseLevel, readonly string[]>>>
> = {
  'feed:full': {
    gentle: [
      '吃不下啦…不过没关系，先陪我散散步消消食吧～',
      '真的吃饱了，{owner}别担心，我没有不开心哦～',
    ],
    sassy: [
      '吃不下啦！再喂就要变成球了，你负责吗？',
      '饱了饱了…{owner}是想用食物收买我吗？没用的！',
    ],
  },
  'feed:tease': {
    gentle: [
      '已经吃了好多啦，{item}留到下次再吃好不好？',
      '谢谢{owner}，不过慢慢来嘛，我又不会跑掉～',
    ],
    sassy: ['连着喂这么多，是想把我喂胖好没人要吗？', '停！再喂我就要生气给你看了哦（哼）'],
  },
}

/**
 * 从指定场景随机取一句台词。
 *
 * @param random 随机数发生器，便于测试注入
 * @param level 吐槽强度（温和 / 正常 / 毒舌），仅对受影响的场景生效
 */
export function pickLine(
  scene: ChatScene,
  random: () => number = Math.random,
  level: TeaseLevel = 'normal',
): string {
  const override =
    level === 'normal' ? undefined : TEASE_OVERRIDE_LINES[scene as 'feed:full']?.[level]
  const lines = override ?? CHAT_LINES[scene]
  const index = Math.min(lines.length - 1, Math.floor(random() * lines.length))
  return lines[index] ?? ''
}

/** 按本地小时选择问候场景 */
export function getGreetingScene(hour: number): ChatScene {
  if (hour < 5 || hour >= 23) {
    return 'greeting:late-night'
  }
  if (hour < 11) {
    return 'greeting:morning'
  }
  if (hour < 14) {
    return 'greeting:noon'
  }
  if (hour < 18) {
    return 'greeting:afternoon'
  }
  return 'greeting:evening'
}
