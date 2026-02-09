'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'

// 游戏配置
const GRID_SIZE = 20
const CANVAS_SIZE = 400
const CELL_SIZE = CANVAS_SIZE / GRID_SIZE
const INITIAL_SPEED = 200
const WORDS_TO_COLLECT = 8
const MAX_VISIBLE_WORDS = 10

// 位置类型
interface Position {
  x: number
  y: number
}

// 单词类型
interface Word {
  word: string
  position: Position
  type: 'normal' | 'magic' | 'special' | 'custom'
  id: number
  isAppearing?: boolean  // 是否正在出现动画中
  animationDelay?: number  // 动画延迟时间
}

// 游戏阶段
type GamePhase = 'theme-selection' | 'playing' | 'poetry-creation' | 'art-gallery'

// 主题类型
interface Theme {
  id: string
  name: string
  description: string
  colors: {
    primary: string
    secondary: string
    accent: string
  }
  wordSets: string[]
}

// 主题定义
const themes: Theme[] = [
  {
    id: 'fairy-tale',
    name: '童话世界',
    description: '公主、王子、魔法森林和奇幻冒险',
    colors: {
      primary: '#ec4899',
      secondary: '#a855f7',
      accent: '#fbbf24'
    },
    wordSets: ['公主', '王子', '城堡', '魔法', '森林', '仙境', '仙女', '龙', '水晶', '城堡', '花园', '梦想']
  },
  {
    id: 'nature',
    name: '自然之美',
    description: '感受大自然的宁静与美丽',
    colors: {
      primary: '#10b981',
      secondary: '#34d399',
      accent: '#f59e0b'
    },
    wordSets: ['阳光', '微风', '花朵', '大海', '山脉', '森林', '星星', '月光', '露水', '云朵', '彩虹', '清晨']
  },
  {
    id: 'scifi',
    name: '科幻未来',
    description: '探索宇宙、科技与未来世界',
    colors: {
      primary: '#3b82f6',
      secondary: '#8b5cf6',
      accent: '#06b6d4'
    },
    wordSets: ['宇宙', '星际', '科技', '未来', '机器人', '飞船', '星云', '量子', '时空', '银河', '能量', '信号']
  },
  {
    id: 'seasons',
    name: '四季流转',
    description: '春夏秋冬的诗意变化',
    colors: {
      primary: '#f59e0b',
      secondary: '#10b981',
      accent: '#ef4444'
    },
    wordSets: ['春雨', '夏日', '秋风', '冬雪', '落叶', '花开', '蝉鸣', '霜冻', '嫩芽', '收获', '雪人', '暖阳']
  }
]

// 主题样式映射
const themeStyles: Record<string, string> = {
  'fairy-tale': '奇幻童话风格',
  'nature': '自然清新风格',
  'scifi': '未来科技风格',
  'seasons': '四季诗意风格'
}

