import { WorkbenchButton } from '../../../../design/actions'
import type { JSX } from 'react'
import { DesignEmptyState } from '../../../../design/emptyState'
import type { NodeEmptyLayoutProps } from '../../../../design/nodeEmptyState'
import { useNodeEmptyStateContext } from './NodeEmptyStateContext'

export type NodeEmptyStateProps = Omit<NodeEmptyLayoutProps, 'density' | 'iconOnly'> & { purpose?: 'guidance' | 'status' }

/** Canvas owns selection and write capabilities; the design system owns the responsive layout. */
export function NodeEmptyState({ purpose = 'guidance', action, ...props }: NodeEmptyStateProps): JSX.Element {
  const { engaged, readOnly } = useNodeEmptyStateContext()
  return <DesignEmptyState {...props} density="node" iconOnly={purpose === 'guidance' && !engaged} action={readOnly ? undefined : action} />
}

export function NodeEmptyAction({ children, onClick }: { children: string; onClick: () => void }): JSX.Element {
  return (
    <WorkbenchButton size="xs" variant="primary"
      type="button"

      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      onPointerDown={(event) => event.stopPropagation()}
      aria-label={children}
    >
      {children}
    </WorkbenchButton>
  )
}
