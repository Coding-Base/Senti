'use client';

import React from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badges?: { text: string; color: string }[];
}

interface SearchableSelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Search...',
  required,
  className = '',
}: SearchableSelectProps) {
  const selectedOption = options.find((o) => o.value === value);

  return (
    <div className={className}>
      {required && (
        <input
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
          value={value}
          required
          onChange={() => {}}
        />
      )}
      <Autocomplete
        options={options}
        value={selectedOption ?? null}
        onChange={(_, option) => onChange(option?.value ?? '')}
        getOptionLabel={(option) => option.label}
        isOptionEqualToValue={(option, selected) => option.value === selected.value}
        filterOptions={(availableOptions, state) => {
          const query = state.inputValue.toLowerCase();
          return availableOptions.filter((option) =>
            `${option.label} ${option.sublabel ?? ''}`.toLowerCase().includes(query)
          );
        }}
        noOptionsText="No results found"
        slotProps={{
          paper: {
            sx: {
              mt: 0.5,
              border: '1px solid var(--line)',
              bgcolor: 'var(--surface)',
              color: 'var(--text)',
              boxShadow: 'var(--shadow-md)',
            },
          },
        }}
        renderInput={(params) => (
          <TextField {...params} placeholder={placeholder} size="small" />
        )}
        renderOption={(props, option) => (
          <li {...props} key={option.value}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, width: '100%' }}>
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{option.label}</Box>
                {option.sublabel && (
                  <Box sx={{ color: 'var(--muted)', fontSize: '0.75rem', mt: 0.25 }}>
                    {option.sublabel}
                  </Box>
                )}
              </Box>
              {option.badges?.map((badge, index) => (
                <Chip
                  key={`${option.value}-${index}`}
                  label={badge.text}
                  size="small"
                  className={badge.color}
                />
              ))}
            </Box>
          </li>
        )}
      />
    </div>
  );
}
