import { KeyboardEvent, ReactNode, createContext, useCallback, useContext, useRef, useState } from 'react';

import {
  ClientRect,
  DndContext,
  DragEndEvent,
  DragOverlay,
  KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDndContext,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import { DragHandle } from '@mui/icons-material';
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  MenuItemProps,
  MenuProps,
  TableCell,
  TableCellProps,
  TableContainer,
  TableContainerProps,
  Tooltip,
  useTheme,
} from '@mui/material';
import { useForkRef } from '@mui/material/utils';

import { useStrings } from '../../strings';

type DragContextProps = { ids: string[]; onDragEnd: (event: DragEndEvent) => void };

const columnKeyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  const { active, over, collisionRect, droppableRects, droppableContainers } = context;
  const items = active?.data.current?.sortable?.items as string[] | undefined;
  if (!active || !collisionRect || !items) {
    return;
  }
  if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.code)) {
    return;
  }
  event.preventDefault();
  const currentId = over?.id ?? active.id;
  const current = droppableRects.get(currentId);
  if (!current) {
    return;
  }
  const index = items.indexOf(String(currentId));
  const nextId = [items[index - 1], items[index + 1]].find((id) => {
    const rect = droppableRects.get(id);
    if (!rect || droppableContainers.get(id)?.disabled) {
      return false;
    }

    return event.code === 'ArrowRight'
      ? rect.left > current.left
      : event.code === 'ArrowLeft'
        ? rect.left < current.left
        : event.code === 'ArrowDown'
          ? rect.top > current.top
          : rect.top < current.top;
  });
  const next = nextId ? droppableRects.get(nextId) : undefined;
  if (!next) {
    return;
  }

  return {
    x: currentCoordinates.x + next.left + next.width / 2 - collisionRect.left - collisionRect.width / 2,
    y: currentCoordinates.y + next.top + next.height / 2 - collisionRect.top - collisionRect.height / 2,
  };
};

const ColumnDragContext = ({ ids, onDragEnd, children }: DragContextProps & { children: ReactNode }) => {
  const [overlay, setOverlay] = useState<{ html: string; rect: ClientRect } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeyboardCoordinates })
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      measuring={{ dragOverlay: { measure: (node) => overlay?.rect ?? node.getBoundingClientRect() } }}
      onDragStart={({ active }) => {
        const element = active.data.current?.getDragElement() as HTMLElement | null;
        if (element) {
          const { width, height, top, left, right, bottom } = element.getBoundingClientRect();
          const rect = { width, height, top, left, right, bottom };
          const html =
            element.tagName === 'TH'
              ? `<table style="border-collapse:collapse;width:${rect.width}px"><thead><tr>${element.outerHTML}</tr></thead></table>`
              : `<ul style="margin:0;padding:0;list-style:none">${element.outerHTML}</ul>`;
          setOverlay({ html, rect });
        }
      }}
      onDragCancel={() => setOverlay(null)}
      onDragEnd={(event) => {
        setOverlay(null);
        onDragEnd(event);
      }}
    >
      <SortableContext items={ids}>{children}</SortableContext>
      <DragOverlay dropAnimation={null} zIndex={1500}>
        {overlay && (
          <Box
            aria-hidden
            data-testid='column-drag-overlay'
            sx={{
              width: overlay.rect.width,
              height: overlay.rect.height,
              opacity: 0.65,
              bgcolor: 'background.paper',
              pointerEvents: 'none',
            }}
            dangerouslySetInnerHTML={{ __html: overlay.html }}
          />
        )}
      </DragOverlay>
    </DndContext>
  );
};

const ColumnDragMenuContent = ({ onClose, ...props }: MenuProps) => {
  const { active } = useDndContext();

  const handleClose: NonNullable<MenuProps['onClose']> = (event, reason) => {
    if (active && reason === 'escapeKeyDown') {
      const { currentTarget, nativeEvent } = event as KeyboardEvent<HTMLElement>;
      const document = currentTarget.ownerDocument;
      const NativeKeyboardEvent = document.defaultView?.KeyboardEvent;
      // MUI stops Escape before it can reach the drag sensors on the document.
      if (NativeKeyboardEvent) {
        document.dispatchEvent(new NativeKeyboardEvent('keydown', { key: nativeEvent.key, code: nativeEvent.code }));
      }

      return;
    }

    onClose?.(event, reason);
  };

  return <Menu {...props} onClose={handleClose} />;
};

export const ColumnDragMenu = ({ ids, onDragEnd, ...props }: DragContextProps & Omit<MenuProps, 'onDragEnd'>) => (
  <ColumnDragContext ids={ids} onDragEnd={onDragEnd}>
    <ColumnDragMenuContent {...props} />
  </ColumnDragContext>
);

