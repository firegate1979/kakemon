import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { sansuQuestion } from '../engine/sansu';
import type { QuestionLevel } from '../engine/types';
import { TenBundleDiagram } from './TenBundleDiagram';

const render = (op: 'add' | 'sub', level: QuestionLevel, a: number, b: number, reveal = false) =>
  renderToStaticMarkup(createElement(TenBundleDiagram, { question: sansuQuestion(op, level, a, b, () => 0.5), dan: 13, reveal }));

describe('たしひきの無音図解', () => {
  it('S0 のテンフレームが10マスと7個の宝石を表示する', () => {
    const html = render('add', 0, 7, 3);
    expect(html).toContain('あと なんこで 10かな？');
    expect(html.match(/<span aria-hidden="true">/g)).toHaveLength(10);
    expect(html.match(/<i><\/i>/g)).toHaveLength(7);
  });

  it('S1 は10をつくる問いと、ひき算の10とばらの分解を表示する', () => {
    expect(render('add', 1, 8, 5)).toContain('8 に いくつ たすと 10？');
    expect(render('sub', 1, 13, 5)).toContain('13 は 10 と 3 に わけられるよ');
  });

  it('S2 の大陸ブリッジと S5 のおつりのおおたばを表示する', () => {
    expect(render('add', 2, 40, 12)).toContain('13×4 を 40+12 に わけたよ');
    const html = render('sub', 5, 100, 35, true);
    expect(html).toContain('100のおおたば 1こ');
    expect(html.match(/<i><\/i>/g)).toHaveLength(10);
    expect(html).toContain('<b>65</b>');
  });
});