export default function AICreativeSnakeGame() {
  // 游戏状态
  const [gamePhase, setGamePhase] = useState<GamePhase>('theme-selection')
  const [selectedTheme, setSelectedTheme] = useState<Theme | null>(null)
  const [snake, setSnake] = useState<Position[]>([{ x: 10, y: 10 }])
  const [currentWords, setCurrentWords] = useState<Word[]>([])
  const [direction, setDirection] = useState<'right' | 'left' | 'up' | 'down'>('right')
  const [gameStatus, setGameStatus] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [collectedWords, setCollectedWords] = useState<string[]>([])
  const [score, setScore] = useState(0)
  const [poem, setPoem] = useState<string>('')
  const [artwork, setArtwork] = useState<string>('')
  const [isGeneratingArtwork, setIsGeneratingArtwork] = useState(false)
  const [gallery, setGallery] = useState<Array<{ poem: string; artwork: string; theme: string }>>([])
  const [wordArtworks, setWordArtworks] = useState<Record<string, string>>({})
  const [customWords, setCustomWords] = useState<string[]>(['梦想', '星辰', '未来', '诗歌', '创造'])
  const [showWordInput, setShowWordInput] = useState(false)
  const [newWordInput, setNewWordInput] = useState('')

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameLoopRef = useRef<number | null>(null)
  const directionRef = useRef<'right' | 'left' | 'up' | 'down'>('right')
  const wordIdRef = useRef(0)
  const currentWordsRef = useRef<Word[]>([])
  const gamePhaseRef = useRef<GamePhase>('theme-selection')
  const generateWordRef = useRef<((themeParam?: Theme) => Word) | null>(null)
  const generatePoemRef = useRef<((words: string[]) => Promise<void>) | null>(null)

  // 碰撞检测
  const checkCollision = useCallback((head: Position, snake: Position[]): boolean => {
    return snake.some((segment, index) => index !== 0 && segment.x === head.x && segment.y === head.y)
  }, [])

  // 生成新单词（可选接受主题参数）
  const generateWord = useCallback((themeParam?: Theme): Word => {
    const theme = themeParam || selectedTheme || themes[1]
    const wordList = theme.wordSets
    const word = wordList[Math.floor(Math.random() * wordList.length)]

    // 确保单词位置不在蛇身上
    let position: Position
    let validPosition = false
    let attempts = 0

    while (!validPosition && attempts < 100) {
      position = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      }
      validPosition = !currentWordsRef.current.some(seg => seg.x === position!.x && seg.y === position!.y)
      attempts++
    }

    if (!position || !validPosition) {
      position = { x: 15, y: 15 }
    }

    // 确定单词类型
    const random = Math.random()
    let type: 'normal' | 'magic' | 'special' = 'normal'
    if (random < 0.05) type = 'special'
    else if (random < 0.15) type = 'magic'

    wordIdRef.current++

    return {
      word,
      position,
      type,
      id: wordIdRef.current
    }
  }, [selectedTheme])

  // 生成多个单词（可选接受主题参数）
  const generateMultipleWords = useCallback((themeParam?: Theme): Word[] => {
    const count = MAX_VISIBLE_WORDS
    const newWords: Word[] = []

    for (let i = 0; i < count; i++) {
      const word = generateWord(themeParam)
      // 添加动画延迟，逐个出现（每个词间隔2秒）
      word.isAppearing = false
      word.animationDelay = i * 2000  // 每个词间隔2秒
      newWords.push(word)
    }

    return newWords
  }, [generateWord])

  // 生成单词艺术图标
  const generateWordArtwork = async (word: string) => {
    if (wordArtworks[word]) return wordArtworks[word]

    try {
      const response = await fetch('/api/snake/word-artwork', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word, themeId: selectedTheme?.id })
      })

      const data = await response.json()
      if (data.artwork) {
        setWordArtworks(prev => ({ ...prev, [word]: data.artwork }))
      }
    } catch (error) {
      console.error('Failed to generate word artwork:', error)
    }
  }

  // 生成诗歌
  const generatePoem = useCallback(async (words: string[]) => {
    try {
      console.log('Generating poem with words:', words)
      
      const response = await fetch('/api/snake/poem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          words,
          themeId: selectedTheme?.id || 'nature'
        })
      })

      console.log('Poem API response status:', response.status)

      if (!response.ok) {
        const errorText = await response.text()
        console.error('Poem API error:', errorText)
        throw new Error(`API returned ${response.status}: ${errorText}`)
      }

      const data = await response.json()
      console.log('Poem data:', data)
      
      if (data.poem) {
        setPoem(data.poem)
        setGamePhase('poetry-creation')
      } else if (data.error) {
        throw new Error(data.error)
      } else {
        throw new Error('No poem data returned')
      }
    } catch (error) {
      console.error('Failed to generate poem:', error)
      // 设置默认诗歌，让用户继续
      const defaultPoem = `收集的单词：${words.join('、')}\n\n诗意流淌\n时光飞逝\n创意无限`
      setPoem(defaultPoem)
      setGamePhase('poetry-creation')
      alert(`生成诗歌时遇到问题：${error instanceof Error ? error.message : '未知错误'}\n已使用默认诗歌`)
    }
  }, [selectedTheme])

  // 生成艺术作品
  const generateArtwork = useCallback(async () => {
    setIsGeneratingArtwork(true)
    try {
      console.log('Generating artwork with words:', collectedWords, 'and theme:', selectedTheme?.id)
      
      const response = await fetch('/api/snake/artwork', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          words: collectedWords,
          themeId: selectedTheme?.id || 'nature'
        })
      })

      console.log('Response status:', response.status)
      
      if (!response.ok) {
        const errorText = await response.text()
        console.error('Artwork API error:', errorText)
        throw new Error(`API returned ${response.status}: ${errorText}`)
      }

      const data = await response.json()
      console.log('Response data:', data)
      
      if (data.artwork) {
        setArtwork(data.artwork)
        setGamePhase('art-gallery')
      } else if (data.error) {
        throw new Error(data.error)
      } else {
        throw new Error('No artwork data returned')
      }
    } catch (error) {
      console.error('Failed to generate artwork:', error)
      alert(`生成艺术作品失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setIsGeneratingArtwork(false)
    }
  }, [collectedWords, selectedTheme])

  // 重新混合诗歌
  const remixPoem = useCallback(() => {
    if (!selectedTheme) return

    setGamePhase('playing')
    setPoem('')
    setArtwork('')
    setCollectedWords([])
    setScore(0)
    setSnake([{ x: 10, y: 10 }])
    
    // 生成新的单词
    const newWords: Word[] = []
    for (let i = 0; i < MAX_VISIBLE_WORDS; i++) {
      const wordList = selectedTheme.wordSets
      const word = wordList[Math.floor(Math.random() * wordList.length)]
      
      let position: Position
      let validPosition = false
      let attempts = 0

      while (!validPosition && attempts < 100) {
        position = {
          x: Math.floor(Math.random() * GRID_SIZE),
          y: Math.floor(Math.random() * GRID_SIZE)
        }
        
        // 检查是否与蛇身冲突
        const conflictsWithSnake = position!.x === 10 && position!.y === 10
        
        // 检查是否与其他单词冲突
        const conflictsWithWords = newWords.some(w => 
          w.position.x === position!.x && w.position.y === position!.y
        )
        
        validPosition = !conflictsWithSnake && !conflictsWithWords
        attempts++
      }

      if (!position || !validPosition) {
        position = { x: 15 + i, y: 15 }
      }

      const random = Math.random()
      let type: 'normal' | 'magic' | 'special' = 'normal'
      if (random < 0.05) type = 'special'
      else if (random < 0.15) type = 'magic'

      wordIdRef.current++

      newWords.push({
        word,
        position: position!,
        type,
        id: wordIdRef.current
      })
    }

    setCurrentWords(newWords)
    setGameStatus('playing')
    directionRef.current = 'right'
    setDirection('right')
  }, [selectedTheme])

  // 保存到画廊
  const saveToGallery = () => {
    setGallery(prev => [...prev, {
      poem,
      artwork,
      theme: selectedTheme?.name || '未知'
    }])
  }

  // 渲染游戏
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // 清空画布 - 浅色背景
    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    // 绘制网格
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.03)'
    ctx.lineWidth = 1
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath()
      ctx.moveTo(i * CELL_SIZE, 0)
      ctx.lineTo(i * CELL_SIZE, CANVAS_SIZE)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i * CELL_SIZE)
      ctx.lineTo(CANVAS_SIZE, i * CELL_SIZE)
      ctx.stroke()
    }

    // 绘制蛇
    snake.forEach((segment, index) => {
      const isHead = index === 0
      const theme = selectedTheme || themes[1]

      ctx.fillStyle = isHead ? theme.colors.primary : theme.colors.secondary
      ctx.fillRect(
        segment.x * CELL_SIZE + 2,
        segment.y * CELL_SIZE + 2,
        CELL_SIZE - 4,
        CELL_SIZE - 4
      )

      // 绘制蛇头眼睛
      if (isHead) {
        const headX = segment.x * CELL_SIZE + CELL_SIZE / 2
        const headY = segment.y * CELL_SIZE + CELL_SIZE / 2
        const eyeOffset = CELL_SIZE / 5
        const eyeSize = CELL_SIZE / 8

        ctx.fillStyle = 'white'
        let eye1X = 0, eye1Y = 0, eye2X = 0, eye2Y = 0

        if (directionRef.current === 'right') {
          eye1X = headX + eyeOffset
          eye1Y = headY - eyeOffset
          eye2X = headX + eyeOffset
          eye2Y = headY + eyeOffset
        } else if (directionRef.current === 'left') {
          eye1X = headX - eyeOffset
          eye1Y = headY - eyeOffset
          eye2X = headX - eyeOffset
          eye2Y = headY + eyeOffset
        } else if (directionRef.current === 'up') {
          eye1X = headX - eyeOffset
          eye1Y = headY - eyeOffset
          eye2X = headX + eyeOffset
          eye2Y = headY - eyeOffset
        } else if (directionRef.current === 'down') {
          eye1X = headX - eyeOffset
          eye1Y = headY + eyeOffset
          eye2X = headX + eyeOffset
          eye2Y = headY + eyeOffset
        }

        ctx.beginPath()
        ctx.arc(eye1X, eye1Y, eyeSize, 0, Math.PI * 2)
        ctx.arc(eye2X, eye2Y, eyeSize, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = 'black'
        ctx.beginPath()
        ctx.arc(eye1X, eye1Y, eyeSize / 2, 0, Math.PI * 2)
        ctx.arc(eye2X, eye2Y, eyeSize / 2, 0, Math.PI * 2)
        ctx.fill()
      }
    })

    // 绘制单词
    currentWords.forEach(wordObj => {
      // 如果单词还在出现动画中，不绘制
      if (!wordObj.isAppearing) return

      const x = wordObj.position.x * CELL_SIZE + CELL_SIZE / 2
      const y = wordObj.position.y * CELL_SIZE + CELL_SIZE / 2

      // 根据类型设置颜色
      let color = '#64748b'
      if (wordObj.type === 'magic') color = '#a855f7'
      else if (wordObj.type === 'special') color = '#fbbf24'
      else if (wordObj.type === 'custom') color = '#ec4899'

      ctx.fillStyle = color
      ctx.font = 'bold 10px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      
      // 添加淡入效果
      ctx.globalAlpha = wordObj.isAppearing ? 1 : 0.5
      
      ctx.fillText(wordObj.word, x, y)
      
      // 重置透明度
      ctx.globalAlpha = 1
    })
  }, [snake, currentWords, direction, gamePhase, selectedTheme])

  // 游戏循环 - 使用 ref 避免依赖项问题
  useEffect(() => {
    if (gameStatus === 'playing' && gamePhase === 'playing') {
      // 使用 ref 存储定时器，避免依赖项变化导致重置
      const intervalId = setInterval(() => {
        // 直接在这里实现移动逻辑，避免使用依赖项
        setSnake(prevSnake => {
          const head = prevSnake[0]
          let newHead: Position

          // 根据方向计算新头部位置
          switch (directionRef.current) {
            case 'up':
              newHead = { x: head.x, y: head.y - 1 }
              break
            case 'down':
              newHead = { x: head.x, y: head.y + 1 }
              break
            case 'left':
              newHead = { x: head.x - 1, y: head.y }
              break
            case 'right':
              newHead = { x: head.x + 1, y: head.y }
              break
            default:
              newHead = { ...head }
          }

          // 边界穿越
          if (newHead.x < 0) newHead.x = GRID_SIZE - 1
          if (newHead.x >= GRID_SIZE) newHead.x = 0
          if (newHead.y < 0) newHead.y = GRID_SIZE - 1
          if (newHead.y >= GRID_SIZE) newHead.y = 0

          // 检查是否撞到自己
          if (prevSnake.some((segment, index) => index !== 0 && segment.x === newHead.x && segment.y === newHead.y)) {
            setGameStatus('idle')
            return prevSnake
          }

          // 获取当前单词
          const words = currentWordsRef.current
          let eatenWordIndex = -1

          for (let i = 0; i < words.length; i++) {
            if (newHead.x === words[i].position.x && newHead.y === words[i].position.y) {
              eatenWordIndex = i
              break
            }
          }

          let newSnake: Position[]
          
          if (eatenWordIndex >= 0) {
            // 吃到单词：蛇增长
            newSnake = [newHead, ...prevSnake]
            
            const eatenWord = words[eatenWordIndex]
            
            // 更新分数
            setScore(prev => prev + (
              eatenWord.type === 'special' ? 30 : 
              eatenWord.type === 'magic' ? 20 : 
              eatenWord.type === 'custom' ? 15 : 10
            ))
            
            // 添加到已收集单词
            setCollectedWords(prev => {
              const updated = [...prev, eatenWord.word]
              // 达到 8 个单词时生成诗歌（不再检查 gamePhaseRef）
              if (updated.length >= WORDS_TO_COLLECT) {
                // 先暂停游戏
                setGameStatus('idle')
                
                setTimeout(() => {
                  if (generatePoemRef.current) {
                    generatePoemRef.current(updated)
                  }
                }, 500)
              }
              return updated
            })
            
            // 生成单词艺术图标
            generateWordArtwork(eatenWord.word)
            
            // 更新单词列表 - 生成新词，避免生成在蛇身上
            words.splice(eatenWordIndex, 1)
            
            // 生成新词的位置，避免与蛇身（包括新蛇头）冲突
            let newWordPosition: Position
            let validPosition = false
            let attempts = 0
            
            while (!validPosition && attempts < 100) {
              newWordPosition = {
                x: Math.floor(Math.random() * GRID_SIZE),
                y: Math.floor(Math.random() * GRID_SIZE)
              }
              
              // 检查是否与蛇身冲突
              const conflictsWithSnake = newSnake.some(seg => 
                seg.x === newWordPosition!.x && seg.y === newWordPosition!.y
              )
              
              // 检查是否与其他单词冲突
              const conflictsWithWords = words.some(w => 
                w.position.x === newWordPosition!.x && w.position.y === newWordPosition!.y
              )
              
              validPosition = !conflictsWithSnake && !conflictsWithWords
              attempts++
            }
            
            if (!validPosition) {
              // 如果找不到合适位置，随机放置
              newWordPosition = { x: Math.floor(Math.random() * GRID_SIZE), y: Math.floor(Math.random() * GRID_SIZE) }
            }
            
            const additionalWord = generateWordRef.current ? generateWordRef.current() : { 
              word: '新词', 
              position: newWordPosition, 
              type: 'normal', 
              id: wordIdRef.current + 1 
            }
            // 覆盖位置为计算出的安全位置
            additionalWord.position = newWordPosition
            // 添加动画属性 - 等待2秒后出现
            additionalWord.isAppearing = false  // 初始不可见
            additionalWord.animationDelay = 2000  // 等待2秒后才显示
            
            words.push(additionalWord)
            setCurrentWords([...words])
          } else {
            // 没吃到：维持长度
            newSnake = [newHead, ...prevSnake]
            newSnake.pop()
          }

          return newSnake
        })
      }, INITIAL_SPEED)

      return () => {
        clearInterval(intervalId)
      }
    }
  }, [gameStatus, gamePhase])

  // 同步 ref 和 state
  useEffect(() => {
    currentWordsRef.current = currentWords
  }, [currentWords])
  
  useEffect(() => {
    gamePhaseRef.current = gamePhase
  }, [gamePhase])
  
  useEffect(() => {
    generateWordRef.current = generateWord
  }, [generateWord])

  useEffect(() => {
    generatePoemRef.current = generatePoem
  }, [generatePoem])

  // 单词出现动画效果
  useEffect(() => {
    if (gamePhase !== 'playing') return

    const wordsToAnimate = currentWords.filter(word => word.isAppearing === false && word.animationDelay !== undefined)

    wordsToAnimate.forEach((word) => {
      const timer = setTimeout(() => {
        setCurrentWords(prev => {
          // 只更新这个特定单词的状态
          return prev.map(w =>
            w.id === word.id ? { ...w, isAppearing: true } : w
          )
        })
      }, word.animationDelay)

      // 不需要返回清理函数，因为每次currentWords变化都会重新运行
    })
  }, [currentWords, gamePhase])

  // 键盘事件监听
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (gamePhase !== 'playing') return

      const newDirection = directionRef.current

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault()
          if (newDirection !== 'down') directionRef.current = 'up'
          break
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault()
          if (newDirection !== 'up') directionRef.current = 'down'
          break
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault()
          if (newDirection !== 'right') directionRef.current = 'left'
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault()
          if (newDirection !== 'left') directionRef.current = 'right'
          break
        case ' ':
          e.preventDefault()
          setGameStatus(gameStatus === 'playing' ? 'paused' : 'playing')
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [gamePhase, gameStatus])

  // 添加自定义单词
  const addCustomWord = () => {
    const word = newWordInput.trim()
    if (word && word.length <= 10 && !customWords.includes(word)) {
      setCustomWords(prev => [...prev, word])
      setNewWordInput('')
    }
  }

  // 从游戏中添加单词
  const addWordToGame = (word: string) => {
    if (gamePhase !== 'playing') return

    // 找到一个安全位置
    let position: Position
    let validPosition = false
    let attempts = 0
    const words = currentWordsRef.current

    while (!validPosition && attempts < 100) {
      position = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      }

      const conflictsWithSnake = position!.x === 10 && position!.y === 10
      const conflictsWithWords = words.some(w => 
        w.position.x === position!.x && w.position.y === position!.y
      )

      validPosition = !conflictsWithSnake && !conflictsWithWords
      attempts++
    }

    if (!validPosition) {
      position = { x: Math.floor(Math.random() * GRID_SIZE), y: Math.floor(Math.random() * GRID_SIZE) }
    }

    wordIdRef.current++

    const newWord: Word = {
      word,
      position: position!,
      type: 'custom',
      id: wordIdRef.current,
      isAppearing: false,
      animationDelay: 0
    }

    setCurrentWords(prev => [...prev, newWord])
    // 生成单词艺术图标
    generateWordArtwork(word)
  }

  // 删除自定义单词
  const removeCustomWord = (index: number) => {
    setCustomWords(prev => prev.filter((_, i) => i !== index))
  }

  // 选择主题并开始游戏
  const selectTheme = (theme: Theme) => {
    console.log('selectTheme called with theme:', theme.name)
    setSelectedTheme(theme)
    setGamePhase('playing')
    setSnake([{ x: 10, y: 10 }])
    const words = generateMultipleWords(theme)
    console.log('Generated words:', words)
    setCurrentWords(words)
    setCollectedWords([])
    setScore(0)
    directionRef.current = 'right'
    setDirection('right')
    setGameStatus('playing')
    console.log('Game status set to playing')
  }

  // 重新开始
  const restartGame = () => {
    setGamePhase('theme-selection')
    setSelectedTheme(null)
    setSnake([{ x: 10, y: 10 }])
    setCurrentWords([])
    setCollectedWords([])
    setScore(0)
    setPoem('')
    setArtwork('')
  }

  // 主题选择界面
  if (gamePhase === 'theme-selection') {
    return (
      <main className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex flex-col items-center justify-center p-4">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-emerald-800 mb-2">AI 创意贪吃蛇</h1>
          <p className="text-slate-600">选择一个主题，开始你的创作之旅</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl">
          {themes.map((theme) => (
            <div
              key={theme.id}
              className="bg-white rounded-xl shadow-lg p-6 cursor-pointer hover:shadow-xl hover:scale-105 transition-all duration-300 border-2 border-transparent hover:border-emerald-300"
              style={{
                borderTop: `4px solid ${theme.colors.primary}`
              }}
            >
              <div className="text-center mb-4">
                <div
                  className="w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center text-white text-2xl font-bold"
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  {theme.name[0]}
                </div>
                <h3 className="text-xl font-bold text-slate-800">{theme.name}</h3>
              </div>
              <p className="text-slate-600 text-sm mb-4 text-center">{theme.description}</p>
              <button
                onClick={() => selectTheme(theme)}
                className="w-full py-2 text-white rounded-lg font-semibold hover:opacity-90 transition-opacity"
                style={{ backgroundColor: theme.colors.primary }}
              >
                开始创作
              </button>
            </div>
          ))}
        </div>
      </main>
    )
  }

  // 诗歌创作界面
  if (gamePhase === 'poetry-creation') {
    return (
      <main className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 flex flex-col items-center justify-center p-4">
        <div className="max-w-2xl w-full">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-purple-800 mb-2">🎭 AI 诗歌创作</h2>
            <p className="text-slate-600">根据你收集的单词，AI 创作了一首诗</p>
          </div>

          <div className="bg-white rounded-xl shadow-xl p-8 mb-6">
            <div className="text-lg leading-relaxed text-slate-700 whitespace-pre-line">
              {poem}
            </div>
          </div>

          <div className="flex gap-4 justify-center flex-wrap">
            <button
              onClick={generateArtwork}
              disabled={isGeneratingArtwork}
              className="px-8 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingArtwork ? (
                <span className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  正在生成...
                </span>
              ) : (
                '🎨 生成艺术作品'
              )}
            </button>
            <button
              onClick={remixPoem}
              disabled={isGeneratingArtwork}
              className="px-8 py-3 bg-slate-600 text-white rounded-lg font-semibold hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              🔄 重新混合
            </button>
          </div>
        </div>
      </main>
    )
  }

  // 艺术画廊界面
  if (gamePhase === 'art-gallery') {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 flex flex-col items-center justify-center p-4">
        <div className="max-w-4xl w-full">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-blue-800 mb-2">🖼️ 艺术画廊</h2>
            <p className="text-slate-600">你的诗意创作</p>
          </div>

          <div className="bg-white rounded-xl shadow-xl p-6 mb-6">
            {artwork && (
              <img
                src={artwork}
                alt="AI Generated Artwork"
                className="w-full rounded-lg shadow-lg mb-4"
              />
            )}
            <div className="text-slate-700 whitespace-pre-line">
              {poem}
            </div>
          </div>

          <div className="flex gap-4 justify-center flex-wrap">
            <button
              onClick={saveToGallery}
              className="px-8 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              ❤️ 保存到画廊
            </button>
            <button
              onClick={remixPoem}
              className="px-8 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors"
            >
              🔄 重新创作
            </button>
            <button
              onClick={restartGame}
              className="px-8 py-3 bg-slate-600 text-white rounded-lg font-semibold hover:bg-slate-700 transition-colors"
            >
              🏠 返回主页
            </button>
          </div>

          {gallery.length > 0 && (
            <div className="mt-8">
              <h3 className="text-2xl font-bold text-slate-800 mb-4">我的收藏</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {gallery.map((item, index) => (
                  <div key={index} className="bg-white rounded-lg shadow p-4">
                    <img
                      src={item.artwork}
                      alt="Artwork"
                      className="w-full h-32 object-cover rounded mb-2"
                    />
                    <p className="text-xs text-slate-600 line-clamp-3">{item.poem}</p>
                    <p className="text-xs text-purple-600 mt-1">{item.theme}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    )
  }

  // 游戏主界面
  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex flex-col items-center justify-center p-4">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-emerald-800 mb-2">
          {selectedTheme?.name || '贪吃蛇'}创作模式
        </h1>
        <p className="text-slate-600">收集单词，创作属于你的诗意</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* 游戏区域 */}
        <div className="relative">
          {/* 分数和进度显示 */}
          <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur px-4 py-2 rounded-lg shadow">
            <p className="text-sm font-semibold text-emerald-600">得分: {score}</p>
          </div>

          <div className="absolute top-4 right-4 z-10 bg-white/90 backdrop-blur px-4 py-2 rounded-lg shadow">
            <p className="text-sm font-semibold text-purple-600">
              收集: {collectedWords.length}/{WORDS_TO_COLLECT}
            </p>
          </div>

          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            className="rounded-xl shadow-2xl border-2 border-slate-200 bg-white"
            style={{ maxWidth: '100%', height: 'auto' }}
          />

          {/* 暂停界面 */}
          {gameStatus === 'paused' && (
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center rounded-lg">
              <div className="text-center space-y-4">
                <h2 className="text-2xl font-bold text-white mb-2">游戏暂停</h2>
                <button
                  onClick={() => setGameStatus('playing')}
                  className="px-6 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors"
                >
                  继续游戏
                </button>
              </div>
            </div>
          )}

          {/* 游戏结束提示 */}
          {gameStatus === 'idle' && gamePhase === 'playing' && snake.length > 1 && (
            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center rounded-lg">
              <div className="text-center space-y-4">
                <h2 className="text-2xl font-bold text-white mb-2">碰到自己了！</h2>
                <p className="text-white mb-4">已收集 {collectedWords.length} 个单词</p>
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={() => {
                      setSnake([{ x: 10, y: 10 }])
                      setGameStatus('playing')
                    }}
                    className="px-6 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors"
                  >
                    继续收集
                  </button>
                  <button
                    onClick={() => {
                      setGamePhase('theme-selection')
                      setSelectedTheme(null)
                    }}
                    className="px-6 py-3 bg-slate-600 text-white rounded-lg font-semibold hover:bg-slate-700 transition-colors"
                  >
                    返回主页
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 信息面板 */}
        <div className="w-full lg:w-80 space-y-4">
          {/* 已收集单词 */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <h3 className="font-bold text-slate-800 mb-3">📝 已收集单词</h3>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
              {collectedWords.map((word, index) => (
                <div key={index} className="flex items-center gap-2">
                  {wordArtworks[word] ? (
                    <img
                      src={wordArtworks[word]}
                      alt={word}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-xs">
                      🎨
                    </span>
                  )}
                  <span className="text-sm text-slate-700">{word}</span>
                </div>
              ))}
              {collectedWords.length === 0 && (
                <p className="text-sm text-slate-500">开始游戏收集单词...</p>
              )}
            </div>
          </div>

          {/* 自定义单词面板 */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <h3 className="font-bold text-slate-800 mb-3">✨ 自定义单词</h3>
            
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newWordInput}
                  onChange={(e) => setNewWordInput(e.target.value)}
                  placeholder="输入你的单词..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  maxLength={10}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      addCustomWord()
                    }
                  }}
                />
                <button
                  onClick={addCustomWord}
                  disabled={!newWordInput.trim()}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  添加
                </button>
              </div>

              <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                {customWords.map((word, index) => (
                  <div
                    key={index}
                    className="relative group"
                  >
                    <button
                      onClick={() => addWordToGame(word)}
                      className="px-3 py-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-full text-sm font-medium hover:from-emerald-600 hover:to-teal-600 transition-all"
                    >
                      {word}
                    </button>
                    <button
                      onClick={() => removeCustomWord(index)}
                      className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                      title="删除"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {customWords.length === 0 && (
                  <p className="text-xs text-slate-500">暂无自定义单词</p>
                )}
              </div>

              <div className="text-xs text-slate-500">
                提示: 点击单词可将它添加到游戏中
              </div>
            </div>
          </div>

          {/* 单词类型说明 */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <h3 className="font-bold text-slate-800 mb-3">💡 单词类型</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-slate-500 rounded"></div>
                <span>普通单词 (+10分)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-purple-500 rounded"></div>
                <span>魔法单词 (+20分)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                <span>特殊单词 (+30分)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-pink-500 rounded"></div>
                <span>自定义单词 (+15分)</span>
              </div>
            </div>
          </div>

          {/* 操作说明 */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <h3 className="font-bold text-slate-800 mb-3">🎮 操作说明</h3>
            <div className="space-y-2 text-sm text-slate-600">
              <p>• 方向键/WASD: 移动</p>
              <p>• 空格键: 暂停</p>
              <p>• 收集 {WORDS_TO_COLLECT} 个单词生成诗歌</p>
            </div>
          </div>
        </div>
      </div>

      {/* 移动端控制按钮 */}
      <div className="mt-6 md:hidden">
        <div className="grid grid-cols-3 gap-2 w-48">
          <div></div>
          <button
            onClick={() => {
              if (directionRef.current !== 'down') directionRef.current = 'up'
            }}
            className="bg-emerald-600 text-white p-4 rounded-lg font-bold"
          >
            ↑
          </button>
          <div></div>
          <button
            onClick={() => {
              if (directionRef.current !== 'right') directionRef.current = 'left'
            }}
            className="bg-emerald-600 text-white p-4 rounded-lg font-bold"
          >
            ←
          </button>
          <button
            onClick={() => {
              setGameStatus(gameStatus === 'playing' ? 'paused' : 'playing')
            }}
            className="bg-slate-600 text-white p-4 rounded-lg font-bold"
          >
            {gameStatus === 'playing' ? '⏸' : '▶'}
          </button>
          <button
            onClick={() => {
              if (directionRef.current !== 'left') directionRef.current = 'right'
            }}
            className="bg-emerald-600 text-white p-4 rounded-lg font-bold"
          >
            →
          </button>
          <div></div>
          <button
            onClick={() => {
              if (directionRef.current !== 'up') directionRef.current = 'down'
            }}
            className="bg-emerald-600 text-white p-4 rounded-lg font-bold"
          >
            ↓
          </button>
          <div></div>
        </div>
      </div>

      <footer className="mt-auto py-4 text-slate-500 text-sm">
        AI 创意贪吃蛇 - 用单词创作诗意
      </footer>
    </main>
  )
}