export const ColumnDragTableContainer = ({
  ids,
  onDragEnd,
  ...props
}: DragContextProps & Omit<TableContainerProps, 'onDragEnd'>) => (
  <ColumnDragContext ids={ids} onDragEnd={onDragEnd}>
    <TableContainer {...props} />
  </ColumnDragContext>
);

const DragHandleContext = createContext<ReactNode>(null);
DragHandleContext.displayName = 'DragHandleContext';
export const ColumnDragHandle = () => useContext(DragHandleContext);

const useColumnDragBorders = (id: string, edge?: 'top' | 'bottom') => {
  const { active, over } = useDndContext();
  const theme = useTheme();
  const isDragging = active?.id === id;
  const isOver = over?.id === id;
  if (!isDragging && !isOver) {
    return {};
  }
  const border = isDragging ? `1px dashed ${theme.palette.grey[500]}` : `2px dashed ${theme.palette.primary.main}`;

  return {
    borderLeft: border,
    borderRight: border,
    ...(edge === 'top' && { borderTop: border }),
    ...(edge === 'bottom' && { borderBottom: border }),
    opacity: 0.5,
    ...(isDragging && { zIndex: 2 }),
  };
};

type ColumnDragProps = {
  id: string;
  label: string;
  enabled: boolean;
  disableDrop?: boolean;
};

const useColumnDrag = ({ id, label, enabled, disableDrop = false }: ColumnDragProps, activeOutlineWidth = 1) => {
  const strings = useStrings();
  const theme = useTheme();
  const element = useRef<HTMLElement | null>(null);
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging, isOver } = useSortable({
    id,
    disabled: { draggable: !enabled, droppable: disableDrop },
    data: { getDragElement: () => element.current },
  });
  const ref = useCallback(
    (node: HTMLElement | null) => {
      element.current = node;
      setNodeRef(node);
    },
    [setNodeRef]
  );
  const dragStyles = {
    outline: isDragging
      ? `${activeOutlineWidth}px dashed ${theme.palette.grey[500]}`
      : isOver
        ? `2px dashed ${theme.palette.primary.main}`
        : undefined,
    outlineOffset: '-2px',
  };
  const handle = enabled && (
    <Tooltip title={strings.TABLE_MOVE} placement='top'>
      <IconButton
        size='small'
        disableRipple
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${strings.TABLE_DRAG_COLUMN}: ${label}`}
        sx={{
          touchAction: 'none',
          cursor: 'grab',
          '&:active': { cursor: 'grabbing' },
          '&:hover': { backgroundColor: 'transparent', opacity: 1 },
          m: '0 -0.1rem',
          opacity: 0.5,
          p: '2px',
          transition: 'all 150ms ease-in-out',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <DragHandle />
      </IconButton>
    </Tooltip>
  );

  return { ref, handle, dragStyles, isDragging };
};

export const DraggableColumnHeader = ({
  dragId,
  label,
  enabled,
  disableDrop,
  ref: consumerRef,
  ...props
}: Omit<ColumnDragProps, 'id'> & { dragId: string } & TableCellProps) => {
  const { ref, handle } = useColumnDrag({ id: dragId, label, enabled, disableDrop });
  const mergedRef = useForkRef(ref, consumerRef);
  const borders = useColumnDragBorders(dragId, 'top');

  return (
    <DragHandleContext.Provider value={handle}>
      <TableCell {...props} ref={mergedRef} sx={[...(Array.isArray(props.sx) ? props.sx : [props.sx]), borders]} />
    </DragHandleContext.Provider>
  );
};

export const ColumnDragBodyCell = ({
  columnId,
  lastRow,
  ...props
}: TableCellProps & { columnId: string; lastRow: boolean }) => {
  const borders = useColumnDragBorders(columnId, lastRow ? 'bottom' : undefined);

  return <TableCell {...props} sx={[...(Array.isArray(props.sx) ? props.sx : [props.sx]), borders]} />;
};

export const DraggableColumnItem = ({ id, label, enabled, ...props }: ColumnDragProps & MenuItemProps) => {
  const { ref, handle, dragStyles, isDragging } = useColumnDrag({ id, label, enabled }, 2);

  return (
    <DragHandleContext.Provider value={handle}>
      <MenuItem
        {...props}
        ref={ref}
        sx={[...(Array.isArray(props.sx) ? props.sx : [props.sx]), dragStyles, { opacity: isDragging ? 0.5 : 1 }]}
      />
    </DragHandleContext.Provider>
  );
};
