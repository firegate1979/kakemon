import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { divisionQuestion } from '../engine/division';
import { ShareDiagram } from './ShareDiagram';

it('箱ごとに同じ数のブロックを配り、九九から割り算につなげる', () => {
  const html = renderToStaticMarkup(createElement(ShareDiagram, { question: divisionQuestion(3, 4, () => 0.5) }));
  expect(html.match(/class="share-tray"/g)).toHaveLength(3);
  expect(html.match(/class="share-block"/g)).toHaveLength(12);
  expect(html).toContain('3 × <b>[ 4 ]</b> ＝ 12');
  expect(html).toContain('12 ÷ 3 ＝ <b>4</b> だよ！');
});
