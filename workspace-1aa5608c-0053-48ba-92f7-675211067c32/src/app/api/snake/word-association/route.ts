import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'

export async function POST(request: NextRequest) {
  try {
    const { word, themeId } = await request.json()

    if (!word) {
      return NextResponse.json(
        { error: 'Word is required' },
        { status: 400 }
      )
    }

    // 主题相关的提示词模板
    const themePrompts = {
      fairytale: '为童话主题的诗歌创作',
      nature: '为自然诗歌创作',
      scifi: '为科幻主题创作',
      seasons: '为四季诗歌创作'
    }

    const prompt = `你是${themePrompts[themeId as keyof typeof themePrompts] || '为诗歌创作'}的AI助手。
请为单词"${word}"提供1-2个诗意联想，这些联想将用于创作一首诗歌。

要求：
1. 联想要富有诗意，符合主题风格
2. 每个联想用2-6个汉字表达
3. 联想可以是抽象概念、意象或场景
4. 不同联想之间用顿号隔开

示例：
- 单词"月亮" → 月光、桂影、团圆
- 单词"森林" → 绿荫、晨雾、生灵

请只返回联想词，不要其他说明。`

    const zai = await ZAI.create()

    const result = await zai.chat.completions.create({
      messages: [
        {
          role: 'assistant',
          content: '你是诗意联想创作助手。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      thinking: { type: 'disabled' }
    })

    const association = result.choices?.[0]?.message?.content?.trim() || ''

    return NextResponse.json({ association })
  } catch (error) {
    console.error('Word association error:', error)
    return NextResponse.json(
      { error: 'Failed to generate word association' },
      { status: 500 }
    )
  }
}
