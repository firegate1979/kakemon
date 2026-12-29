// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BlockDiagram } from './BlockDiagram';

describe('BlockDiagram', () => {
  it.each([6, 7, 8, 9])('splits %i into five and the remainder in either direction', (count) => {
    const { container, rerender } = render(<BlockDiagram cols={7} rows={count} animate={false} />);
    const blocks = (color: string) => [...container.querySelectorAll<HTMLElement>('.block')].filter((cell) => cell.style.background === color);
    expect(container.textContent).toContain(`7×5 と 7×${count - 5}`);
    expect(blocks('rgb(255, 185, 87)')).toHaveLength(35);
    expect(blocks('rgb(77, 195, 255)')).toHaveLength(7 * (count - 5));
    expect(container.querySelectorAll<HTMLElement>('.block-row')[5].style.marginTop).toBe('5px');

    rerender(<BlockDiagram cols={count} rows={4} animate={false} />);
    expect(container.textContent).toContain(`5×4 と ${count - 5}×4`);
    expect(blocks('rgb(255, 185, 87)')).toHaveLength(20);
    expect(blocks('rgb(77, 195, 255)')).toHaveLength(4 * (count - 5));
  });
});
