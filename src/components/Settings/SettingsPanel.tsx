import { useState, useEffect, useCallback } from 'react'
import { useSettingsStore } from '../../stores/settings-store'
import {
  IconGear, IconBrush, IconGlobe, IconLock, IconVolume, IconBookOpen,
} from '../Icons'
import type { AIProviderType, ThemeId } from '../../types'

const THEMES: { id: ThemeId; name: string; artist: string; preview: string; desc: string }[] = [
  { id: 'prairie', name: '原野深夜', artist: 'Prairie Night', preview: '#0a0e0c', desc: '墨绿暗褐 · 黄石草原的月色' },
  { id: 'monet', name: '睡莲', artist: 'Monet', preview: '#0e0f18', desc: '淡蓝紫 · 印象派水面微光' },
  { id: 'matisse', name: '舞蹈', artist: 'Matisse', preview: '#120c0a', desc: '暖赭红 · 野兽派大胆色彩' },
  { id: 'vermeer', name: '烛光', artist: 'Vermeer', preview: '#0a0c12', desc: '深蓝金 · 荷兰黄金时代光影' },
  { id: 'wyeth', name: '克里斯蒂娜的世界', artist: 'Wyeth', preview: '#0e0d0b', desc: '灰褐枯草 · 美国乡土写实' },
  { id: 'dawn', name: '晨曦', artist: 'Dawn', preview: '#f5f0e8', desc: '暖白淡金 · 清晨柔雾（浅色）' },
]

const ACCENT_MAP: Record<ThemeId, string> = {
  prairie: '#c4a35a',
  monet: '#8fa4c8',
  matisse: '#d4734a',
  vermeer: '#d4a84a',
  wyeth: '#b8a080',
  dawn: '#8a6a3a',
}

