// Pick one of the preset colours

import { useId } from 'react'
import { fieldLabel } from './styles'

interface ColorSwatchesProps {
  label: string
  colors: readonly { name: string; hex: string }[]
  value: string
  onChange: (hex: string) => void
}

export function ColorSwatches({ label, colors, value, onChange }: ColorSwatchesProps) {
  const name = useId()
  const isPreset = colors.some((color) => color.hex.toLowerCase() === value.toLowerCase())
  // Older versions allowed any colour. Keep showing one that is in use.
  const options = isPreset ? colors : [...colors, { name: 'Current colour', hex: value }]

  return (
    <fieldset>
      <legend className={fieldLabel}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((color) => (
          <label
            key={color.hex}
            title={color.name}
            className="relative size-7 pointer-coarse:size-10 rounded-full border-2 border-panel ring-white has-checked:ring-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white"
            style={{ backgroundColor: color.hex }}
          >
            <input
              type="radio"
              name={name}
              value={color.hex}
              checked={color.hex.toLowerCase() === value.toLowerCase()}
              onChange={() => onChange(color.hex)}
              aria-label={color.name}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
