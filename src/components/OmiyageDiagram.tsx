import { omiyageSteps } from '../engine/advanced';
import type { Question } from '../engine/types';

export function OmiyageDiagram({ question }: { question: Question }) {
  const { a, b } = question;
  const { leftOnes, gift, tens, bundles, onesProduct, total } = omiyageSteps(a, b);
  return (
    <figure className="omiyage-diagram">
      <figcaption>🎁 おみやげざん</figcaption>
      <ol>
        <li>
          <strong>おみやげを わたす！</strong>
          <div className="omiyage-transfer" aria-label={`${b}の 一の位 ${gift}を ${a}に わたす`}>
            <b>{a}</b><span aria-hidden="true">←</span><b className="omiyage-gift">＋{gift}</b><span>（{b}から）</span>
          </div>
          <div>({a} ＋ {gift}) × 10 ＝ <b>{bundles}</b></div>
          <small>10の たばが {tens}こ</small>
          <div className="omiyage-bundles" aria-hidden="true">
            {Array.from({ length: tens }, (_, i) => <span key={i} />)}
          </div>
        </li>
        <li><strong>一のくらいを かける！</strong><div>{leftOnes} × {gift} ＝ <b>{onesProduct}</b></div></li>
      </ol>
      <div className="omiyage-total">がったい！ {bundles} ＋ {onesProduct} ＝ <b>{total}</b></div>
    </figure>
  );
}
