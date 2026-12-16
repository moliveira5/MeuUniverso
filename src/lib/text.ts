import type { JSONContent } from '@tiptap/react'

/** Texto puro de um caderno (para busca). Blocos ficam em linhas separadas. */
export function docPlain(node: JSONContent | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.text ?? ''
  const inner = (node.content ?? []).map(docPlain)
  if (node.type === 'doc') return inner.join('\n').trim()
  if (node.type === 'hardBreak') return '\n'
  return inner.join(node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem' || node.type === 'taskItem' ? '' : '\n')
}

function marks(text: string, node: JSONContent) {
  let out = text
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') out = `**${out}**`
    else if (mark.type === 'italic') out = `_${out}_`
    else if (mark.type === 'code') out = `\`${out}\``
    else if (mark.type === 'strike') out = `~~${out}~~`
    else if (mark.type === 'link' && mark.attrs?.href) out = `[${out}](${mark.attrs.href})`
  }
  return out
}

/** Caderno em Markdown, para leitura fora do app. */
export function docMarkdown(node: JSONContent | undefined, indent = ''): string {
  if (!node) return ''
  const kids = (list = node.content ?? []) => list.map((n) => docMarkdown(n, indent)).join('')
  switch (node.type) {
    case 'doc':
      return kids().trim()
    case 'text':
      return marks(node.text ?? '', node)
    case 'hardBreak':
      return '  \n'
    case 'paragraph':
      return `${kids()}\n\n`
    case 'heading':
      return `${'#'.repeat(Math.min(Number(node.attrs?.level ?? 2) + 3, 6))} ${kids()}\n\n`
    case 'blockquote':
      return (
        kids()
          .trim()
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n') + '\n\n'
      )
    case 'codeBlock':
      return `\`\`\`\n${(node.content ?? []).map((n) => n.text ?? '').join('')}\n\`\`\`\n\n`
    case 'horizontalRule':
      return '---\n\n'
    case 'bulletList':
    case 'orderedList':
    case 'taskList': {
      const items = (node.content ?? []).map((item, i) => {
        const bullet =
          node.type === 'orderedList' ? `${i + 1}. ` : node.type === 'taskList' ? `- [${item.attrs?.checked ? 'x' : ' '}] ` : '- '
        const body = (item.content ?? [])
          .map((child) =>
            child.type === 'bulletList' || child.type === 'orderedList' || child.type === 'taskList'
              ? docMarkdown(child, indent + '  ')
              : docMarkdown(child, indent).trim() + '\n',
          )
          .join('')
          .trimEnd()
        return `${indent}${bullet}${body}`
      })
      return `${items.join('\n')}\n${indent ? '' : '\n'}`
    }
    case 'desenho':
      return '_[desenho à mão livre — fica na cópia completa em JSON]_\n\n'
    default:
      return kids()
  }
}

interface MapNode {
  topic?: string
  children?: MapNode[]
}

/** Tópicos de um mapa mental, em ordem. */
export function mapTopics(data: unknown): string[] {
  const out: string[] = []
  const walk = (node?: MapNode) => {
    if (!node) return
    if (node.topic) out.push(node.topic)
    node.children?.forEach(walk)
  }
  walk((data as { nodeData?: MapNode } | undefined)?.nodeData)
  return out
}

/** Mapa mental como lista com recuo, para leitura fora do app. */
export function mapOutline(data: unknown): string {
  const lines: string[] = []
  const walk = (node: MapNode | undefined, depth: number) => {
    if (!node) return
    lines.push(`${'  '.repeat(depth)}- ${node.topic ?? ''}`)
    node.children?.forEach((c) => walk(c, depth + 1))
  }
  walk((data as { nodeData?: MapNode } | undefined)?.nodeData, 0)
  return lines.join('\n')
}
