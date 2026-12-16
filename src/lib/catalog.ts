import {
  Atom, BookOpen, Brain, Briefcase, Calculator, ChartLine, CodeXml, Dumbbell, FileText, FlaskConical,
  Globe, GraduationCap, Languages, Landmark, Leaf, Lightbulb, Link2, Microscope, Music,
  Network, NotebookPen, Orbit, Palette, PenTool, Rocket, Scale, Stethoscope, Target,
  type LucideIcon,
} from 'lucide-react'
import type { ToolId, ToolSetting } from './types'

export interface Tool {
  id: ToolId
  label: string
  icon: LucideIcon
  summary: string
  /** Presente só enquanto a ferramenta não foi construída. */
  stage?: string
}

export const TOOLS: Tool[] = [
  { id: 'plano', label: 'Plano e metas', icon: Target, summary: 'Próximos horários e metas com progresso' },
  { id: 'cadernos', label: 'Cadernos', icon: NotebookPen, summary: 'Anotações organizadas em páginas' },
  { id: 'mapas', label: 'Mapas mentais', icon: Network, summary: 'Ideias conectadas visualmente' },
  { id: 'links', label: 'Links', icon: Link2, summary: 'Sites, vídeos e artigos salvos' },
  { id: 'documentos', label: 'Arquivos', icon: FileText, summary: 'PDFs e arquivos anexados', stage: 'etapa 2' },
]

export const toolById = (id: string | undefined) => TOOLS.find((t) => t.id === id)

/** Remove ferramentas desconhecidas ou repetidas e acrescenta as que faltam. */
export function normalizeTools(value: unknown): ToolSetting[] {
  const result: ToolSetting[] = []
  for (const item of Array.isArray(value) ? value : []) {
    const tool = toolById(item?.id)
    if (tool && !result.some((r) => r.id === tool.id)) {
      result.push({ id: tool.id, visible: item.visible !== false })
    }
  }
  for (const tool of TOOLS) {
    if (!result.some((r) => r.id === tool.id)) result.push({ id: tool.id, visible: true })
  }
  return result
}

export const ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  orbit: { label: 'Órbita', icon: Orbit },
  livro: { label: 'Livro', icon: BookOpen },
  formatura: { label: 'Formatura', icon: GraduationCap },
  idiomas: { label: 'Idiomas', icon: Languages },
  codigo: { label: 'Código', icon: CodeXml },
  calculadora: { label: 'Calculadora', icon: Calculator },
  grafico: { label: 'Gráfico', icon: ChartLine },
  cerebro: { label: 'Cérebro', icon: Brain },
  ideia: { label: 'Ideia', icon: Lightbulb },
  atomo: { label: 'Átomo', icon: Atom },
  quimica: { label: 'Química', icon: FlaskConical },
  microscopio: { label: 'Microscópio', icon: Microscope },
  saude: { label: 'Saúde', icon: Stethoscope },
  natureza: { label: 'Natureza', icon: Leaf },
  mundo: { label: 'Mundo', icon: Globe },
  historia: { label: 'História', icon: Landmark },
  direito: { label: 'Direito', icon: Scale },
  trabalho: { label: 'Trabalho', icon: Briefcase },
  arte: { label: 'Arte', icon: Palette },
  design: { label: 'Design', icon: PenTool },
  musica: { label: 'Música', icon: Music },
  esporte: { label: 'Esporte', icon: Dumbbell },
  foguete: { label: 'Foguete', icon: Rocket },
}

/** Tons claros o bastante para receber um ícone escuro nos dois temas. */
export const COLORS: Record<string, { label: string; value: string }> = {
  ambar: { label: 'Âmbar', value: '#dfb05a' },
  coral: { label: 'Coral', value: '#e28b78' },
  rosa: { label: 'Rosa', value: '#d88db6' },
  lilas: { label: 'Lilás', value: '#a993de' },
  azul: { label: 'Azul', value: '#8097e6' },
  ceu: { label: 'Céu', value: '#69abdc' },
  turquesa: { label: 'Turquesa', value: '#52b5b4' },
  verde: { label: 'Verde', value: '#66b28b' },
  lima: { label: 'Lima', value: '#a6bb66' },
  areia: { label: 'Areia', value: '#c2ab8c' },
}

export const iconOf = (key: string) => (ICONS[key] ?? ICONS.orbit).icon
export const colorOf = (key: string) => (COLORS[key] ?? COLORS.ambar).value
