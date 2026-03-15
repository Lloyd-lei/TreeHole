import OpenAI from 'openai'
import fs from 'fs'
import path from 'path'
import { app } from 'electron'

/**
 * AI Image generation service.
 * Generates mood illustrations from diary content using DALL-E or compatible APIs.
 */

export interface ImageGenResult {
  url?: string
  localPath?: string
  revisedPrompt?: string
}

export class ImageGenService {
  private client: OpenAI
  private imagesDir: string

  constructor(apiKey: string, baseUrl?: string) {
    this.client = new OpenAI({
      apiKey,
      baseURL: baseUrl || undefined,
    })
    this.imagesDir = path.join(app.getPath('userData'), 'images')
    if (!fs.existsSync(this.imagesDir)) {
      fs.mkdirSync(this.imagesDir, { recursive: true })
    }
  }

  async generateMoodArt(diaryContent: string, mood: string): Promise<ImageGenResult> {
    const prompt = this.buildMoodPrompt(diaryContent, mood)

    const response = await this.client.images.generate({
      model: 'dall-e-3',
      prompt,
      n: 1,
      size: '1024x1024',
      quality: 'standard',
      style: 'vivid',
    })

    const imageUrl = response.data?.[0]?.url
    const revisedPrompt = response.data?.[0]?.revised_prompt

    if (imageUrl) {
      const localPath = await this.downloadImage(imageUrl)
      return { url: imageUrl, localPath, revisedPrompt }
    }

    return { revisedPrompt }
  }

  async describeImage(imagePath: string): Promise<string> {
    const imageBuffer = fs.readFileSync(imagePath)
    const base64 = imageBuffer.toString('base64')
    const mimeType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg'

    const response = await this.client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: '请用富有情感和文学性的中文描述这张照片，帮助日记作者将这个瞬间编织成叙事。不要简单描述画面，而是捕捉情绪和氛围。2-3句话即可。',
            },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${base64}` },
            },
          ],
        },
      ],
      max_tokens: 300,
    })

    return response.choices[0]?.message?.content ?? ''
  }

  private buildMoodPrompt(content: string, mood: string): string {
    const snippet = content.slice(0, 200).replace(/\n/g, ' ')
    return `Create an abstract, artistic mood illustration for a personal diary entry. 
The emotional tone is: ${mood}. 
Key themes from the entry: "${snippet}"
Style: Abstract expressionism, dreamlike, minimal palette, evocative. 
No text, no words, no letters in the image. 
The image should feel like a visual echo of the writer's inner world.`
  }

  private async downloadImage(url: string): Promise<string> {
    const response = await fetch(url)
    const buffer = Buffer.from(await response.arrayBuffer())
    const filename = `mood-${Date.now()}.png`
    const localPath = path.join(this.imagesDir, filename)
    fs.writeFileSync(localPath, buffer)
    return localPath
  }
}
