import type { JSX, Ref } from 'react'
import {
  Checkbox,
  NumberInput,
  Switch,
  TextInput,
  Textarea,
  type CheckboxProps,
  type NumberInputProps,
  type SwitchProps,
  type TextInputProps,
  type TextareaProps,
} from '@mantine/core'
import { cn } from '../utils/cn'

export type DesignCheckboxProps = CheckboxProps
export type DesignTextInputProps = TextInputProps & { ref?: Ref<HTMLInputElement> }
export type DesignTextareaProps = TextareaProps & { ref?: Ref<HTMLTextAreaElement> }
export type DesignNumberInputProps = NumberInputProps
export type DesignSwitchProps = SwitchProps

export function DesignCheckbox({ className, radius = 'sm', ...props }: DesignCheckboxProps): JSX.Element {
  return <Checkbox {...props} className={cn('text-body-sm', className)} radius={radius} />
}

export function DesignTextInput({ className, radius = 'sm', ...props }: DesignTextInputProps): JSX.Element {
  return <TextInput {...props} className={cn('text-body-sm', className)} radius={radius} />
}

export function DesignTextarea({ className, radius = 'sm', autosize = true, ...props }: DesignTextareaProps): JSX.Element {
  return <Textarea {...props} autosize={autosize} className={cn('text-body-sm', className)} radius={radius} />
}

export function DesignNumberInput({ className, radius = 'sm', ...props }: DesignNumberInputProps): JSX.Element {
  return <NumberInput {...props} className={cn('text-body-sm', className)} radius={radius} />
}

export function DesignSwitch({ className, ...props }: DesignSwitchProps): JSX.Element {
  return <Switch {...props} className={cn('text-body-sm', className)} />
}
