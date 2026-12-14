import { render } from '@testing-library/svelte'
import { createRawSnippet } from 'svelte'
import { describe, expect, it } from 'vitest'
import Field from './Field.svelte'

const input = createRawSnippet(() => ({ render: () => '<input id="note" />' }))

describe('Field', () => {
  it('binds its label to the control by id', () => {
    const { getByLabelText } = render(Field, { label: 'Note', id: 'note', children: input })
    expect(getByLabelText('Note').id).toBe('note')
  })

  it('labels a group without an id', () => {
    const { getByText, container } = render(Field, { label: 'Export', children: input })
    expect(getByText('Export').tagName).toBe('SPAN')
    expect(container.querySelector('label')).toBeNull()
  })
})