export function SettingsPanel() {
  const { settings, updateSettings, updateAIProvider } = useSettingsStore()
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle')
  const [testError, setTestError] = useState<string | null>(null)
  const [hasEnvKey, setHasEnvKey] = useState<boolean | null>(null)

  useEffect(() => {
    window.api.ai.hasEnvKey().then(setHasEnvKey).catch(() => setHasEnvKey(false))
  }, [])

  const testConnection = useCallback(async () => {
    setTestStatus('testing')
    setTestError(null)
    try {
      const result = await window.api.ai.testConnection(settings.aiProvider)
      if (result.ok) {
        setTestStatus('ok')
      } else {
        setTestStatus('error')
        setTestError(result.error || 'Unknown error')
      }
    } catch (err: any) {
      setTestStatus('error')
      setTestError(err.message || 'Connection failed')
    }
  }, [settings.aiProvider])

  const needsKey = settings.aiProvider.type === 'openai'
    || settings.aiProvider.type === 'anthropic'
    || settings.aiProvider.type === 'custom'

  return (
    <div className="max-w-2xl mx-auto px-12 py-8 space-y-6">
      <div className="mb-2">
        <h2 className="text-xl font-bold text-text-primary" style={{ fontFamily: 'var(--font-writing)' }}>
          设置
        </h2>
        <p className="text-xs text-text-muted/50 italic mt-1">调整你的树洞</p>
      </div>

      {/* ── Theme ── */}
      <Section icon={<IconBrush size={15} />} title="画风主题" subtitle="选择你的视觉氛围">
        <div className="grid grid-cols-3 gap-2.5">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => updateSettings({ theme: t.id })}
              className={`relative p-3 rounded-xl text-left transition-all cursor-pointer border
                ${settings.theme === t.id
                  ? 'border-accent/40 ring-1 ring-accent/20'
                  : 'border-border/30 hover:border-border/60'}`}
              style={{ background: t.preview }}
            >
              <div
                className="w-full h-1 rounded-full mb-2.5"
                style={{ background: ACCENT_MAP[t.id] }}
              />
              <p className="text-[11px] font-medium"
                style={{ color: t.id === 'dawn' ? '#2a2520' : '#e2ddd5' }}>
                {t.name}
              </p>
              <p className="text-[9px] mt-0.5"
                style={{ color: t.id === 'dawn' ? '#5a5550' : '#9a9488', fontStyle: 'italic' }}>
                {t.artist}
              </p>
              {settings.theme === t.id && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: ACCENT_MAP[t.id] }} />
              )}
            </button>
          ))}
        </div>
      </Section>

      {/* ── AI Model ── */}
      <Section icon={<IconGear size={15} />} title="AI 模型卡槽" subtitle="配置你的 AI 引擎">
        <div className="space-y-4">
          <div>
            <Label>模型供应商</Label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { type: 'ollama', label: 'Ollama', sub: '本地' },
                { type: 'lm-studio', label: 'LM Studio', sub: '本地' },
                { type: 'openai', label: 'OpenAI', sub: '云端' },
                { type: 'anthropic', label: 'Claude', sub: '云端' },
                { type: 'custom', label: '自定义', sub: '兼容端点' },
              ] as const).map((p) => (
                <button
                  key={p.type}
                  onClick={() => updateAIProvider({ type: p.type })}
                  className={`px-3 py-2 rounded-lg text-xs transition-all cursor-pointer border
                    ${settings.aiProvider.type === p.type
                      ? 'border-accent/30 bg-tree/20 text-accent'
                      : 'border-border/30 text-text-secondary hover:border-border/60'}`}
                >
                  <div className="font-medium">{p.label}</div>
                  <div className="text-[10px] text-text-muted/50 mt-0.5">{p.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>API 地址</Label>
              <Input
                value={settings.aiProvider.baseUrl ?? ''}
                onChange={(v) => updateAIProvider({ baseUrl: v })}
                placeholder={
                  settings.aiProvider.type === 'ollama' ? 'http://localhost:11434'
                  : settings.aiProvider.type === 'lm-studio' ? 'http://localhost:1234'
                  : 'https://api.openai.com/v1'
                }
              />
            </div>
            <div>
              <Label>模型名称</Label>
              <Input
                value={settings.aiProvider.model ?? ''}
                onChange={(v) => updateAIProvider({ model: v })}
                placeholder={settings.aiProvider.type === 'ollama' ? 'qwen2.5:7b' : 'gpt-5.4'}
              />
            </div>
          </div>

          {needsKey && (
            <div>
              <Label>API Key</Label>
              <Input
                value={settings.aiProvider.apiKey ?? ''}
                onChange={(v) => updateAIProvider({ apiKey: v })}
                placeholder="sk-..."
                type="password"
              />
              <div className="flex items-center gap-2 mt-1.5">
                {hasEnvKey && !settings.aiProvider.apiKey && (
                  <span className="text-[10px] text-accent/60 italic">
                    .env 中已配置 OPENAI_API_KEY
                  </span>
                )}
                {!hasEnvKey && !settings.aiProvider.apiKey && (
                  <span className="text-[10px] text-text-muted/40 italic">
                    留空则自动使用 .env 文件中的 OPENAI_API_KEY
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={testConnection}
              disabled={testStatus === 'testing'}
              className="px-4 py-1.5 rounded-lg text-[11px] transition-all cursor-pointer border
                         border-border/30 hover:border-accent/30 hover:text-accent text-text-secondary
                         disabled:opacity-40"
            >
              {testStatus === 'testing' ? '连接中...' : '测试 AI 连接'}
            </button>
            {testStatus === 'ok' && (
              <span className="text-[11px] text-green-500">连接成功</span>
            )}
            {testStatus === 'error' && (
              <span className="text-[11px] text-red-400" title={testError ?? ''}>
                连接失败{testError ? `：${testError.slice(0, 50)}` : ''}
              </span>
            )}
          </div>
        </div>
      </Section>

      {/* ── Language ── */}
      <Section icon={<IconGlobe size={15} />} title="语言" subtitle="界面与 AI 对话语言">
        <div className="flex gap-2">
          {([
            { value: 'zh', label: '中文' },
            { value: 'en', label: 'English' },
            { value: 'bilingual', label: '中英混搭' },
          ] as const).map((l) => (
            <button
              key={l.value}
              onClick={() => updateSettings({ language: l.value })}
              className={`flex-1 py-2 rounded-lg text-xs transition-all cursor-pointer border
                ${settings.language === l.value
                  ? 'border-accent/30 bg-tree/20 text-accent'
                  : 'border-border/30 text-text-secondary hover:border-border/60'}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </Section>

      {/* ── Security ── */}
      <Section icon={<IconLock size={15} />} title="安全与隐私" subtitle="你的日记，你的秘密">
        <Toggle
          value={settings.encryptionEnabled}
          onChange={(v) => updateSettings({ encryptionEnabled: v })}
          label="AES-256 日记加密"
          desc="开启后日记内容在磁盘上加密存储"
        />
      </Section>

      {/* ── Sound & Writing ── */}
      <Section icon={<IconVolume size={15} />} title="声音与书写" subtitle="沉浸感微调">
        <div className="space-y-3">
          <Toggle
            value={settings.soundEnabled}
            onChange={(v) => updateSettings({ soundEnabled: v })}
            label="环境音效"
            desc="启用界面交互音效"
          />
          <Toggle
            value={settings.drunkModeEnabled}
            onChange={(v) => updateSettings({ drunkModeEnabled: v })}
            label="午夜模式"
            desc="深夜后文字微微飘动，更放松地书写"
          />
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>字体大小</Label>
              <span className="text-[10px] text-text-muted/50">{settings.fontSize}px</span>
            </div>
            <input
              type="range"
              min={12}
              max={24}
              value={settings.fontSize}
              onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
              className="w-full accent-accent h-1"
            />
          </div>
        </div>
      </Section>

      {/* ── Export ── */}
      <Section icon={<IconBookOpen size={15} />} title="数据" subtitle="导出你的所有记忆">
        <div className="flex gap-3">
          <button
            onClick={() => window.api.export.markdown()}
            className="flex-1 py-2.5 px-4 rounded-lg text-xs text-text-secondary
                       border border-border/30 hover:border-accent/20 hover:text-accent
                       transition-all cursor-pointer"
          >
            导出 Markdown
          </button>
          <button
            onClick={() => window.api.export.json()}
            className="flex-1 py-2.5 px-4 rounded-lg text-xs text-text-secondary
                       border border-border/30 hover:border-accent/20 hover:text-accent
                       transition-all cursor-pointer"
          >
            导出 JSON
          </button>
        </div>
        <p className="text-[10px] text-text-muted/40 mt-2 italic">
          所有数据 100% 存储在本地，绝不上传
        </p>
      </Section>
    </div>
  )
}

function Section({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl p-5 border border-border/30 bg-bg-secondary/50">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-accent/60">{icon}</span>
        <h3 className="text-sm font-semibold text-text-primary" style={{ fontFamily: 'var(--font-writing)' }}>
          {title}
        </h3>
      </div>
      {subtitle && <p className="text-[10px] text-text-muted/40 italic mb-4 ml-[22px]">{subtitle}</p>}
      <div className="ml-[22px]">{children}</div>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-[11px] text-text-muted/60 mb-1.5 block">{children}</label>
}

function Input({
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full py-2 px-3 bg-bg-tertiary/50 text-text-primary rounded-lg text-xs
                 border border-border/30 focus:border-accent/30 outline-none transition-colors"
    />
  )
}

function Toggle({
  value,
  onChange,
  label,
  desc,
}: {
  value: boolean
  onChange: (v: boolean) => void
  label: string
  desc?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex-1">
        <span className="text-xs text-text-secondary">{label}</span>
        {desc && <p className="text-[10px] text-text-muted/40 mt-0.5">{desc}</p>}
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 mt-0.5
                    ${value ? 'bg-accent/80' : 'bg-bg-tertiary'}`}
      >
        <span
          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform shadow-sm
                      ${value ? 'left-[18px]' : 'left-0.5'}`}
        />
      </button>
    </div>
  )
}
