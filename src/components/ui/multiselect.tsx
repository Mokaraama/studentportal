import React from "react"

interface MultiSelectProps {
  values: string[]
  options: string[]
  onChange: (values: string[]) => void
  disabled?: boolean
  placeholder?: string
  label?: string
  maxSelected?: number
}

export const MultiSelect: React.FC<MultiSelectProps> = ({
  values,
  options,
  onChange,
  disabled = false,
  placeholder = "Select option(s)",
  label,
  maxSelected,
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = Array.from(e.target.selectedOptions).map((o) => o.value)
    if (maxSelected === 1) {
      onChange(selected.slice(-1))
    } else {
      onChange(selected)
    }
  }
  return (
    <div>
      {label && <label className="block mb-1 text-sm font-medium">{label}</label>}
      <select
        className="w-full border rounded px-3 py-2 focus:outline-none focus:ring disabled:bg-gray-100"
        multiple={maxSelected !== 1}
        value={values}
        onChange={handleChange}
        disabled={disabled}
        aria-label={label}
      >
        {placeholder && values.length === 0 && (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  )
}
