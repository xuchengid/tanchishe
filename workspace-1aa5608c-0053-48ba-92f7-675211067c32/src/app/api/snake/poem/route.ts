import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'

export async function POST(request: NextRequest) {
  try {
    const { words, themeId } = await request.json()

    if (!words || words.length === 0) {
      return NextResponse.json(
        { error: 'Words are required' },
        { status: 400 }
      )
    }

    // 主题相关的提示词模板
    const themeStyles = {
      fairytale: '童话风格，充满魔法与梦幻',
      nature: '自然风格，描绘山川河流与自然之美',
      scifi: '科幻风格，包含时空、宇宙与未来元素',
      seasons: '四季风格，体现春夏秋冬的流转变化'
    }

    const style = themeStyles[themeId as keyof typeof themeStyles] || '诗意风格'

    const prompt = `你是AI诗歌创作助手。请根据用户提供的${words.length}个单词，创作一首${style}的现代诗。

单词列表：${words.join('、')}

创作要求：
1. 诗歌长度：8-12行
2. 每行长度：6-12字，保持节奏感
3. 诗歌要自然地融入所有提供的单词
4. 语言要优美、富有想象力
5. 符合${style}的特点
6. 整体要有意境和情感
7. 不要使用标题

请直接输出诗歌内容，不要有任何其他说明或标记。`

    const zai = await ZAI.create()

    const result = await zai.chat.completions.create({
      messages: [
        {
          role: 'assistant',
          content: '你是AI诗歌创作助手。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      thinking: { type: 'disabled' }
    })

    const poem = result.choices?.[0]?.message?.content?.trim() || ''

    return NextResponse.json({ poem })
  } catch (error) {
    console.error('Poem generation error:', error)
    return NextResponse.json(
      { error: 'Failed to generate poem' },
      { status: 500 }
    )
  }
}
