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

    // 主题相关的艺术风格
    const themeStyles = {
      fairytale: 'fairy tale style, magical and dreamy, with castles, princesses, forests, fantasy art',
      nature: 'nature photography style, beautiful landscapes, mountains, rivers, forests, serene and peaceful',
      scifi: 'sci-fi art style, futuristic, cosmic, stars, spaceships, cyberpunk, neon lights',
      seasons: 'beautiful landscape art showing seasonal changes, spring, summer, autumn, winter, traditional Chinese painting style'
    }

    const style = themeStyles[themeId as keyof typeof themeStyles] || 'artistic, creative, beautiful'

    const prompt = `Create a beautiful artistic image for a poem about: ${words.join(', ')}.
Style: ${style}.
The image should be visually stunning, creative, and capture essence of these words together.
Make it look like a professional artwork suitable for poetry illustration.`

    const zai = await ZAI.create()

    const response = await zai.images.generations.create({
      prompt: prompt,
      size: '1024x1024'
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
    console.error('Artwork generation error:', error)
    return NextResponse.json(
      { error: 'Failed to generate artwork' },
      { status: 500 }
    )
  }
}
