import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useCreation } from '../hooks/useCreation'
import { SortableSourceCard } from './SortableSourceCard'

export function SourceOrderList() {
  const { sources, moveSource, removeSource } = useCreation()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const position = (id: string | number) => sources.findIndex((source) => source.id === id) + 1
  return (
    <section className="source-order-region" aria-label="팟캐스트 자료 순서">
      <p className="sr-only" id="order-keyboard-help">순서 변경 버튼에서 스페이스 또는 Enter 키로 자료를 선택하고, 위아래 방향키로 이동한 뒤 다시 눌러 확정하세요. Escape 키로 취소할 수 있습니다.</p>
      {sources.length === 0 ? <p className="source-empty">추가된 자료가 없습니다. 이전 단계에서 자료를 추가해 주세요.</p> : (
        <DndContext sensors={sensors} collisionDetection={closestCenter}
          accessibility={{
            screenReaderInstructions: { draggable: '스페이스 또는 Enter 키로 선택하고 위아래 방향키로 이동하세요. 다시 누르면 확정하고 Escape 키로 취소합니다.' },
            announcements: {
              onDragStart: ({ active }) => `${position(active.id)}번 자료를 선택했습니다. 전체 ${sources.length}개입니다.`,
              onDragOver: ({ over }) => over ? `${position(over.id)}번 위치로 이동합니다.` : '목록 밖입니다. 이동을 취소하려면 Escape 키를 누르세요.',
              onDragEnd: ({ active, over }) => over ? `${position(active.id)}번 자료를 ${position(over.id)}번 위치로 이동했습니다.` : '순서를 변경하지 않았습니다.',
              onDragCancel: () => '순서 변경을 취소했습니다.',
            },
          }}
          onDragEnd={({ active, over }) => { if (over && active.id !== over.id) moveSource(String(active.id), String(over.id)) }}>
          <SortableContext items={sources.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
            <ol className="source-order-list" aria-describedby="order-keyboard-help">
              {sources.map((source, index) => <SortableSourceCard key={source.id} source={source} index={index} onRemove={removeSource} />)}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </section>
  )
}
