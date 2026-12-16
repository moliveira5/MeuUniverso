import type { ReactNode } from 'react'
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'

interface Item {
  id: string
  label: string
}

interface Props<T extends Item> {
  items: T[]
  onChange(items: T[]): void
  children(item: T): ReactNode
}

const instructions = {
  draggable:
    'Para mover, pressione espaço ou Enter, use as setas para cima e para baixo e pressione espaço de novo para soltar. Esc cancela.',
}

/** Lista reordenável por mouse, toque ou teclado. */
export function SortableList<T extends Item>({ items, onChange, children }: Props<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const label = (id: string | number) => items.find((i) => i.id === id)?.label ?? ''
  const place = (id: string | number) => items.findIndex((i) => i.id === id) + 1

  function finish({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    onChange(arrayMove(items, place(active.id) - 1, place(over.id) - 1))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={finish}
      accessibility={{
        screenReaderInstructions: instructions,
        announcements: {
          onDragStart: ({ active }) => `${label(active.id)} selecionado.`,
          onDragOver: ({ active, over }) =>
            over ? `${label(active.id)} na posição ${place(over.id)} de ${items.length}.` : undefined,
          onDragEnd: ({ active }) => `${label(active.id)} solto.`,
          onDragCancel: ({ active }) => `Movimento de ${label(active.id)} cancelado.`,
        },
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul className="ordenavel">
          {items.map((item) => (
            <Row key={item.id} item={item}>
              {children(item)}
            </Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function Row({ item, children }: { item: Item; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  return (
    <li
      ref={setNodeRef}
      className={isDragging ? 'arrastando' : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type="button"
        className="alca"
        {...attributes}
        {...listeners}
        aria-roledescription="item reordenável"
        aria-label={`Mover ${item.label}`}
      >
        <GripVertical size={18} />
      </button>
      {children}
    </li>
  )
}
