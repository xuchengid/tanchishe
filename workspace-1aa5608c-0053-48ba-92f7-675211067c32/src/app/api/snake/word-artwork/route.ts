import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'

export async function POST(request: NextRequest) {
  try {
    const { word, type, themeId } = await request.json()

    if (!word) {
      return NextResponse.json(
        { error: 'Word is required' },
        { status: 400 }
      )
    }

    // 主题相关的风格
    const themeStyles = {
      fairytale: 'whimsical fairy tale style, magical, dreamy, pastel colors',
      nature: 'watercolor nature style, soft, organic, natural colors',
      scifi: 'futuristic sci-fi style, neon, cyberpunk, glowing',
      seasons: 'traditional Chinese ink painting style, elegant, minimal'
    }

    // 单词类型相关的前缀
    const typePrefix = type === 'magic' ? 'magical, glowing, ethereal, ' :
                      type === 'special' ? 'special, unique, extraordinary, ' :
                      'simple, beautiful, '

    const style = themeStyles[themeId as keyof typeof themeStyles] || 'artistic, beautiful'

    const prompt = `Create a small artistic illustration for word "${word}".
Style: ${typePrefix}${style}.
Make it simple but beautiful, suitable as a small artwork card icon.
The image should capture essence of "${word}" in an artistic way.`

    const zai = await ZAI.create()

    const response = await zai.images.generations.create({
      prompt: prompt,
      size: '512x512'
    })

    // Get base64 image and convert to data URL
    const imageBase64 = response.data?.[0]?.base64

    if (!imageBase64) {
      throw new Error('No image data returned from API')
    }

    // Return as data URL for direct display in browser
    const dataUrl = `data:image/png;base64,${imageBase64}`

    return NextResponse.json({ artwork: dataUrl })
  } catch (error) {
    console.error('Word artwork generation error:', error)
    return NextResponse.json(
      { error: 'Failed to generate word artwork' },
      { status: 500 }
    )
  }
}
